const jwt = require('jsonwebtoken');
const UserAuthor = require('../models/userAuthorModel');

function toEmailRegex(email) {
    const escaped = String(email).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${escaped}$`, 'i');
}

async function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    if (!token) {
        return res.status(401).send({ message: 'No token provided' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const normalizedEmail = String(decoded.email || '').trim().toLowerCase();
        const account = await UserAuthor.findOne({ email: toEmailRegex(normalizedEmail) });
        if (!account) {
            return res.status(403).send({ message: 'Account not found' });
        }

        if (account.role !== 'admin' && account.isActive === false) {
            return res.status(403).send({ message: 'Account blocked by admin. Please contact admin to get unblocked.' });
        }

        req.user = {
            email: account.email,
            role: account.role,
        };
        next();
    } catch (err) {
        return res.status(403).send({ message: 'Invalid token' });
    }
}

module.exports = verifyToken;
