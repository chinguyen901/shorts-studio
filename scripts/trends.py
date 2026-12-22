#!/usr/bin/env python3
"""Collect "what is hot right now" signals for story hunting (/findstory and the dashboard's ideas tab).

  python trends.py <out.json> [--geo US]

Public, key-free sources only: Reddit top posts of the week, Wikipedia most-read + "on this day",
Google Trends daily RSS. A source that fails is listed under "errors" and skipped.
"""
import argparse, datetime as dt, html, json, pathlib, re, sys
import xml.etree.ElementTree as ET

try:  # trust the OS certificate store too (networks that inspect HTTPS with their own CA)
    import truststore; truststore.inject_into_ssl()
except ImportError:
    pass
import requests

UA = {"User-Agent": "shorts-studio-trends/1.0"}
SUBS = {"todayilearned": "history", "history": "history", "interestingasfuck": "history", "MilitaryHistory": "history",
        "UnresolvedMysteries": "crime", "TrueCrime": "crime", "OutOfTheLoop": "drama"}


def reddit(items, errors):
    """Reddit closed key-free access, so this needs a free "script" app (reddit.com/prefs/apps):
    env REDDIT_CLIENT_ID + REDDIT_CLIENT_SECRET (set by the user, never written to files). Without them: skipped."""
    import os
    cid, sec = os.environ.get("REDDIT_CLIENT_ID"), os.environ.get("REDDIT_CLIENT_SECRET")
    if not (cid and sec):
        errors.append("reddit: skipped (set REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET to enable; Claude searches Reddit by web search instead)")
        return
    try:
        t = requests.post("https://www.reddit.com/api/v1/access_token", auth=(cid, sec), data={"grant_type": "client_credentials"}, headers=UA, timeout=20)
        t.raise_for_status(); H = dict(UA, Authorization="bearer " + t.json()["access_token"])
    except Exception as e:
        errors.append(f"reddit login: {e}"[:200]); return
    for sub, cat in SUBS.items():
        try:
            r = requests.get(f"https://oauth.reddit.com/r/{sub}/top", params={"t": "week", "limit": 25}, headers=H, timeout=20)
            r.raise_for_status()
            for c in r.json()["data"]["children"]:
                d = c["data"]
                if d.get("over_18") or d.get("stickied"): continue
                items.append({"src": "reddit", "sub": sub, "cat": cat, "title": d["title"][:300], "score": d.get("score", 0),
                              "comments": d.get("num_comments", 0), "url": "https://www.reddit.com" + d["permalink"],
                              "link": d.get("url_overridden_by_dest") or ""})
        except Exception as e:
            errors.append(f"reddit r/{sub}: {e}"[:200])


def wikipedia(items, errors):
    day = dt.date.today() - dt.timedelta(days=1)
    try:
        r = requests.get(f"https://api.wikimedia.org/feed/v1/wikipedia/en/featured/{day:%Y/%m/%d}", headers=UA, timeout=30)
        r.raise_for_status(); d = r.json()
        for a in (d.get("mostread") or {}).get("articles", [])[:40]:
            if a.get("title", "").startswith(("Special:", "Main_Page")): continue
            items.append({"src": "wikipedia-mostread", "cat": "any", "title": a.get("normalizedtitle") or a["title"],
                          "views": a.get("views", 0), "extract": (a.get("extract") or "")[:300],
                          "url": (a.get("content_urls") or {}).get("desktop", {}).get("page", "")})
        for e in (d.get("onthisday") or [])[:25]:
            pages = e.get("pages") or [{}]
            items.append({"src": "wikipedia-onthisday", "cat": "history", "title": e.get("text", "")[:300], "year": e.get("year"),
                          "url": (pages[0].get("content_urls") or {}).get("desktop", {}).get("page", "")})
    except Exception as e:
        errors.append(f"wikipedia: {e}"[:200])


def google_trends(items, errors, geo):
    try:
        r = requests.get("https://trends.google.com/trending/rss", params={"geo": geo}, headers=UA, timeout=20)
        r.raise_for_status()
        ns = {"ht": "https://trends.google.com/trending/rss"}
        for it in ET.fromstring(r.content).iter("item"):
            news = [{"title": html.unescape(n.findtext("ht:news_item_title", "", ns)), "url": n.findtext("ht:news_item_url", "", ns)}
                    for n in it.findall("ht:news_item", ns)][:3]
            items.append({"src": "google-trends", "geo": geo, "cat": "drama", "title": it.findtext("title", ""),
                          "traffic": it.findtext("ht:approx_traffic", "", ns), "news": news})
    except Exception as e:
        errors.append(f"google trends ({geo}): {e}"[:200])


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--geo", default="US")
    a = ap.parse_args()
    items, errors = [], []
    reddit(items, errors); wikipedia(items, errors); google_trends(items, errors, a.geo.upper())
    seen, out = set(), []
    for it in items:
        k = re.sub(r"[^a-z0-9]", "", it["title"].lower())[:80]
        if k and k not in seen: seen.add(k); out.append(it)
    res = {"fetched": dt.datetime.now().isoformat(timespec="seconds"), "geo": a.geo.upper(), "errors": errors, "items": out[:180]}
    p = pathlib.Path(a.out); p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    by = {}
    for it in res["items"]: by[it["src"]] = by.get(it["src"], 0) + 1
    print("trends:", ", ".join(f"{k} {v}" for k, v in by.items()) or "nothing", flush=True)
    for e in errors: print("  skipped:", e, flush=True)
    if not res["items"]: sys.exit("no trend source answered")


if __name__ == "__main__":
    main()
