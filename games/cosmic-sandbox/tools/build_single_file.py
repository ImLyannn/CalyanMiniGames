#!/usr/bin/env python3
"""Build dist/cosmic-sandbox.html: one self-contained file (CSS and all scripts inlined) that works offline.

Usage: python tools/build_single_file.py
The script order is taken from the <script src> tags of index.html, so adding a feature file to index.html is enough.
"""
import os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
read = lambda rel: open(os.path.join(ROOT, rel), encoding='utf8').read()

html = read('index.html')
css = read('css/styles.css')
scripts = re.findall(r'<script src="([^"]+)"></script>\n?', html)
js = '\n'.join(read(p) for p in scripts).replace('</script>', '<\\/script>')

html = html.replace('<link rel="stylesheet" href="css/styles.css" />', f'<style>\n{css}</style>')
html = re.sub(r'[ \t]*<script src="[^"]+"></script>\n', '', html)
html = html.replace('  </body>', f'    <script>\n{js}\n    </script>\n  </body>')

out = os.path.join(ROOT, 'dist', 'cosmic-sandbox.html')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf8').write(html)
print(f'wrote {out} ({os.path.getsize(out) // 1024} KB, {len(scripts)} scripts inlined)')
