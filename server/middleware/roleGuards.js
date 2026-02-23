function verifyAuthor(req, res, next) {
    if (req.user?.role !== 'author' && req.user?.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }
    next();
}

function verifyUser(req, res, next) {
    if (req.user?.role !== 'user' && req.user?.role !== 'author' && req.user?.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }
    next();
}

function verifyAdmin(req, res, next) {
    if (req.user?.role !== 'admin') {
        return res.status(403).send({ message: 'Access denied' });
    }
    next();
}

module.exports = { verifyAuthor, verifyUser, verifyAdmin };
