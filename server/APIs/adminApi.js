const exp=require('express');
const adminApp=exp.Router();
const expressAsyncHandler=require('express-async-handler');
const createUserOrAuthor=require('./createUserOrAuthor');
const verifyToken = require('../middleware/verifyToken');
const { verifyAdmin } = require('../middleware/roleGuards');
const UserAuthor = require('../models/userAuthorModel');
const Article = require('../models/articleModel');
const Report = require('../models/reportModel');
const Notification = require('../models/notificationModel');
const AuditLog = require('../models/auditLogModel');
const { createNotification } = require('../utils/notificationUtils');
const { logAudit } = require('../utils/auditUtils');

function toEmailRegex(email) {
    const escaped = String(email).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${escaped}$`, 'i');
}

//create new admin
adminApp.post('/admin', expressAsyncHandler(async (req, res) => {
    const adminPassword = req.body?.adminPassword;
    const expectedPassword = process.env.ADMIN_ROLE_PASSWORD;

    if (!expectedPassword) {
        return res.status(500).send({ message: 'Admin password is not configured on server' });
    }

    if (!adminPassword || adminPassword !== expectedPassword) {
        return res.status(403).send({ message: 'Invalid admin password' });
    }

    delete req.body.adminPassword;
    req.body.role = 'admin';
    return createUserOrAuthor(req, res);
}));

//read all users and authors
adminApp.get('/users-authors', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const usersAuthors = await UserAuthor.find({ role: { $in: ['user', 'author'] } }).sort({ role: 1, email: 1 });
    res.send({ message: 'users-authors', payload: usersAuthors });
}));

//block or unblock user/author by email
adminApp.put('/block-unblock/:email', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').toLowerCase();
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
        return res.status(400).send({ message: 'isActive must be boolean' });
    }

    const updatedUser = await UserAuthor.findOneAndUpdate(
        { email: toEmailRegex(email), role: { $in: ['user', 'author'] } },
        { isActive },
        { new: true }
    );

    if (!updatedUser) {
        return res.status(404).send({ message: 'user/author not found' });
    }

    await logAudit({
        actorEmail: req.user.email,
        action: isActive ? 'unblock_user' : 'block_user',
        targetType: 'user',
        targetId: updatedUser.email
    });

    res.send({ message: 'status updated', payload: updatedUser });
}));

//shadow-ban or unshadow-ban
adminApp.put('/shadow-ban/:email', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').toLowerCase();
    const { shadowBanned } = req.body;
    if (typeof shadowBanned !== 'boolean') {
        return res.status(400).send({ message: 'shadowBanned must be boolean' });
    }

    const updatedUser = await UserAuthor.findOneAndUpdate(
        { email: toEmailRegex(email), role: { $in: ['user', 'author'] } },
        { shadowBanned },
        { new: true }
    );

    if (!updatedUser) {
        return res.status(404).send({ message: 'user/author not found' });
    }

    await logAudit({
        actorEmail: req.user.email,
        action: shadowBanned ? 'shadow_ban_user' : 'unshadow_ban_user',
        targetType: 'user',
        targetId: updatedUser.email
    });

    res.send({ message: 'shadow status updated', payload: updatedUser });
}));

//issue warning to user
adminApp.put('/warn/:email', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const email = String(req.params.email || '').toLowerCase();
    const { reason = 'Admin warning issued' } = req.body;

    const updatedUser = await UserAuthor.findOneAndUpdate(
        { email: toEmailRegex(email), role: { $in: ['user', 'author'] } },
        { $inc: { warningCount: 1 } },
        { new: true }
    );

    if (!updatedUser) {
        return res.status(404).send({ message: 'user/author not found' });
    }

    await createNotification({
        targetEmail: updatedUser.email,
        actorEmail: req.user.email,
        type: 'admin_warning',
        message: `Admin warning: ${reason}`,
        refType: 'warning',
        refId: updatedUser.email
    });

    await logAudit({
        actorEmail: req.user.email,
        action: 'warn_user',
        targetType: 'user',
        targetId: updatedUser.email,
        details: { reason }
    });

    res.send({ message: 'warning issued', payload: updatedUser });
}));

//hide/unhide comment
adminApp.put('/comments/:articleId/:commentId/hide', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const { hidden } = req.body;
    if (typeof hidden !== 'boolean') {
        return res.status(400).send({ message: 'hidden must be boolean' });
    }

    const article = await Article.findOne({ articleId: req.params.articleId });
    if (!article) return res.status(404).send({ message: 'Article not found' });

    const comment = article.comments.id(req.params.commentId);
    if (!comment) return res.status(404).send({ message: 'Comment not found' });

    comment.isHidden = hidden;
    await article.save();

    await logAudit({
        actorEmail: req.user.email,
        action: hidden ? 'hide_comment' : 'unhide_comment',
        targetType: 'comment',
        targetId: req.params.commentId,
        details: { articleId: req.params.articleId }
    });

    res.send({ message: 'comment moderation updated', payload: article });
}));

//get moderation queue reports
adminApp.get('/reports', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const reports = await Report.find({ status: 'open' }).sort({ createdAt: -1 });
    res.send({ message: 'reports', payload: reports });
}));

//resolve report
adminApp.put('/reports/:id/resolve', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const updated = await Report.findByIdAndUpdate(req.params.id, { status: 'resolved' }, { new: true });
    if (!updated) {
        return res.status(404).send({ message: 'Report not found' });
    }

    await createNotification({
        targetEmail: updated.reporterEmail,
        actorEmail: req.user.email,
        type: 'report_resolved',
        message: 'Your report has been reviewed and resolved',
        refType: 'report',
        refId: updated._id.toString()
    });

    await logAudit({
        actorEmail: req.user.email,
        action: 'resolve_report',
        targetType: 'report',
        targetId: updated._id.toString()
    });

    res.send({ message: 'report resolved', payload: updated });
}));

//get audit logs
adminApp.get('/audit-logs', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(300);
    res.send({ message: 'audit-logs', payload: logs });
}));

//get recycle bin (soft deleted articles)
adminApp.get('/recycle-bin', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const deletedArticles = await Article.find({ isArticleActive: false }).sort({ dateOfModification: -1 });
    res.send({ message: 'recycle-bin', payload: deletedArticles });
}));

//restore article from recycle bin
adminApp.put('/recycle-bin/:articleId/restore', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const article = await Article.findOneAndUpdate(
        { articleId: req.params.articleId },
        { isArticleActive: true },
        { new: true }
    );
    if (!article) {
        return res.status(404).send({ message: 'Article not found' });
    }

    await logAudit({
        actorEmail: req.user.email,
        action: 'restore_article',
        targetType: 'article',
        targetId: req.params.articleId
    });

    res.send({ message: 'article restored', payload: article });
}));

//admin notifications (optional panel)
adminApp.get('/notifications', verifyToken, verifyAdmin, expressAsyncHandler(async (req, res) => {
    const notifications = await Notification.find({ targetEmail: String(req.user.email).toLowerCase() }).sort({ createdAt: -1 }).limit(100);
    res.send({ message: 'notifications', payload: notifications });
}));

module.exports=adminApp;
