import json, urllib.request, urllib.parse
seen = {}
for q in ["facebook search posts", "facebook posts search", "facebook search scraper", "facebook keyword"]:
    url = "https://api.apify.com/v2/store?search=" + urllib.parse.quote(q) + "&limit=30"
    d = json.load(urllib.request.urlopen(url))["data"]["items"]
    for it in d:
        key = it["username"] + "/" + it["name"]
        if key in seen: continue
        p = it.get("currentPricingInfo") or {}
        price = str(p.get("pricingModel"))
        if p.get("pricingModel") == "PAY_PER_EVENT":
            ev = (p.get("pricingPerEvent") or {}).get("actorChargeEvents") or {}
            parts = []
            for k,v in ev.items():
                pr = v.get("eventPriceUsd")
                if pr is None:
                    pr = (v.get("eventTieredPricingUsd") or {}).get("FREE",{}).get("tieredEventPriceUsd")
                parts.append(k + "=$" + str(pr))
            price += " " + ", ".join(parts)
        elif p.get("pricingModel") == "PRICE_PER_DATASET_ITEM":
            price += " $" + str(p.get("pricePerUnitUsd"))
        elif p.get("pricingModel") == "FLAT_PRICE_PER_MONTH":
            price += " $" + str(p.get("pricePerUnitUsd")) + "/mo"
        seen[key] = (it.get("title"), price, (it.get("stats") or {}).get("totalUsers"), (it.get("description") or "")[:160].replace("\n"," "))
for k,v in seen.items():
    print(k, "|", v[0], "|", v[1], "| users", v[2], "|", v[3])
