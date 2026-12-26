import { MongoClient, Db } from "mongodb";

// The box/dev DNS sometimes fails SRV lookups; this standard form points at the same Atlas cluster.
const STANDARD_HOSTS =
  "ac-heusdee-shard-00-00.bautdfq.mongodb.net:27017,ac-heusdee-shard-00-01.bautdfq.mongodb.net:27017,ac-heusdee-shard-00-02.bautdfq.mongodb.net:27017";

declare global {

  var _bpMongo: Promise<MongoClient> | undefined;
}

function standardFromSrv(uri: string): string | null {
  const m = uri.match(/^mongodb\+srv:\/\/([^@]+)@[^/]+\/([^?]*)(\?.*)?$/);
  if (!m) return null;
  return `mongodb://${m[1]}@${STANDARD_HOSTS}/${m[2]}?ssl=true&authSource=admin&replicaSet=atlas-8ulj4f-shard-0&retryWrites=true&w=majority`;
}

async function createClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  try {
    const c = new MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
    await c.connect();
    return c;
  } catch (err) {
    const alt = uri.startsWith("mongodb+srv://") ? standardFromSrv(uri) : null;
    const code = (err as { code?: string }).code;
    if (alt && (code === "ENODATA" || code === "ENOTFOUND" || code === "ETIMEOUT")) {
      const c = new MongoClient(alt, { serverSelectionTimeoutMS: 15000 });
      await c.connect();
      return c;
    }
    throw err;
  }
}

export async function getDb(): Promise<Db> {
  if (!global._bpMongo) {
    global._bpMongo = createClient().catch((e) => {
      global._bpMongo = undefined;
      throw e;
    });
  }
  const client = await global._bpMongo;
  return client.db("bahriapulse");
}
