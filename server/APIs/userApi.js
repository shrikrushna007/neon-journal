const exp=require('express');
const Joi = require('joi');
const userApp=exp.Router();
const expressAsyncHandler=require('express-async-handler');
const createUserOrAuthor=require('../APIs/createUserOrAuthor');
const Article=require('../models/articleModel');
const UserAuthor=require('../models/userAuthorModel');
const Draft = require('../models/draftModel');
const Notification = require('../models/notificationModel');
const Report = require('../models/reportModel');
const verifyToken = require('../middleware/verifyToken');
const { verifyUser } = require('../middleware/roleGuards');
const { createNotification } = require('../utils/notificationUtils');
const { logAudit } = require('../utils/auditUtils');
const { stripHtml, extractTags, extractMentions, estimateReadMinutesFromHtml } = require('../utils/contentUtils');
const { sanitizeRichHtml } = require('../utils/htmlSanitizer');

function toEmailRegex(email) {
    const escaped = String(email).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${escaped}$`, 'i');
}

function applyReaction(target, email, action) {
    if (!Array.isArray(target.likes)) target.likes = [];
    if (!Array.isArray(target.dislikes)) target.dislikes = [];

    const hasLiked = target.likes.includes(email);
    const hasDisliked = target.dislikes.includes(email);

    if (action === 'like') {
        if (hasLiked) {
            target.likes = target.likes.filter((item) => item !== email);
        } else {
            target.likes.push(email);
            if (hasDisliked) {
                target.dislikes = target.dislikes.filter((item) => item !== email);
            }
        }
    }

    if (action === 'dislike') {
        if (hasDisliked) {
            target.dislikes = target.dislikes.filter((item) => item !== email);
        } else {
            target.dislikes.push(email);
            if (hasLiked) {
                target.likes = target.likes.filter((item) => item !== email);
            }
        }
    }
}

function findReplyRecursive(replies, replyId) {
    if (!Array.isArray(replies) || !replyId) return null;
    for (const reply of replies) {
        if (String(reply._id) === String(replyId)) {
            return reply;
        }
        const nested = findReplyRecursive(reply.replies, replyId);
        if (nested) return nested;
    }
    return null;
}

function accumulateReplyScore(replies) {
    if (!Array.isArray(replies)) return 0;
    return replies.reduce((total, reply) => {
        const selfScore = (reply.likes?.length || 0) - (reply.dislikes?.length || 0);
        return total + selfScore + accumulateReplyScore(reply.replies);
    }, 0);
}

function parseLegacyDate(value) {
    const native = Date.parse(value);
    if (!Number.isNaN(native)) return native;

    const match = String(value || '').match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(.*))?$/);
    if (!match) return 0;
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const time = match[4] || '00:00:00';
    const normalized = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${time}`;
    const parsed = Date.parse(normalized);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function rankArticlesForUser(articles, followedEmails) {
    const followedSet = new Set((followedEmails || []).map((e) => String(e || '').toLowerCase()));
    const now = Date.now();

    return [...articles]
        .map((article) => {
            const authorEmail = String(article.authorData?.email || '').toLowerCase();
            const likeCount = article.likes?.length || 0;
            const dislikeCount = article.dislikes?.length || 0;
            const commentCount = article.comments?.length || 0;
            const engagement = (likeCount - dislikeCount) + commentCount;
            const recencyHours = Math.max(1, (now - parseLegacyDate(article.dateOfModification || article.dateOfCreation)) / 3600000);
            const recencyScore = 72 / recencyHours;
            const followBoost = followedSet.has(authorEmail) ? 25 : 0;
            const score = (engagement * 3) + recencyScore + followBoost;
            return { ...article.toObject?.() || article, rankingScore: Number(score.toFixed(2)) };
        })
        .sort((a, b) => b.rankingScore - a.rankingScore);
}

async function fetchTopAuthors(limit = 5) {
    const topByRole = await UserAuthor.aggregate([
        {
            $addFields: {
                roleLower: { $toLower: { $ifNull: ['$role', ''] } },
                followersCount: { $size: { $ifNull: ['$followers', []] } }
            }
        },
        {
            $match: {
                roleLower: { $in: ['author', 'admin'] },
                isActive: { $ne: false }
            }
        },
        {
            $project: {
                _id: 0,
                firstName: 1,
                lastName: 1,
                email: 1,
                profileImageUrl: 1,
                role: '$roleLower',
                followersCount: 1
            }
        },
        {
            $sort: {
                followersCount: -1,
                firstName: 1,
                lastName: 1
            }
        },
        { $limit: limit }
    ]);

    if (topByRole.length > 0) return topByRole;

    // Fallback: derive authors from published articles and enrich with followers if profile exists.
    const articleAuthors = await Article.aggregate([
        {
            $match: {
                isArticleActive: true,
                'authorData.email': { $exists: true, $ne: '' }
            }
        },
        {
            $group: {
                _id: { $toLower: '$authorData.email' },
                fullName: { $first: '$authorData.nameOfAuthor' },
                profileImageUrl: { $first: '$authorData.profileImageUrl' }
            }
        },
        {
            $project: {
                _id: 0,
                email: '$_id',
                fullName: 1,
                profileImageUrl: 1
            }
        }
    ]);

    if (articleAuthors.length === 0) return [];

    const users = await UserAuthor.find({ isActive: { $ne: false } }).select({
        _id: 0,
        firstName: 1,
        lastName: 1,
        email: 1,
        followers: 1,
        profileImageUrl: 1
    });

    const userByEmail = new Map(
        users.map((item) => [String(item.email || '').toLowerCase(), item])
    );

    const normalized = articleAuthors.map((item) => {
        const profile = userByEmail.get(String(item.email || '').toLowerCase());
        const mergedFullName = String(item.fullName || '').trim();
        const nameParts = mergedFullName ? mergedFullName.split(/\s+/) : [];
        const firstName = String(profile?.firstName || nameParts[0] || 'Author').trim();
        const lastName = String(profile?.lastName || nameParts.slice(1).join(' ') || firstName).trim();

        return {
            firstName,
            lastName,
            email: String(item.email || '').toLowerCase(),
            profileImageUrl: profile?.profileImageUrl || item.profileImageUrl || '',
            role: 'author',
            followersCount: Array.isArray(profile?.followers) ? profile.followers.length : 0
        };
    });

    return normalized
        .sort((a, b) => (b.followersCount - a.followersCount) || a.firstName.localeCompare(b.firstName))
        .slice(0, limit);
}

const draftSchema = Joi.object({
    title: Joi.string().allow('').max(200),
    category: Joi.string().allow('').max(80),
    content: Joi.string().allow(''),
    coverImageUrl: Joi.string().allow(''),
    tags: Joi.array().items(Joi.string().max(40)).default([]),
    mentions: Joi.array().items(Joi.string().email()).default([])
});

const reportSchema = Joi.object({
    type: Joi.string().valid('article', 'comment').required(),
    articleId: Joi.string().required(),
    commentId: Joi.string().allow('').optional(),
    reason: Joi.string().min(3).max(500).required()
});

//API

//create/login user (server-enforced role)
userApp.post('/user', expressAsyncHandler(async (req, res) => {
    req.body.role = 'user';
    return createUserOrAuthor(req, res);
}));

//check account status by email (used right after Clerk sign-in before role selection)
userApp.get('/account-status/:email', expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    const userInDb = await UserAuthor.findOne({ email: toEmailRegex(email) });
    if (!userInDb) {
        return res.send({ message: 'new-account' });
    }

    if (userInDb.role !== 'admin' && userInDb.isActive === false) {
        return res.send({ message: 'blocked', payload: { email: userInDb.email, role: userInDb.role } });
    }

    return res.send({
        message: 'active',
        payload: {
            email: userInDb.email,
            role: userInDb.role,
            isActive: userInDb.isActive
        }
    });
}));

// personalized home feed
userApp.get('/feed/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    const requester = String(req.user.email || '').toLowerCase();

    if (email !== requester && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    const followedAuthors = await UserAuthor.find({
        role: { $in: ['author', 'admin'] },
        followers: { $elemMatch: { $regex: toEmailRegex(requester) } }
    }).select({ email: 1, _id: 0 });

    const followedEmails = followedAuthors.map((author) => String(author.email || '').toLowerCase());
    const articles = await Article.find({ isArticleActive: true });
    const ranked = rankArticlesForUser(articles, followedEmails);

    return res.send({ message: 'personalized-feed', payload: ranked });
}));

// full-text style search + filters
userApp.get('/search', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const {
        q = '',
        category = '',
        author = '',
        from = '',
        to = '',
        sort = 'relevance'
    } = req.query;

    const all = await Article.find({ isArticleActive: true });
    const query = String(q || '').trim().toLowerCase();
    const categoryFilter = String(category || '').trim().toLowerCase();
    const authorFilter = String(author || '').trim().toLowerCase();
    const fromTs = from ? Date.parse(String(from)) : 0;
    const toTs = to ? Date.parse(String(to)) : Number.MAX_SAFE_INTEGER;

    let filtered = all.filter((article) => {
        const haystack = `${article.title || ''} ${stripHtml(article.content || '')} ${article.authorData?.nameOfAuthor || ''}`.toLowerCase();
        const articleCategory = String(article.category || '').toLowerCase();
        const articleAuthor = String(article.authorData?.nameOfAuthor || '').toLowerCase();
        const ts = parseLegacyDate(article.dateOfCreation || article.dateOfModification);

        const matchesQ = !query || haystack.includes(query);
        const matchesCategory = !categoryFilter || articleCategory.includes(categoryFilter);
        const matchesAuthor = !authorFilter || articleAuthor.includes(authorFilter);
        const matchesDate = ts >= fromTs && ts <= toTs;

        return matchesQ && matchesCategory && matchesAuthor && matchesDate;
    });

    if (sort === 'likes') {
        filtered = filtered.sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));
    } else if (sort === 'comments') {
        filtered = filtered.sort((a, b) => (b.comments?.length || 0) - (a.comments?.length || 0));
    } else if (sort === 'newest') {
        filtered = filtered.sort((a, b) => parseLegacyDate(b.dateOfCreation) - parseLegacyDate(a.dateOfCreation));
    }

    return res.send({ message: 'search-results', payload: filtered });
}));

// add comment
userApp.put('/comment/:articleId', verifyToken, verifyUser, expressAsyncHandler(async(req,res)=>{
    const commentObj=req.body;
    const commenter = await UserAuthor.findOne({ email: toEmailRegex(req.user.email) });
    if (commenter?.shadowBanned) {
        return res.send({ message: 'Comment added', payload: await Article.findOne({ articleId: req.params.articleId }) });
    }

    const articleWithComments=await Article.findOneAndUpdate(
        {articleId:req.params.articleId},
        {$push:{comments:{...commentObj, commenterEmail: String(req.user.email || '').toLowerCase(), replies:[], editedAt: null}}},
        {new:true});

    if (!articleWithComments) {
        return res.status(404).send({ message: 'Article not found' });
    }

    await createNotification({
        targetEmail: articleWithComments.authorData?.email,
        actorEmail: req.user.email,
        type: 'new_comment',
        message: `${commentObj.nameOfUser || 'A user'} commented on your article`,
        refType: 'article',
        refId: articleWithComments.articleId
    });

    await logAudit({
        actorEmail: req.user.email,
        action: 'add_comment',
        targetType: 'article',
        targetId: req.params.articleId
    });

    res.send({message:'Comment added',payload:articleWithComments});
}));

// delete own comment text permanently while preserving its replies thread
userApp.put('/comment/:articleId/:commentId/delete', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    const comment = article.comments.id(req.params.commentId);
    if (!comment) {
        return res.status(404).send({ message: 'Comment not found' });
    }

    const requesterEmail = String(req.user.email || '').toLowerCase();
    const commenterEmail = String(comment.commenterEmail || '').toLowerCase();
    const isAdmin = req.user.role === 'admin';

    let isOwner = commenterEmail && commenterEmail === requesterEmail;

    // Legacy fallback: older comments may not have commenterEmail.
    if (!isOwner && !commenterEmail && !isAdmin) {
        const requester = await UserAuthor.findOne({ email: toEmailRegex(requesterEmail) }).select({ firstName: 1, _id: 0 });
        const requesterName = String(requester?.firstName || '').trim().toLowerCase();
        const commentName = String(comment.nameOfUser || '').trim().toLowerCase();
        if (requesterName && commentName && requesterName === commentName) {
            isOwner = true;
            comment.commenterEmail = requesterEmail;
        }
    }

    if (!isOwner && !isAdmin) {
        return res.status(403).send({ message: 'Only comment owner can delete this comment' });
    }

    comment.comment = '[deleted]';
    comment.nameOfUser = '[deleted]';
    comment.isDeleted = true;
    comment.likes = [];
    comment.dislikes = [];

    const updatedArticle = await article.save();
    await logAudit({
        actorEmail: req.user.email,
        action: 'delete_comment',
        targetType: 'comment',
        targetId: req.params.commentId,
        details: { articleId: req.params.articleId }
    });

    return res.send({ message: 'Comment deleted', payload: updatedArticle });
}));

// edit own comment
userApp.put('/comment/:articleId/:commentId/edit', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const updatedText = String(req.body?.comment || '').trim();
    if (!updatedText) {
        return res.status(400).send({ message: 'Comment cannot be empty' });
    }

    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) return res.status(404).send({ message: 'Article not found' });

    const comment = article.comments.id(req.params.commentId);
    if (!comment) return res.status(404).send({ message: 'Comment not found' });
    if (comment.isDeleted) return res.status(400).send({ message: 'Deleted comment cannot be edited' });

    const requesterEmail = String(req.user.email || '').toLowerCase();
    const commenterEmail = String(comment.commenterEmail || '').toLowerCase();
    const isAdmin = req.user.role === 'admin';

    let isOwner = commenterEmail && commenterEmail === requesterEmail;
    if (!isOwner && !commenterEmail && !isAdmin) {
        const requester = await UserAuthor.findOne({ email: toEmailRegex(requesterEmail) }).select({ firstName: 1, _id: 0 });
        const requesterName = String(requester?.firstName || '').trim().toLowerCase();
        const commentName = String(comment.nameOfUser || '').trim().toLowerCase();
        if (requesterName && commentName && requesterName === commentName) {
            isOwner = true;
            comment.commenterEmail = requesterEmail;
        }
    }
    if (!isOwner && !isAdmin) {
        return res.status(403).send({ message: 'Only comment owner can edit this comment' });
    }

    comment.comment = updatedText;
    comment.editedAt = new Date();
    const updatedArticle = await article.save();
    return res.send({ message: 'Comment edited', payload: updatedArticle });
}));

// add nested reply to comment
userApp.put('/reply/:articleId/:commentId', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const { nameOfUser, reply } = req.body;
    if (!nameOfUser || !reply) {
        return res.status(400).send({ message: 'Invalid reply payload' });
    }

    const replier = await UserAuthor.findOne({ email: toEmailRegex(req.user.email) });
    if (replier?.shadowBanned) {
        return res.send({ message: 'Reply added', payload: await Article.findOne({ articleId: req.params.articleId }) });
    }

    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    const comment = article.comments.id(req.params.commentId);
    if (!comment) {
        return res.status(404).send({ message: 'Comment not found' });
    }

    comment.replies.push({
        nameOfUser,
        replierEmail: String(req.user.email || '').toLowerCase(),
        reply,
        likes: [],
        dislikes: [],
        editedAt: null,
        replies: []
    });
    const updatedArticle = await article.save();

    await createNotification({
        targetEmail: article.authorData?.email,
        actorEmail: req.user.email,
        type: 'new_reply',
        message: `${nameOfUser} replied in your article discussion`,
        refType: 'comment',
        refId: req.params.commentId
    });

    return res.send({ message: 'Reply added', payload: updatedArticle });
}));

// add nested reply to another reply (reddit-style thread)
userApp.put('/reply-to-reply/:articleId/:commentId/:replyId', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const { nameOfUser, reply } = req.body;
    if (!nameOfUser || !reply) {
        return res.status(400).send({ message: 'Invalid reply payload' });
    }

    const replier = await UserAuthor.findOne({ email: toEmailRegex(req.user.email) });
    if (replier?.shadowBanned) {
        return res.send({ message: 'Reply added', payload: await Article.findOne({ articleId: req.params.articleId }) });
    }

    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    const comment = article.comments.id(req.params.commentId);
    if (!comment) {
        return res.status(404).send({ message: 'Comment not found' });
    }

    const parentReply = findReplyRecursive(comment.replies, req.params.replyId);
    if (!parentReply) {
        return res.status(404).send({ message: 'Reply not found' });
    }

    if (!Array.isArray(parentReply.replies)) {
        parentReply.replies = [];
    }
    parentReply.replies.push({
        nameOfUser,
        replierEmail: String(req.user.email || '').toLowerCase(),
        reply,
        likes: [],
        dislikes: [],
        editedAt: null,
        replies: []
    });
    const updatedArticle = await article.save();

    await createNotification({
        targetEmail: article.authorData?.email,
        actorEmail: req.user.email,
        type: 'new_reply',
        message: `${nameOfUser} replied in your article discussion`,
        refType: 'reply',
        refId: req.params.replyId
    });

    return res.send({ message: 'Reply added', payload: updatedArticle });
}));

// delete own reply text permanently while preserving nested replies thread
userApp.put('/reply/:articleId/:commentId/:replyId/delete', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    const comment = article.comments.id(req.params.commentId);
    if (!comment) {
        return res.status(404).send({ message: 'Comment not found' });
    }

    const reply = findReplyRecursive(comment.replies, req.params.replyId);
    if (!reply) {
        return res.status(404).send({ message: 'Reply not found' });
    }

    const requesterEmail = String(req.user.email || '').toLowerCase();
    const replierEmail = String(reply.replierEmail || '').toLowerCase();
    const isAdmin = req.user.role === 'admin';

    let isOwner = replierEmail && replierEmail === requesterEmail;

    // Legacy fallback: older replies may not have replierEmail.
    if (!isOwner && !replierEmail && !isAdmin) {
        const requester = await UserAuthor.findOne({ email: toEmailRegex(requesterEmail) }).select({ firstName: 1, _id: 0 });
        const requesterName = String(requester?.firstName || '').trim().toLowerCase();
        const replyName = String(reply.nameOfUser || '').trim().toLowerCase();
        if (requesterName && replyName && requesterName === replyName) {
            isOwner = true;
            reply.replierEmail = requesterEmail;
        }
    }

    if (!isOwner && !isAdmin) {
        return res.status(403).send({ message: 'Only reply owner can delete this reply' });
    }

    reply.reply = '[deleted]';
    reply.nameOfUser = '[deleted]';
    reply.isDeleted = true;
    reply.likes = [];
    reply.dislikes = [];

    const updatedArticle = await article.save();
    await logAudit({
        actorEmail: req.user.email,
        action: 'delete_reply',
        targetType: 'reply',
        targetId: req.params.replyId,
        details: { articleId: req.params.articleId, commentId: req.params.commentId }
    });

    return res.send({ message: 'Reply deleted', payload: updatedArticle });
}));

// edit own reply
userApp.put('/reply/:articleId/:commentId/:replyId/edit', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const updatedText = String(req.body?.reply || '').trim();
    if (!updatedText) {
        return res.status(400).send({ message: 'Reply cannot be empty' });
    }

    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) return res.status(404).send({ message: 'Article not found' });

    const comment = article.comments.id(req.params.commentId);
    if (!comment) return res.status(404).send({ message: 'Comment not found' });

    const reply = findReplyRecursive(comment.replies, req.params.replyId);
    if (!reply) return res.status(404).send({ message: 'Reply not found' });
    if (reply.isDeleted) return res.status(400).send({ message: 'Deleted reply cannot be edited' });

    const requesterEmail = String(req.user.email || '').toLowerCase();
    const replierEmail = String(reply.replierEmail || '').toLowerCase();
    const isAdmin = req.user.role === 'admin';

    let isOwner = replierEmail && replierEmail === requesterEmail;
    if (!isOwner && !replierEmail && !isAdmin) {
        const requester = await UserAuthor.findOne({ email: toEmailRegex(requesterEmail) }).select({ firstName: 1, _id: 0 });
        const requesterName = String(requester?.firstName || '').trim().toLowerCase();
        const replyName = String(reply.nameOfUser || '').trim().toLowerCase();
        if (requesterName && replyName && requesterName === replyName) {
            isOwner = true;
            reply.replierEmail = requesterEmail;
        }
    }
    if (!isOwner && !isAdmin) {
        return res.status(403).send({ message: 'Only reply owner can edit this reply' });
    }

    reply.reply = updatedText;
    reply.editedAt = new Date();
    const updatedArticle = await article.save();
    return res.send({ message: 'Reply edited', payload: updatedArticle });
}));

// react to article (like/dislike)
userApp.put('/article-reaction/:articleId', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const { email, action } = req.body;
    if (!email || !['like', 'dislike'].includes(action)) {
        return res.status(400).send({ message: 'Invalid reaction payload' });
    }

    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    applyReaction(article, email, action);
    const updatedArticle = await article.save();

    if (action === 'like' && String(email).toLowerCase() !== String(article.authorData?.email || '').toLowerCase()) {
        await createNotification({
            targetEmail: article.authorData?.email,
            actorEmail: email,
            type: 'article_liked',
            message: `${email} liked your article`,
            refType: 'article',
            refId: article.articleId
        });
    }

    return res.send({ message: 'Article reaction updated', payload: updatedArticle });
}));

// react to comment (like/dislike)
userApp.put('/comment-reaction/:articleId/:commentId', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const { email, action } = req.body;
    if (!email || !['like', 'dislike'].includes(action)) {
        return res.status(400).send({ message: 'Invalid reaction payload' });
    }

    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    const comment = article.comments.id(req.params.commentId);
    if (!comment) {
        return res.status(404).send({ message: 'Comment not found' });
    }

    applyReaction(comment, email, action);
    const updatedArticle = await article.save();
    return res.send({ message: 'Comment reaction updated', payload: updatedArticle });
}));

// react to reply (like/dislike) at any nesting depth
userApp.put('/reply-reaction/:articleId/:commentId/:replyId', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const { email, action } = req.body;
    if (!email || !['like', 'dislike'].includes(action)) {
        return res.status(400).send({ message: 'Invalid reaction payload' });
    }

    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    const comment = article.comments.id(req.params.commentId);
    if (!comment) {
        return res.status(404).send({ message: 'Comment not found' });
    }

    const reply = findReplyRecursive(comment.replies, req.params.replyId);
    if (!reply) {
        return res.status(404).send({ message: 'Reply not found' });
    }

    applyReaction(reply, email, action);
    const updatedArticle = await article.save();
    return res.send({ message: 'Reply reaction updated', payload: updatedArticle });
}));

// track read time + view
userApp.post('/article-reading/:articleId', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const seconds = Number(req.body?.seconds || 0);
    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    article.views = (article.views || 0) + 1;
    article.totalReadTimeSeconds = (article.totalReadTimeSeconds || 0) + Math.max(0, seconds);
    await article.save();
    return res.send({ message: 'reading tracked', payload: { views: article.views, totalReadTimeSeconds: article.totalReadTimeSeconds } });
}));

// bookmark/favourite article
userApp.put('/bookmark/:articleId', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const email = req.user.email;
    const articleId = req.params.articleId;
    const user = await UserAuthor.findOne({ email: toEmailRegex(email) });
    if (!user) {
        return res.status(404).send({ message: 'User not found' });
    }

    const isBookmarked = user.bookmarks.includes(articleId);
    if (isBookmarked) {
        user.bookmarks = user.bookmarks.filter((id) => id !== articleId);
    } else {
        user.bookmarks.push(articleId);
    }
    await user.save();
    return res.send({ message: 'Bookmark updated', payload: user.bookmarks });
}));

// get bookmarks
userApp.get('/bookmarks/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    if (String(req.user.email || '').toLowerCase() !== email && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }
    const user = await UserAuthor.findOne({ email: toEmailRegex(email) });
    if (!user) {
        return res.status(404).send({ message: 'User not found' });
    }

    const bookmarkedArticles = await Article.find({ articleId: { $in: user.bookmarks }, isArticleActive: true });
    return res.send({ message: 'bookmarks', payload: bookmarkedArticles });
}));

// drafts autosave upsert
userApp.put('/draft', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const { error, value } = draftSchema.validate(req.body || {});
    if (error) {
        return res.status(400).send({ message: error.details[0].message });
    }

    const normalizedContent = sanitizeRichHtml(value.content || '');
    const payload = {
        ...value,
        email: String(req.user.email).toLowerCase(),
        tags: extractTags(`${value.title || ''} ${normalizedContent}`),
        mentions: extractMentions(normalizedContent)
    };

    const saved = await Draft.findOneAndUpdate(
        { email: payload.email },
        payload,
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.send({ message: 'draft saved', payload: saved });
}));

userApp.get('/draft/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    if (String(req.user.email || '').toLowerCase() !== email && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    const draft = await Draft.findOne({ email: toEmailRegex(email) });
    return res.send({ message: 'draft', payload: draft || null });
}));

userApp.delete('/draft/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    if (String(req.user.email || '').toLowerCase() !== email && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    await Draft.findOneAndDelete({ email: toEmailRegex(email) });
    return res.send({ message: 'draft deleted' });
}));

// report article/comment
userApp.post('/report', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const { error, value } = reportSchema.validate(req.body || {});
    if (error) {
        return res.status(400).send({ message: error.details[0].message });
    }

    const report = new Report({
        ...value,
        commentId: value.commentId || undefined,
        reporterEmail: req.user.email
    });
    const savedReport = await report.save();
    await logAudit({
        actorEmail: req.user.email,
        action: 'report_content',
        targetType: value.type,
        targetId: value.commentId || value.articleId,
        details: { reason: value.reason }
    });
    return res.status(201).send({ message: 'Report submitted', payload: savedReport });
}));

// update own profile bio/social links
userApp.put('/profile/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const { bio, socialLinks } = req.body;
    const email = String(req.params.email || '').trim().toLowerCase();

    if (String(req.user.email || '').toLowerCase() !== email && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    const updated = await UserAuthor.findOneAndUpdate(
        { email: toEmailRegex(email) },
        { bio: bio || '', socialLinks: socialLinks || { linkedin: '', github: '', website: '' } },
        { new: true }
    );
    if (!updated) {
        return res.status(404).send({ message: 'User not found' });
    }
    return res.send({ message: 'Profile updated', payload: updated });
}));

// get profile details
userApp.get('/profile/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    if (String(req.user.email || '').toLowerCase() !== email && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    const user = await UserAuthor.findOne({ email: toEmailRegex(email) });
    if (!user) {
        return res.status(404).send({ message: 'User not found' });
    }
    return res.send({ message: 'profile', payload: user });
}));

// follow/unfollow author
userApp.put('/follow/:authorEmail', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const authorEmail = String(req.params.authorEmail || '').trim().toLowerCase();
    const followerEmail = String(req.user.email || '').trim().toLowerCase();

    if (!authorEmail) {
        return res.status(400).send({ message: 'Author email is required' });
    }

    if (authorEmail === followerEmail) {
        return res.status(400).send({ message: 'You cannot follow yourself' });
    }

    const author = await UserAuthor.findOne({
        email: toEmailRegex(authorEmail),
        role: { $in: ['author', 'admin'] }
    });

    if (!author) {
        return res.status(404).send({ message: 'Author not found' });
    }

    if (!Array.isArray(author.followers)) {
        author.followers = [];
    }

    const followerIndex = author.followers.findIndex(
        (mail) => String(mail || '').toLowerCase() === followerEmail
    );

    let isFollowing = false;
    if (followerIndex >= 0) {
        author.followers.splice(followerIndex, 1);
        isFollowing = false;
    } else {
        author.followers.push(followerEmail);
        isFollowing = true;
        await createNotification({
            targetEmail: author.email,
            actorEmail: followerEmail,
            type: 'new_follower',
            message: `${followerEmail} started following you`,
            refType: 'author',
            refId: author.email
        });
    }

    await author.save();
    return res.send({
        message: 'follow updated',
        payload: {
            followersCount: author.followers.length,
            isFollowing
        }
    });
}));

// author profile stats + karma + analytics
userApp.get('/author-stats/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const authorEmail = String(req.params.email || '').trim().toLowerCase();
    const requesterEmail = String(req.user.email || '').trim().toLowerCase();

    const author = await UserAuthor.findOne({
        email: toEmailRegex(authorEmail),
        role: { $in: ['author', 'admin'] }
    });

    if (!author) {
        return res.status(404).send({ message: 'Author not found' });
    }

    const articles = await Article.find({ 'authorData.email': toEmailRegex(authorEmail) });
    const postCount = articles.length;
    const commentCount = articles.reduce((total, article) => total + (article.comments?.length || 0), 0);

    let articleScore = 0;
    let commentScore = 0;
    let totalViews = 0;
    let totalReadMinutes = 0;

    articles.forEach((article) => {
        articleScore += (article.likes?.length || 0) - (article.dislikes?.length || 0);
        totalViews += article.views || 0;
        totalReadMinutes += (article.totalReadTimeSeconds || 0) / 60;
        (article.comments || []).forEach((comment) => {
            commentScore += (comment.likes?.length || 0) - (comment.dislikes?.length || 0);
            commentScore += accumulateReplyScore(comment.replies);
        });
    });

    const followers = Array.isArray(author.followers) ? author.followers : [];
    const isFollowing = followers.some((mail) => String(mail || '').toLowerCase() === requesterEmail);
    const karma = articleScore + commentScore;
    const engagementRate = postCount === 0 ? 0 : Number((((articleScore + commentCount) / postCount)).toFixed(2));

    const topPosts = [...articles]
        .map((article) => ({
            articleId: article.articleId,
            title: article.title,
            score: (article.likes?.length || 0) - (article.dislikes?.length || 0) + (article.comments?.length || 0),
            views: article.views || 0
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

    return res.send({
        message: 'author-stats',
        payload: {
            followersCount: followers.length,
            postCount,
            commentCount,
            karma,
            articleScore,
            commentScore,
            isFollowing,
            analytics: {
                totalViews,
                averageReadMinutes: postCount ? Number((totalReadMinutes / postCount).toFixed(2)) : 0,
                engagementRate,
                followerGrowth: followers.length,
                topPosts
            }
        }
    });
}));

// top authors ranked by followers count (desc)
userApp.get('/top-authors', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const requestedLimit = Number(req.query.limit || 3);
    const limit = Number.isNaN(requestedLimit) ? 3 : Math.min(Math.max(requestedLimit, 1), 20);
    const topAuthors = await fetchTopAuthors(limit);

    return res.send({ message: 'top-authors', payload: topAuthors });
}));

// public top authors for landing/home sidebar
userApp.get('/top-authors-public', expressAsyncHandler(async (req, res) => {
    const requestedLimit = Number(req.query.limit || 5);
    const limit = Number.isNaN(requestedLimit) ? 5 : Math.min(Math.max(requestedLimit, 1), 20);
    const topAuthors = await fetchTopAuthors(limit);

    return res.send({ message: 'top-authors', payload: topAuthors });
}));

// get articles by tag
userApp.get('/tags/:tag', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const tag = String(req.params.tag || '').trim().toLowerCase();
    const articles = await Article.find({ isArticleActive: true, tags: tag });
    return res.send({ message: 'tag-articles', payload: articles });
}));

// get articles from followed authors
userApp.get('/following-feed/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const requestedEmail = String(req.params.email || '').trim().toLowerCase();
    const requesterEmail = String(req.user.email || '').trim().toLowerCase();

    if (requestedEmail !== requesterEmail && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    const followedAuthors = await UserAuthor.find({
        role: { $in: ['author', 'admin'] },
        followers: { $elemMatch: { $regex: toEmailRegex(requesterEmail) } }
    }).select({ email: 1, _id: 0 });

    const followedEmails = followedAuthors.map((author) => String(author.email || '').trim().toLowerCase());

    if (followedEmails.length === 0) {
        return res.send({ message: 'following-feed', payload: [] });
    }

    const articles = await Article.aggregate([
        {
            $match: {
                isArticleActive: true
            }
        },
        {
            $addFields: {
                normalizedAuthorEmail: {
                    $toLower: '$authorData.email'
                }
            }
        },
        {
            $match: {
                normalizedAuthorEmail: { $in: followedEmails }
            }
        },
        {
            $project: {
                normalizedAuthorEmail: 0
            }
        }
    ]);

    return res.send({ message: 'following-feed', payload: articles });
}));

// notifications
userApp.get('/notifications/:email', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    if (String(req.user.email || '').toLowerCase() !== email && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    const notifications = await Notification.find({ targetEmail: email }).sort({ createdAt: -1 }).limit(100);
    return res.send({ message: 'notifications', payload: notifications });
}));

userApp.put('/notifications/:id/read', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const notification = await Notification.findById(req.params.id);
    if (!notification) return res.status(404).send({ message: 'Notification not found' });

    const requesterEmail = String(req.user.email || '').toLowerCase();
    const targetEmail = String(notification.targetEmail || '').toLowerCase();
    if (requesterEmail !== targetEmail && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    const updated = await Notification.findByIdAndUpdate(req.params.id, { isRead: true }, { new: true });
    if (!updated) return res.status(404).send({ message: 'Notification not found' });
    return res.send({ message: 'notification updated', payload: updated });
}));

userApp.put('/notifications/:email/read-all', verifyToken, verifyUser, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    const requesterEmail = String(req.user.email || '').trim().toLowerCase();

    if (requesterEmail !== email && req.user.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }

    const result = await Notification.updateMany(
        { targetEmail: email, isRead: false },
        { $set: { isRead: true } }
    );

    return res.send({
        message: 'all notifications marked as read',
        payload: { modifiedCount: result.modifiedCount || 0 }
    });
}));

module.exports=userApp;
