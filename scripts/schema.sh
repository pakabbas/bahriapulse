#!/bin/bash
ACT="$1"
curl -s -H "Authorization: Bearer $APIFY_API_TOKEN" "https://api.apify.com/v2/acts/$ACT/builds/default" | python3 -c '
import json,sys
d=json.load(sys.stdin).get("data",{})
s=d.get("inputSchema")
if not s: print("no schema", d); sys.exit()
s=json.loads(s) if isinstance(s,str) else s
for k,v in s["properties"].items(): print(k, "|", v.get("type"), "|", v.get("default"), "|", v.get("prefill"), "|", (v.get("description") or "")[:300].replace("\n"," "))
'
