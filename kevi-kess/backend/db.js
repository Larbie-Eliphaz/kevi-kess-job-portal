const { randomUUID } = require('crypto');
const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const databaseName = process.env.MONGODB_DB || 'kevi_kess';

let clientPromise;

function getClient() {
  if (!clientPromise) {
    clientPromise = MongoClient.connect(uri).catch((error) => {
      clientPromise = null;
      throw error;
    });
  }
  return clientPromise;
}

async function getDb() {
  const client = await getClient();
  return client.db(databaseName);
}

async function getCollection(name) {
  const db = await getDb();
  return db.collection(name);
}

async function initializeSchema() {
  const db = await getDb();
  await Promise.all([
    db.collection('Accounts').createIndex({ email: 1 }, { unique: true }),
    db.collection('Applicants').createIndex({ applicantId: 1 }, { unique: true }),
    db.collection('Applications').createIndex(
      { job: 1, candidate: 1 },
      { unique: true }
    ),
    db.collection('Sessions').createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection('Sessions').createIndex({ account: 1 }),
    db.collection('Sessions').createIndex({ expiresAt: 1 }),
    db.collection('AdminSessions').createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection('AdminSessions').createIndex({ expiresAt: 1 }),
    db.collection('Jobs').createIndex({ status: 1, createdAt: -1 }),
    db.collection('Jobs').createIndex({ employer: 1, createdAt: -1 }),
    db.collection('Applications').createIndex({ candidate: 1, createdAt: -1 }),
    db.collection('Applications').createIndex({ employer: 1, status: 1 }),
    db.collection('Notifications').createIndex({ account: 1, createdAt: -1 }),
    db.collection('Candidates').createIndex({ createdAt: -1 }),
    db.collection('Employers').createIndex({ createdAt: -1 }),
    db.collection('Accounts').createIndex({ role: 1, createdAt: -1 })
  ]);
}

function isValidId(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function newId() {
  return randomUUID();
}

module.exports = { getClient, getDb, getCollection, initializeSchema, isValidId, newId };
