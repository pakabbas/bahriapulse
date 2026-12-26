import fs from "fs";
import { connect } from "./lib-db.mjs";
const posts = JSON.parse(fs.readFileSync("/workspace/bahriapulse/data/classified.json", "utf8"));
const c = await connect();
const db = c.db("bahriapulse");
const col = db.collection("posts");
const ops = posts.map(p => ({
  updateOne: {
    filter: { postUrl: p.postUrl },
    update: {
      $set: { ...p, postedAt: p.postedAt ? new Date(p.postedAt) : null, scrapedAt: new Date(p.scrapedAt) },
      $setOnInsert: { status: "open", firstSeenAt: new Date() },
    },
    upsert: true,
  },
}));
const res = await col.bulkWrite(ops);
console.log("upserted", res.upsertedCount, "modified", res.modifiedCount, "matched", res.matchedCount);
await db.collection("meta").updateOne({ _id: "sync" }, { $set: { lastSyncedAt: new Date(), lastSyncSource: "initial-load" } }, { upsert: true });
console.log("total", await col.countDocuments());
console.log(await col.aggregate([{ $group: { _id: "$sentiment", n: { $sum: 1 } } }]).toArray());
console.log(await col.aggregate([{ $group: { _id: { s: "$sourceName", t: "$sourceType" }, n: { $sum: 1 } } }]).toArray());
await c.close();
