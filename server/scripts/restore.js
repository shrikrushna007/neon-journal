require('dotenv').config();
const { execSync } = require('child_process');

const dbUrl = process.env.MONGO_URI;
const dumpPath = process.argv[2];

if (!dbUrl) {
  console.error('Missing MONGO_URI in environment variables');
  process.exit(1);
}

if (!dumpPath) {
  console.error('Usage: node scripts/restore.js <dump-folder-path>');
  process.exit(1);
}

try {
  execSync(`mongorestore --uri=\"${dbUrl}\" --drop \"${dumpPath}\"`, { stdio: 'inherit' });
  console.log('Restore completed');
} catch (err) {
  console.error('Restore failed', err.message);
  process.exit(1);
}
