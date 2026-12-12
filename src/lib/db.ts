import "server-only";
import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");

type Cache = { client: MongoClient; ready: Promise<Db> };
const g = globalThis as unknown as { __mongo?: Cache };

function init(): Cache {
  const client = new MongoClient(uri!, { maxPoolSize: 10 });
  const ready = client.connect().then(async (c) => {
    const db = c.db(process.env.MONGODB_DB || "tab");
    await Promise.all([
      db.collection("groups").createIndex({ inviteToken: 1 }, { unique: true }),
      db.collection("groups").createIndex({ "members.userId": 1 }),
      db.collection("expenses").createIndex({ groupId: 1, date: -1 }),
      db.collection("settlements").createIndex({ groupId: 1, createdAt: -1 }),
      db.collection("users").createIndex({ loginKey: 1 }, { unique: true }),
      db.collection("users").createIndex({ googleSub: 1 }, { unique: true, sparse: true }),
      db.collection("expenses").createIndex({ clientId: 1 }, { unique: true }),
      db.collection("settlements").createIndex({ clientId: 1 }, { unique: true }),
      db.collection("activity").createIndex({ groupId: 1, createdAt: -1 }),
    ]).catch(() => {});
    return db;
  });
  return { client, ready };
}

export function getDb(): Promise<Db> {
  if (!g.__mongo) g.__mongo = init();
  return g.__mongo.ready;
}

/** The connected client, for transactions. */
export async function getClient(): Promise<MongoClient> {
  await getDb();
  return g.__mongo!.client;
}
