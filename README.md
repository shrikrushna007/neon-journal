# Neon Journal (Full-Stack Blog Platform)

Neon Journal is a role-based blog platform with Clerk authentication, JWT-protected APIs, author/admin controls, moderation workflows, personalized feeds, and modern publishing features.

🔗 Live Demo: https://blog.shrikrushna.me  

## Tech Stack

- Frontend: React 19, Vite, React Router, Axios, React Hook Form, Bootstrap
- Backend: Node.js, Express, Mongoose, JWT, Joi, Multer, Sharp
- Auth: Clerk (frontend) + JWT tokens (backend)
- Database: MongoDB

## Roles and Permissions

- User: read, react, comment, reply, bookmark, follow, report
- Author: all user permissions + create/edit/delete own articles + upload cover images
- Admin: all author permissions + user moderation + report queue + recycle bin + audit logs

## Implemented Features

### Core platform

- Role selection flow (`/role`) with redirection to landing page (`/home`)
- Protected API access with JWT and role guards
- Blocked-user enforcement and blocked state screens

### Publishing and reading

- Rich text editor for article creation/edit
- Cover image upload with server-side compression (`sharp`) + Cloudinary storage
- Category suggestions + custom category input
- Article tags (`#tag`) and mentions (`@email`) extraction
- Article reactions, comment reactions, nested replies (replies-to-replies)
- Edit/delete own comments and replies (with ownership checks)
- Comment/reply timestamps with edited indicator
- Side navigation between articles
- Reading enhancements:
  - Estimated read time
  - Table of contents from headings
  - Font size controls
  - Print mode
  - Share button (Web Share / clipboard fallback)

### Feed, search, discovery

- Personalized home feed ranking based on:
  - Follow graph boost
  - Recency
  - Engagement (likes/comments)
- Home sidebar modules:
  - Trending Topics
  - Top Authors
  - Most Liked Articles
  - Recently Viewed Articles (local reading history)
- Following feed toggle
- Search endpoint with filters:
  - query
  - category
  - date range
  - sort mode
- Dedicated tag pages (`/tags/:tag`)

### Drafts and autosave

- Draft autosave while writing
- Draft restore on reopening create page
- Draft delete on successful publish

### Social and profile

- Follow/unfollow authors
- Author stats in profile:
  - followers
  - posts
  - comments
  - karma
- Author analytics dashboard:
  - total views
  - average read time
  - engagement rate
  - follower growth
  - top posts (clickable rows that open article details)

### Moderation and trust/safety

- Report content/comment
- Admin moderation queue + resolve reports
- Admin recycle bin restore for soft-deleted articles
- Admin comment hide/unhide
- Admin warning system
- Shadow-ban support
- Audit logs for admin actions
- Global rate limiting + helmet security headers
- Joi validation for key endpoints

### Notifications

- Notifications for:
  - new follower
  - new comment
  - new reply
  - article liked
  - report resolved
  - admin warning
- Header unread count + notifications page
- Mark single notification as read
- Mark all notifications as read

### SEO + PWA

- Base meta tags and Open Graph tags
- Canonical URL in HTML template
- Dynamic article meta updates
- Sitemap (`public/sitemap.xml`)
- Manifest + service worker caching for install/offline basics

## Project Structure

- `client/` - React app
- `server/` - Express API and MongoDB models

## Environment Variables

### Frontend (`client/.env` or `client/.env.local`)

```env
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_key
VITE_API_BASE_URL=http://localhost:4000
```

### Backend (`server/.env`)

```env
PORT=4000
MONGO_URI=your_mongodb_connection_string_with_db_name
JWT_SECRET=your_jwt_secret
ADMIN_ROLE_PASSWORD=your_admin_role_password
CLIENT_ORIGIN=http://localhost:5173
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

## Installation and Run

### 1) Install dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 2) Run backend

```bash
cd server
npm start
```

### 3) Run frontend

```bash
cd client
npm run dev
```

## MongoDB Notes / Migration

If your DB has older records, run these safe updates in `mongosh`:

```js
use blogapp

db.userauthors.updateMany({}, { $set: { followers: [], shadowBanned: false, warningCount: 0 } })
db.articles.updateMany({}, { $set: { coverImageUrl: "", tags: [], mentions: [], views: 0, totalReadTimeSeconds: 0 } })
db.articles.updateMany({ "comments.isHidden": { $exists: false } }, { $set: { "comments.$[].isHidden": false } })
```

If typo field exists from an earlier command:

```js
db.articles.updateMany(
  {},
  {
    $set: { totalReadTimeSeconds: 0 },
    $unset: { totalReadTimeSecontotalReadTimeSeconds: "" }
  }
)
```

## Backup and Restore (Backend scripts)

From `server/`:

```bash
npm run backup
npm run restore -- <dump-folder-path>
```

Requires MongoDB database tools (`mongodump`, `mongorestore`) in PATH.

## Quality Checks

Frontend:

```bash
cd client
npm run lint
npm run build
```

Backend quick API load check:

```bash
cd server
node -e "require('./APIs/userApi');require('./APIs/adminApi');require('./APIs/authorApi');console.log('api-load-ok')"
```

## Deployment Checklist

### 1) Backend and frontend hosting model

- Deploy backend and frontend separately (current backend does not serve Vite static build).
- Set `VITE_API_BASE_URL` in frontend to deployed backend URL.
- Set `CLIENT_ORIGIN` in backend to deployed frontend URL.

### 2) Required production environment variables

Frontend:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_live_xxx
VITE_API_BASE_URL=https://your-backend-domain
```

Backend:

```env
PORT=4000
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/<dbName>?retryWrites=true&w=majority
JWT_SECRET=strong_random_secret
ADMIN_ROLE_PASSWORD=strong_admin_password
CLIENT_ORIGIN=https://your-frontend-domain
CLOUDINARY_CLOUD_NAME=xxx
CLOUDINARY_API_KEY=xxx
CLOUDINARY_API_SECRET=xxx
```

### 3) MongoDB Atlas

- Use a URI with explicit database name (for example `/blogapp`).
- Add deployment IP access in Atlas Network Access.
- Ensure database user permissions are valid for read/write on target DB.

### 4) Clerk production setup

- Use production Clerk publishable key in frontend.
- Configure allowed redirect URLs for your production domains in Clerk dashboard.
- Verify sign-in/sign-up redirect routes match app routes (`/role`, `/home`).

### 5) Security and operations

- Do not commit `.env` files.
- Rotate any secrets that were ever shared in chat/screenshots.
- Keep HTTPS enabled on both frontend and backend.
- Keep backups enabled (optional `npm run backup`).

### 6) Pre-deploy verification

- `npm run lint && npm run build` in `client`.
- Start backend with production env and verify:
  - DB connection success
  - image upload to Cloudinary works
  - login, article create, comment/reply flows work
  - CORS allows frontend domain

## Known Notes

- Existing legacy article date strings remain as stored; new/edited articles use corrected month formatting (`DD-MM-YYYY ...`).
- Service worker caching is basic and can be expanded for advanced offline strategies.

## License

For academic/personal project usage unless you define otherwise.
