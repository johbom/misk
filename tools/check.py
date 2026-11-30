#!/usr/bin/env python3
"""Snabb kontroll av att appen hänger ihop. Kör: python3 tools/check.py

Fångar sådant som annars bara visar sig hos användarna:
  - syntaxfel i någon JavaScript-fil (kräver node; hoppas över om det saknas)
  - filer som index.html laddar men som inte finns i service workerns offlinelista (appen blir ofullständig offline)
  - filer i offlinelistan som inte finns (hela installationen av offlineversionen misslyckas då)
  - att versionen i sw.js och ?v= i index.html är densamma (annars hämtas gamla filer)
  - dubbla id:n i index.html, och symboler (data-icon) som inte finns
  - dubbla nycklar i den engelska översättningen (den senare skriver tyst över den första)
  - ogiltig JSON i manifesten
Slutar med felkod 1 om något är fel, så att det går att använda i CI.
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors, warnings = [], []


def err(msg):
    errors.append(msg)


def read(p):
    return (ROOT / p).read_text(encoding='utf-8')


html = read('index.html')
sw = read('sw.js')

# 1. JavaScript-syntax
node = shutil.which('node')
if node:
    files = sorted(list((ROOT / 'js').rglob('*.js')) + list((ROOT / 'js').rglob('*.mjs')) + [ROOT / 'sw.js', ROOT / 'app.js'])
    files = [f for f in files if 'vendor' not in f.parts and f.exists()]
    for f in files:
        # .mjs körs som modul; övriga som vanliga skript
        r = subprocess.run([node, '--check', str(f)], capture_output=True, text=True)
        if r.returncode:
            err(f'Syntaxfel i {f.relative_to(ROOT)}: {r.stderr.strip().splitlines()[0] if r.stderr.strip() else "okänt"}')
else:
    warnings.append('node saknas: JavaScript-syntaxen kontrolleras inte')

# 2. Offlinelistan
assets = re.findall(r"^\s+'([^']+)',", sw[sw.index('const ASSETS'):sw.index('];', sw.index('const ASSETS'))], re.M)
loaded = set(re.findall(r'<script src="([^"?]+)', html)) | set(re.findall(r'<link[^>]+href="([^"?]+\.css)', html))
for f in sorted(loaded - set(assets)):
    err(f'{f} laddas av index.html men saknas i offlinelistan (ASSETS i sw.js)')
for a in assets:
    if a != './' and not (ROOT / a).exists():
        err(f'{a} står i offlinelistan (sw.js) men filen finns inte – offlineinstallationen skulle misslyckas')

# 3. Versionen
m = re.search(r'hover-pads-v(\d+)', sw)
sw_v = m.group(1) if m else None
html_v = set(re.findall(r'\?v=(\d+)', html))
if not sw_v:
    err('Hittar ingen VERSION i sw.js')
elif html_v != {sw_v}:
    err(f'Versionen skiljer: sw.js har {sw_v}, index.html har {sorted(html_v)} (kör python3 tools/bump_version.py)')

# 4. Id:n och symboler
ids = re.findall(r'\sid="([^"]+)"', html)
for i in sorted({i for i in ids if ids.count(i) > 1}):
    err(f'Dubbelt id i index.html: {i}')
controls = read('js/controls.js')
icon_keys = set(re.findall(r"^\s{2}([a-zA-Z0-9]+):", controls[controls.index('const SETTINGS_ICONS'):], re.M))
page_block = controls[controls.index('const ICONS_FROM_PAGE'):]
page_block = page_block[:page_block.index('};')]
from_page = set(re.findall(r"([a-z]+): '#", page_block))
for name in sorted(set(re.findall(r'data-icon="([^"]+)"', html))):
    if name not in icon_keys and name not in from_page and name not in ('formation', 'playmode'):
        err(f'Symbolen "{name}" (data-icon) finns inte i js/controls.js')

# 5. Översättningen
i18n = read('js/i18n.js')
en_block = i18n[i18n.index('const EN = {'):i18n.index('const EN_HTML')]
keys = re.findall(r"^  ('(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\"):", en_block, re.M)
dups = sorted({k for k in keys if keys.count(k) > 1})
for k in dups[:10]:
    err(f'Dubbel nyckel i den engelska översättningen: {k[:70]}')

# 6. Manifest
for mf in ('manifest.webmanifest', 'manifest-en.webmanifest'):
    try:
        json.loads(read(mf))
    except Exception as e:  # noqa: BLE001
        err(f'{mf} är ingen giltig JSON: {e}')

for w in warnings:
    print('Varning:', w)
if errors:
    print(f'{len(errors)} fel:')
    for e in errors:
        print(' -', e)
    sys.exit(1)
print('Allt ser bra ut.')
