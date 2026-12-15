import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { startServer } from '../src/server.js';

if (process.env.NODE_ENV === 'production') throw new Error('Use npm start with your managed MongoDB instance in production.');
const dataDirectory = path.resolve('.local');
const dbPath = path.join(dataDirectory, 'mongo');
await mkdir(dbPath, { recursive: true });
if (!process.env.JWT_SECRET) {
  const secretFile = path.join(dataDirectory, 'jwt-secret');
  try { await writeFile(secretFile, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  process.env.JWT_SECRET = await readFile(secretFile, 'utf8');
}
if (!process.env.ADMIN_EMAIL && !process.env.ADMIN_PASSWORD) {
  const accountFile = path.join(dataDirectory, 'admin.json');
  const account = { email: 'admin@carefield.local', password: randomBytes(18).toString('base64url') };
  try { await writeFile(accountFile, JSON.stringify(account, null, 2), { flag: 'wx', mode: 0o600 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  const saved = JSON.parse(await readFile(accountFile, 'utf8'));
  process.env.ADMIN_EMAIL = saved.email;
  process.env.ADMIN_PASSWORD = saved.password;
  console.log('Local administrator credentials are in .local/admin.json');
}
const mongo = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', dbName: 'carefield' } });
process.env.MONGO_URI = mongo.getUri('carefield');
try {
  await startServer(() => mongo.stop({ doCleanup: false }));
} catch (error) {
  console.error(error.message);
  await mongo.stop({ doCleanup: false });
  process.exit(1);
}

