const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    targetEmail: {
        type: String,
        required: true,
        index: true
    },
    actorEmail: {
        type: String,
        default: ''
    },
    type: {
        type: String,
        enum: ['new_follower', 'new_comment', 'new_reply', 'article_liked', 'report_resolved', 'admin_warning'],
        required: true
    },
    message: {
        type: String,
        required: true
    },
    refType: {
        type: String,
        default: ''
    },
    refId: {
        type: String,
        default: ''
    },
    isRead: {
        type: Boolean,
        default: false
    }
}, { strict: 'throw', timestamps: true });

module.exports = mongoose.model('notification', notificationSchema);
