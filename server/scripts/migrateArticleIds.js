require('dotenv').config();
const mongoose = require('mongoose');
const crypto = require('crypto');
const Article = require('../models/articleModel');

function generateUniqueId(usedIds) {
  let id = '';
  do {
    id = crypto.randomUUID();
  } while (usedIds.has(id));
  usedIds.add(id);
  return id;
}

async function migrate() {
  const dbUrl = process.env.MONGO_URI;
  if (!dbUrl) {
    throw new Error('Missing MONGO_URI in environment variables');
  }

  await mongoose.connect(dbUrl);

  const articles = await Article.find({}, { _id: 1, articleId: 1 }).lean();
  const seen = new Set();
  const updates = [];

  for (const article of articles) {
    const normalizedId = String(article.articleId || '').trim();
    const isMissing = normalizedId.length === 0;
    const isDuplicate = !isMissing && seen.has(normalizedId);

    if (isMissing || isDuplicate) {
      updates.push({
        updateOne: {
          filter: { _id: article._id },
          update: { $set: { articleId: generateUniqueId(seen) } }
        }
      });
      continue;
    }

    seen.add(normalizedId);
  }

  if (updates.length === 0) {
    console.log('No articleId migration needed');
    return;
  }

  const result = await Article.bulkWrite(updates);
  console.log(`Updated ${result.modifiedCount || 0} articleId value(s)`);
}

migrate()
  .then(async () => {
    await mongoose.disconnect();
    console.log('Migration completed');
  })
  .catch(async (err) => {
    console.error('Migration failed:', err.message);
    try {
      await mongoose.disconnect();
    } catch {
      // no-op
    }
    process.exit(1);
  });
