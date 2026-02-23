require('dotenv').config();
const { execSync } = require('child_process');
const path = require('path');

const dbUrl = process.env.MONGO_URI;
if (!dbUrl) {
  console.error('Missing MONGO_URI in environment variables');
  process.exit(1);
}

const outputDir = path.join(__dirname, '..', 'backups', `backup-${Date.now()}`);

try {
  execSync(`mongodump --uri=\"${dbUrl}\" --out=\"${outputDir}\"`, { stdio: 'inherit' });
  console.log(`Backup created at ${outputDir}`);
} catch (err) {
  console.error('Backup failed', err.message);
  process.exit(1);
}
