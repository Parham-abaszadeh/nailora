import { MongoClient } from 'mongodb';

async function connect() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  const db = (await new MongoClient(process.env.MONGODB_URI).connect()).db('nailora');
  const unique = (name, keys) => db.collection(name).createIndex(keys, { unique: true });
  await Promise.all([unique('users', { phone: 1 }), unique('admins', { email: 1 }), unique('bookings', { slot: 1 }), unique('courses', { phone: 1, title: 1 })]);
  return db;
}

export function getDb() {
  globalThis.mongo ??= connect().catch((e) => { globalThis.mongo = undefined; throw e; });
  return globalThis.mongo;
}
