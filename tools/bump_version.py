"""Stamps a fresh version on every script, stylesheet and sprite link so browsers (and GitHub Pages
caches) load the latest files after each push. Run from the repo root before committing:
    python3 tools/bump_version.py
It also writes version.json, which the title screen reads to show the "new version" banner.
"""
import re, time

v = time.strftime("%y%m%d%H%M")

def stamp(path, pattern):
    s = open(path, encoding="utf8").read()
    s = re.sub(pattern, lambda m: m.group(1) + "?v=" + v, s)
    open(path, "w", encoding="utf8").write(s)

link = r'((?:css/style\.css|js/[a-z]+\.js|assets/[A-Za-z0-9_/]+\.png|qr\.png))(?:\?v=\d+)?'
stamp("index.html", link)
stamp("share.html", link)
s = open("js/assetlist.js", encoding="utf8").read()
s = re.sub(r"NQ\.VERSION = '[^']*';", "NQ.VERSION = '" + v + "';", s)
open("js/assetlist.js", "w", encoding="utf8").write(s)
open("version.json", "w", encoding="utf8").write('{"v": "' + v + '"}\n')   # the title screen compares this with the version a page loaded, to show the update banner
print("version", v)
