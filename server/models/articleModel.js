const mongoose = require('mongoose');

const authorDataSchema = new mongoose.Schema({
    nameOfAuthor:{
        type: String,
        required: true
    },
    email:{
        type: String,
        required: true,
    },
    profileImageUrl:{
        type: String,
        required: false
    }

},{"strict":"throw"})

const replySchema = new mongoose.Schema({
    nameOfUser: {
        type: String,
        required: true
    },
    replierEmail: {
        type: String,
        required: false
    },
    reply: {
        type: String,
        required: true
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    likes: {
        type: [String],
        default: []
    },
    dislikes: {
        type: [String],
        default: []
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    editedAt: {
        type: Date,
        default: null
    }
}, { strict: "throw" })

replySchema.add({
    replies: [replySchema]
})

const userCommentsSchema = new mongoose.Schema({
    nameOfUser:{
        type: String,
        required: true
    },
    commenterEmail: {
        type: String,
        required: false
    },
    comment:{
        type: String,
        required: true
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    isHidden: {
        type: Boolean,
        default: false
    },
    likes: {
        type: [String],
        default: []
    },
    dislikes: {
        type: [String],
        default: []
    },
    replies: [replySchema],
    createdAt: {
        type: Date,
        default: Date.now
    },
    editedAt: {
        type: Date,
        default: null
    }

},{"strict":"throw"})


const articleSchema = new mongoose.Schema({
    authorData: authorDataSchema,

    articleId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    title: {
        type: String,
        required: true,
    },
    category: {
        type: String,
        required: true,
    },
    content: {
        type: String,
        required: true,
    },
    coverImageUrl: {
        type: String,
        default: ''
    },
    tags: {
        type: [String],
        default: []
    },
    mentions: {
        type: [String],
        default: []
    },
    dateOfCreation: {
        type: String,
        required: true,
    },
    dateOfModification: {
        type: String,
        required: true,
    },
    likes: {
        type: [String],
        default: []
    },
    dislikes: {
        type: [String],
        default: []
    },
    views: {
        type: Number,
        default: 0
    },
    totalReadTimeSeconds: {
        type: Number,
        default: 0
    },
    comments:[userCommentsSchema],

    isArticleActive: {
        type: Boolean,
        required: true,
    }
},{"strict":"throw"})

const Article = mongoose.model('article', articleSchema);
module.exports = Article;
