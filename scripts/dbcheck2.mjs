import { MongoClient } from "mongodb";
import fs from "fs";
import dns from "dns";
const pw = fs.readFileSync("/workspace/bahriapulse/.env.local","utf8").match(/BP_DB_PASSWORD=(\w+)/)[1];
try { console.log("srv via default:", await dns.promises.resolveSrv("_mongodb._tcp.winhdowconfigurator.bautdfq.mongodb.net")); } catch(e){ console.log("default srv err", e.code); }
dns.setServers(["8.8.8.8","1.1.1.1"]);
try { console.log("srv via 8.8.8.8:", (await dns.promises.resolveSrv("_mongodb._tcp.winhdowconfigurator.bautdfq.mongodb.net")).map(x=>x.name)); } catch(e){ console.log("8.8.8.8 srv err", e.code); }
const uri = `mongodb://bahriapulse_app:${pw}@ac-heusdee-shard-00-00.bautdfq.mongodb.net:27017,ac-heusdee-shard-00-01.bautdfq.mongodb.net:27017,ac-heusdee-shard-00-02.bautdfq.mongodb.net:27017/bahriapulse?ssl=true&authSource=admin&replicaSet=atlas-8ulj4f-shard-0&retryWrites=true&w=majority`;
const c = new MongoClient(uri);
try { await c.connect(); console.log("standard uri connected", await c.db("bahriapulse").command({ping:1})); } catch(e){ console.log("standard err", e.message.replace(/mongodb[^ ]+/g,"<uri>")); }
await c.close();
