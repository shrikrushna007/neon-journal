const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    actorEmail: {
        type: String,
        required: true
    },
    action: {
        type: String,
        required: true
    },
    targetType: {
        type: String,
        required: true
    },
    targetId: {
        type: String,
        default: ''
    },
    details: {
        type: Object,
        default: {}
    }
}, { strict: 'throw', timestamps: true });

module.exports = mongoose.model('auditLog', auditLogSchema);
