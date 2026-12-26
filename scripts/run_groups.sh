#!/bin/bash
cd /workspace/bahriapulse/data
i=0
for u in "https://www.facebook.com/groups/902986880671054/" "https://www.facebook.com/groups/BTKHI/" "https://www.facebook.com/groups/bahriatownlocalskarachi"; do
  i=$((i+1))
  curl -s -X POST -H "Authorization: Bearer $APIFY_API_TOKEN" -H 'Content-Type: application/json' \
    "https://api.apify.com/v2/acts/apify~facebook-groups-scraper/runs?maxTotalChargeUsd=0.30" \
    -d "{\"startUrls\":[{\"url\":\"$u\"}],\"resultsLimit\":20,\"viewOption\":\"CHRONOLOGICAL\"}" \
    | python3 -c 'import json,sys; d=json.load(sys.stdin); d=d.get("data",d); print(d.get("id"), d.get("status"), d.get("defaultDatasetId"), d.get("error"))' | tee run_group_$i.txt
done
