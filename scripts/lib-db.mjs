import { MongoClient } from "mongodb";
import fs from "fs";
export function getUri() {
  const env = fs.readFileSync("/workspace/bahriapulse/.env.local","utf8");
  const pw = env.match(/BP_DB_PASSWORD=(\w+)/)[1];
  return `mongodb://bahriapulse_app:${pw}@ac-heusdee-shard-00-00.bautdfq.mongodb.net:27017,ac-heusdee-shard-00-01.bautdfq.mongodb.net:27017,ac-heusdee-shard-00-02.bautdfq.mongodb.net:27017/bahriapulse?ssl=true&authSource=admin&replicaSet=atlas-8ulj4f-shard-0&retryWrites=true&w=majority`;
}
export function getSrvUri() {
  const env = fs.readFileSync("/workspace/bahriapulse/.env.local","utf8");
  const pw = env.match(/BP_DB_PASSWORD=(\w+)/)[1];
  return `mongodb+srv://bahriapulse_app:${pw}@winhdowconfigurator.bautdfq.mongodb.net/bahriapulse?retryWrites=true&w=majority`;
}
export async function connect() {
  const c = new MongoClient(getUri());
  await c.connect();
  return c;
}
