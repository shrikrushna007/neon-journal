const AuditLog = require('../models/auditLogModel');

async function logAudit(payload) {
    if (!payload?.actorEmail || !payload?.action || !payload?.targetType) return;
    await AuditLog.create({
        actorEmail: String(payload.actorEmail).toLowerCase(),
        action: payload.action,
        targetType: payload.targetType,
        targetId: payload.targetId || '',
        details: payload.details || {}
    });
}

module.exports = { logAudit };
