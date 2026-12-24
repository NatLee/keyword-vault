"""Audit authored spacing/weight/effect rules (not SVG/chart coordinates), the 13px type floor and token contrast."""
from pathlib import Path
import re
ROOT=Path(__file__).resolve().parents[1]
SOURCES=list((ROOT/'src/web/src').rglob('*'))+[ROOT/'docs/images/src/cover.html']
issues=[]
scanned=0
for p in SOURCES:
 if not p.is_file() or '.test.' in p.name or p.suffix not in {'.css','.tsx','.html'}: continue
 scanned+=1
 s=p.read_text()
 def record(m,reason): issues.append(f"{p.relative_to(ROOT)}:{s[:m.start()].count(chr(10))+1}: {reason}: {m[0]}")
 for m in re.finditer(r'(?:padding|margin)(?:-[a-z-]+)?\s*:\s*([^;{}]+);|(?:row-|column-)?gap\s*:\s*([^;{}]+);',s):
  v=m[1] or m[2]
  if re.search(r'[%]|[0-9](?:vw|vh|rem|em)',v): record(m,'non-fixed spacing')
  for n in re.findall(r'(-?[\d.]+)px',v):
   if float(n)%4: record(m,'non-4px spacing')
 for m in re.finditer(r'font-weight:\s*([0-9]+)',s):
  if m[1] not in {'400','600'}: record(m,'weight')
 for m in re.finditer(r'(?<![\w])(?:p[trblxyse]?|m[trblxyse]?|gap(?:-[xy])?|space-[xy])-[0-9]+\.[0-9]+|font-(?:medium|bold|extrabold|black)|backdrop-blur|filter:\s*blur|box-shadow:(?!\s*none\b)[^;{}]+;',s): record(m,'utility/effect')
# Interface text is never smaller than 13px (the cover is an illustration and keeps its own sizes).
for p in (ROOT/'src/web/src').rglob('*.css'):
 s=p.read_text()
 for m in re.finditer(r'(?:font-size|--text-[a-z]+):\s*([\d.]+)px|\bfont:\s*([\d.]+)px|text-\[([\d.]+)px\]',s):
  if float(m[1] or m[2] or m[3])<13: issues.append(f"{p.relative_to(ROOT)}:{s[:m.start()].count(chr(10))+1}: text below 13px: {m[0]}")

# WCAG AA for the tokens that carry text (4.5:1) and field borders (3:1), in both themes.
css=(ROOT/'src/web/src/index.css').read_text()
def tokens(selector): return dict(re.findall(r'(--[\w-]+):\s*(#[0-9a-f]{6})',re.search(re.escape(selector)+r' \{(.*?)\n\}',css,re.S)[1]))
def luminance(colour):
 channels=[int(colour[i:i+2],16)/255 for i in (1,3,5)]
 r,g,b=[c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in channels]
 return .2126*r+.7152*g+.0722*b
def contrast(a,b):
 light,dark=sorted((luminance(a),luminance(b)),reverse=True);return (light+.05)/(dark+.05)
light=tokens(':root');ramp=tokens('@theme')
PAIRS=[(text,ground,4.5) for text in ('--ink','--ink-soft','--muted','--accent') for ground in ('--paper','--sheet','--surface')]
PAIRS+=[('--ok','--sheet',4.5),('--ok','--surface',4.5),('--danger','--sheet',4.5),('--danger','--danger-soft',4.5),('--accent-strong','--accent-soft',4.5),
        ('--on-accent','--accent',4.5),('--sheet','--danger',4.5),('--drawer-ink','--drawer',4.5),('--drawer-note','--drawer-label',4.5),
        ('--field-rule','--paper',3),('--field-rule','--sheet',3),('--field-rule','--surface',3)]
checked=0
for theme,values,near in (('light',light,'--color-amber-600'),('dark',{**light,**tokens('html.dark')},'--color-amber-400')):
 colours={**ramp,**values}
 for text,ground,floor in PAIRS+[(near,'--surface',4.5),(near,'--sheet',4.5)]:
  checked+=1;ratio=contrast(colours[text],colours[ground])
  if ratio<floor: issues.append(f'src/web/src/index.css: {theme}: {text} on {ground} is {ratio:.2f}:1, needs {floor}:1')
print('\n'.join(issues) if issues else f'PASS: spacing / weight / glass / glow source scan ({scanned} files), 13px type floor, {checked} contrast pairs')
raise SystemExit(bool(issues))
