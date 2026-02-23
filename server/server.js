const exp = require("express");
const app = exp();
require('dotenv').config();//process.env
const mongoose = require("mongoose");
const userApp = require("./APIs/userApi");
const authorApp = require("./APIs/authorApi");
const adminApp = require("./APIs/adminApi");
const cors = require('cors')
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const isProduction = process.env.NODE_ENV === 'production';

app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
const allowedOrigins = [
    process.env.CLIENT_ORIGIN,
    "https://neon-journal.vercel.app",
    "https://blog.shrikrushna.me"
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin) return callback(null, true);

        if (
            allowedOrigins.includes(origin) ||
            origin.includes("vercel.app")
        ) {
            callback(null, true);
        } else {
            callback(new Error("Not allowed by CORS"));
        }
    },
    credentials: true
}));

const limiter = rateLimit({
    windowMs: isProduction ? 15 * 60 * 1000 : 60 * 1000,
    max: isProduction ? 300 : 5000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests. Please try again shortly.' }
});
app.use(limiter);

const port = process.env.PORT || 4000;
const dbUrl = process.env.MONGO_URI;

if (!process.env.JWT_SECRET) {
    throw new Error("Missing JWT_SECRET in environment variables");
}
if (!dbUrl) {
    throw new Error("Missing MONGO_URI in environment variables");
}

//db connection
mongoose.connect(dbUrl)
    .then(() => {
        app.listen(port, () => console.log(`server listening on port ${port}..`))
        console.log("DB connection success")
    })
    .catch(err => console.log("Error in DB connection ", err))

//body parser middleware
app.use(exp.json())
//connect API rouites
app.use('/user-api', userApp)
app.use("/author-api", authorApp)
app.use('/admin-api', adminApp)


//error handler
app.use((err, req, res, next) => {
    console.log("err object in express error handler :", err)
    const status = err.status || 500
    res.status(status).send({ message: err.message || 'Something went wrong' })
})
