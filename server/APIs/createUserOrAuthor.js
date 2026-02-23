const UserAuthor=require('../models/userAuthorModel');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

function toEmailRegex(email) {
    const escaped = String(email).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${escaped}$`, 'i');
}

async function createUserOrAuthor(req, res) {
    const newUserAuthor = { ...req.body };
    delete newUserAuthor.adminPassword;
    newUserAuthor.role = String(newUserAuthor.role || '').trim().toLowerCase();
    newUserAuthor.firstName = (newUserAuthor.firstName || "User").trim();
    newUserAuthor.lastName = (newUserAuthor.lastName || newUserAuthor.firstName || "User").trim();
    newUserAuthor.email = String(newUserAuthor.email || '').trim().toLowerCase();

    if (!newUserAuthor.email) {
        return res.status(400).send({ message: 'Email is required' });
    }
    if (!newUserAuthor.role) {
        return res.status(400).send({ message: 'Role is required' });
    }

    if (newUserAuthor.password) {
        newUserAuthor.password = await bcrypt.hash(newUserAuthor.password, 10);
    }

    const userInDb=await UserAuthor.findOne({email: toEmailRegex(newUserAuthor.email)})
    if(userInDb !== null){
        const existingRole = String(userInDb.role || '').trim().toLowerCase();

        if (String(userInDb.email || '').toLowerCase() !== newUserAuthor.email) {
            userInDb.email = newUserAuthor.email;
            await userInDb.save();
        }
        if (existingRole !== 'admin' && userInDb.isActive === false) {
            return res.status(403).send({ message: 'Account blocked by admin. Please contact admin to get unblocked.' });
        }

        if (existingRole === 'admin' && newUserAuthor.role !== 'admin') {
            return res.status(403).send({
                message: 'This account is registered as admin. Select admin role and enter admin password.'
            });
        }

        if(existingRole === newUserAuthor.role){
            const token = jwt.sign(
                { email: userInDb.email, role: existingRole },
                process.env.JWT_SECRET,
                { expiresIn: '1d' }
            );
            res.status(200).send({message:newUserAuthor.role,payload:userInDb,token});
        }else if(existingRole === 'author' && newUserAuthor.role === 'user'){
            const token = jwt.sign(
                { email: userInDb.email, role: existingRole },
                process.env.JWT_SECRET,
                { expiresIn: '1d' }
            );
            // Author is a superset role: allow "user" selection for author accounts.
            res.status(200).send({message:newUserAuthor.role,payload:userInDb,token});
        }else{
            res.send({message:"Invalid role"})
        }
    }else{
        let newUser=new UserAuthor(newUserAuthor);
        let newUserOrAuthorDoc=await newUser.save();
        const token = jwt.sign(
            { email: newUserOrAuthorDoc.email, role: newUserOrAuthorDoc.role },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );
        res.status(201).send({message:newUserOrAuthorDoc.role,payload:newUserOrAuthorDoc,token});
    }
}
module.exports = createUserOrAuthor;
