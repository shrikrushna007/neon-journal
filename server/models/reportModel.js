const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['article', 'comment'],
        required: true
    },
    articleId: {
        type: String,
        required: true
    },
    commentId: {
        type: String,
        required: false
    },
    reason: {
        type: String,
        required: true
    },
    reporterEmail: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['open', 'resolved'],
        default: 'open'
    }
}, { strict: 'throw', timestamps: true });

const Report = mongoose.model('report', reportSchema);
module.exports = Report;
