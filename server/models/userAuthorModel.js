const mongoose = require('mongoose');

const userAuthorSchema = new mongoose.Schema({
    role: {
        type: String,
        required: true,
    },
    firstName: {
        type: String,
        required: true,
    },
    lastName: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    password: {
        type: String,
        required: false,
    },
    profileImageUrl: {
        type: String,
        required: false,
    },
    bio: {
        type: String,
        default: "",
    },
    socialLinks: {
        linkedin: { type: String, default: "" },
        github: { type: String, default: "" },
        website: { type: String, default: "" }
    },
    followers: {
        type: [String],
        default: []
    },
    shadowBanned: {
        type: Boolean,
        default: false
    },
    warningCount: {
        type: Number,
        default: 0
    },
    bookmarks: {
        type: [String],
        default: []
    },
    isActive: {
        type: Boolean,
        default: true,
    }
},{"strict":"throw"});

//
const UserAuthor = mongoose.model('userAuthor', userAuthorSchema);


module.exports = UserAuthor;
