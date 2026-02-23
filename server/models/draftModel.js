const mongoose = require('mongoose');

const draftSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true
    },
    title: {
        type: String,
        default: ''
    },
    category: {
        type: String,
        default: ''
    },
    content: {
        type: String,
        default: ''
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
    }
}, { strict: 'throw', timestamps: true });

draftSchema.index({ email: 1 }, { unique: true });

module.exports = mongoose.model('draft', draftSchema);
