const exp=require('express');
const authorApp=exp.Router();
const expressAsyncHandler=require('express-async-handler');
const Joi = require('joi');
const createUserOrAuthor=require('./createUserOrAuthor');
const Article=require('../models/articleModel');
const UserAuthor = require('../models/userAuthorModel');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const verifyToken = require('../middleware/verifyToken');
const { verifyAuthor } = require('../middleware/roleGuards');
const { extractMentions, extractTags } = require('../utils/contentUtils');
const { sanitizeRichHtml } = require('../utils/htmlSanitizer');
const { createNotification } = require('../utils/notificationUtils');
const { logAudit } = require('../utils/auditUtils');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
            return cb(new Error('Only image uploads are allowed'));
        }
        cb(null, true);
    }
});

const cloudinary = require('cloudinary').v2;

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const articleSchema = Joi.object({
    authorData: Joi.object({
        nameOfAuthor: Joi.string().required(),
        email: Joi.string().email().required(),
        profileImageUrl: Joi.string().allow('')
    }).required(),
    articleId: Joi.alternatives(Joi.string(), Joi.number()).required(),
    title: Joi.string().min(3).max(200).required(),
    category: Joi.string().min(2).max(80).required(),
    content: Joi.string().min(20).required(),
    dateOfCreation: Joi.string().required(),
    dateOfModification: Joi.string().required(),
    comments: Joi.array().default([]),
    likes: Joi.array().default([]),
    dislikes: Joi.array().default([]),
    isArticleActive: Joi.boolean().required(),
    coverImageUrl: Joi.string().allow(''),
    tags: Joi.array().items(Joi.string()).default([]),
    mentions: Joi.array().items(Joi.string()).default([])
});
//API
//create/login author (server-enforced role)
authorApp.post('/author', expressAsyncHandler(async (req, res) => {
    req.body.role = 'author';
    return createUserOrAuthor(req, res);
}));

// secure image upload for cover/inline media
authorApp.post('/upload-image', verifyToken, verifyAuthor, upload.single('image'), expressAsyncHandler(async (req, res) => {
    if (!req.file) {
        return res.status(400).send({ message: 'Image file is required' });
    }

    const optimizedBuffer = await sharp(req.file.buffer)
        .rotate()
        .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 76 })
        .toBuffer();

    const uploadToCloudinary = (buffer) => {
        return new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                { folder: "blog_uploads" },
                (error, result) => {
                    if (error) reject(error);
                    else resolve(result);
                }
            );
            stream.end(buffer);
        });
    };

    try {
        const result = await uploadToCloudinary(optimizedBuffer);
        return res.status(201).send({ message: 'image uploaded', payload: { url: result.secure_url } });
    } catch (error) {
        console.error("Cloudinary upload error:", error);
        return res.status(500).send({ message: 'Error uploading image to cloud storage' });
    }
}));

//create new article
authorApp.post('/article', verifyToken, verifyAuthor, expressAsyncHandler(async(req,res)=>{
    const newArticleObj=req.body;
    const { error } = articleSchema.validate(newArticleObj);
    if (error) {
        return res.status(400).send({ message: error.details[0].message });
    }
    if (!String(newArticleObj.coverImageUrl || '').trim()) {
        return res.status(400).send({ message: 'Cover image is required' });
    }
    newArticleObj.content = sanitizeRichHtml(newArticleObj.content);
    newArticleObj.tags = extractTags(`${newArticleObj.title || ''} ${newArticleObj.content || ''}`);
    newArticleObj.mentions = extractMentions(newArticleObj.content || '');
    const newArticle=new Article(newArticleObj);
    const articleObj=await newArticle.save();
    await logAudit({
        actorEmail: req.user.email,
        action: 'create_article',
        targetType: 'article',
        targetId: articleObj.articleId,
        details: { title: articleObj.title }
    });

    if (articleObj.mentions.length > 0) {
        const mentionedUsers = await UserAuthor.find({ email: { $in: articleObj.mentions } });
        await Promise.all(mentionedUsers.map((u) => createNotification({
            targetEmail: u.email,
            actorEmail: req.user.email,
            type: 'new_reply',
            message: `${newArticleObj.authorData?.nameOfAuthor || 'Author'} mentioned you in an article`,
            refType: 'article',
            refId: articleObj.articleId
        })));
    }
    res.status(201).send({message:'article published',Payload:articleObj});
}));

//read all articles 
authorApp.get('/articles', verifyToken, expressAsyncHandler(async(req,res)=>{
    const listOfArticles=await Article.find({isArticleActive:true});
    res.status(200).send({message:'articles',Payload:listOfArticles});
}));

//modify an article by articleId
authorApp.put('/article/:articleId', verifyToken, verifyAuthor, expressAsyncHandler(async(req,res)=>{
    const articleIdFromUrl=req.params.articleId;
    const modifiedArticle=req.body;
    const { error } = articleSchema.validate(modifiedArticle);
    if (error) {
        return res.status(400).send({ message: error.details[0].message });
    }
    const existingArticle = await Article.findOne({articleId:articleIdFromUrl});
    if(!existingArticle){
        return res.status(404).send({message:'article not found'});
    }

    const requesterEmail = String(req.user?.email || '').toLowerCase();
    const ownerEmail = String(existingArticle.authorData?.email || '').toLowerCase();
    const isAdmin = req.user?.role === 'admin';
    const isOwnerAuthor = req.user?.role === 'author' && requesterEmail === ownerEmail;

    if (!isAdmin && !isOwnerAuthor) {
        return res.status(403).send({message:'Only admin or article owner can modify this article'});
    }

    modifiedArticle.content = sanitizeRichHtml(modifiedArticle.content);

    const dbRes=await Article.findOneAndUpdate(
        {articleId:articleIdFromUrl},
        {
            ...modifiedArticle,
            tags: extractTags(`${modifiedArticle.title || ''} ${modifiedArticle.content || ''}`),
            mentions: extractMentions(modifiedArticle.content || '')
        },
        {new:true}
    );
    await logAudit({
        actorEmail: req.user.email,
        action: 'update_article',
        targetType: 'article',
        targetId: articleIdFromUrl
    });
    res.status(200).send({message:'article modified',Payload:dbRes});
}));

//delete(soft delete) an article by articleId
authorApp.put('/articles/:articleId', verifyToken, verifyAuthor, expressAsyncHandler(async(req,res)=>{
    const articleIdFromUrl=req.params.articleId;
    const modifiedArticle=req.body;
    const existingArticle = await Article.findOne({articleId:articleIdFromUrl});
    if(!existingArticle){
        return res.status(404).send({message:'article not found'});
    }

    const requesterEmail = String(req.user?.email || '').toLowerCase();
    const ownerEmail = String(existingArticle.authorData?.email || '').toLowerCase();
    const isAdmin = req.user?.role === 'admin';
    const isOwnerAuthor = req.user?.role === 'author' && requesterEmail === ownerEmail;

    if (!isAdmin && !isOwnerAuthor) {
        return res.status(403).send({message:'Only admin or article owner can delete this article'});
    }

    const dbRes=await Article.findOneAndUpdate(
        {articleId:articleIdFromUrl},
        {...modifiedArticle},
        {new:true}
    );
    await logAudit({
        actorEmail: req.user.email,
        action: modifiedArticle.isArticleActive ? 'restore_article' : 'delete_article',
        targetType: 'article',
        targetId: articleIdFromUrl
    });
    res.status(200).send({message:'article deleted or restored',Payload:dbRes});
}));

module.exports=authorApp;
