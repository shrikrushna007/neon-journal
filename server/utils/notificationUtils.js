const Notification = require('../models/notificationModel');

async function createNotification(payload) {
    if (!payload?.targetEmail || !payload?.type || !payload?.message) return;
    await Notification.create({
        targetEmail: String(payload.targetEmail).toLowerCase(),
        actorEmail: String(payload.actorEmail || '').toLowerCase(),
        type: payload.type,
        message: payload.message,
        refType: payload.refType || '',
        refId: payload.refId || ''
    });
}

module.exports = { createNotification };
