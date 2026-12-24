"""Makes the copy of the games that lives inside another website: python3 tools/site.py <public folder of the site> [mountain ...]
tools/site.json says which mountains are out, where each page lives and which detail page of the site belongs to it. With names behind the folder only those
mountains and the shared code are written again.
  explore/game/     code, vendor files and the data of every mountain
  explore/<slug>/   one small page for each mountain
  explore/          the page with all of them: the cards between its two comments
  games.js          the same list for the site's own scripts
A page works with or without the closing slash in its address."""
import html, json, os, re, shutil, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); site = sys.argv[1]; only = sys.argv[2:]; HOST = 'https://pow.mx-k.com'
LIST = json.load(open(f'{root}/tools/site.json')); game = os.path.join(site, 'explore', 'game'); esc = lambda s: html.escape(s, quote=True)


def said(key, *names):
    """texts of a mountain's own file, in single or double quotes"""
    s = open(f'{root}/mountains/{key}/mountain.js', encoding='utf-8').read(); o = {}
    for n in names:
        m = re.search(rf"\b{n}: (?:'((?:[^'\\]|\\.)*)'|\"([^\"]*)\")", s); o[n] = re.sub(r'\\u([0-9a-f]{4})', lambda q: chr(int(q[1], 16)), m[1] if m[1] is not None else m[2]).replace("\\'", "'") if m else None
    return o


def copy(a, b): shutil.rmtree(b, ignore_errors=True); shutil.copytree(a, b)


for d in ('src', 'assets', 'vendor'): copy(f'{root}/{d}', f'{game}/{d}')
for f in ('THIRD_PARTY.md', 'mountain.js'): shutil.copy(f'{root}/{f}', game)
keys = {q['key'] for q in LIST} | {'breckenridge'}  # its trees stand on most of the others
for k in sorted(keys):
    if only and k not in only: continue
    copy(f'{root}/mountains/{k}', f'{game}/mountains/{k}')
for k in os.listdir(f'{game}/mountains'):
    if k not in keys: shutil.rmtree(f'{game}/mountains/{k}')

page0 = '\n'.join(l for l in open(f'{root}/index.html', encoding='utf-8').read().split('\n') if 'claude:search' not in l)
for q in LIST:
    t = said(q['key'], 'name', 'lead', 'about', 'credit', 'ground'); path = f"/explore/{q['slug']}/"; out = os.path.join(site, 'explore', q['slug']); page = page0
    more = [q] + q.get('near', []) if q.get('id') else q.get('near', []); links = '<a href="/explore/">All mountains</a>' + ''.join(f'<a href="/resort?id={n["id"]}">{esc(n["name"]) + " details" if n is not q else "Snow and trip details"}</a>' for n in more)
    page = page.replace('<html lang="en">', f'<html lang="en" data-hill="{q["key"]}">', 1).replace('<meta charset="utf-8">', f'''<meta charset="utf-8">
<base href="/explore/game/">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="canonical" href="{HOST}{path}">
<meta name="description" content="{esc(t['about'])}">
<meta property="og:title" content="{esc(t['name'])} Ski and Snowboard">
<meta property="og:description" content="{esc(t['about'])}">
<meta property="og:image" content="{HOST}/img/play-{q['slug']}.webp">''', 1)
    page = page.replace('<nav id="site" hidden></nav>', f'<nav id="site" aria-label="Powdayz">{links}</nav>', 1).replace('<p id="credit">', f'<p id="credit"><span id="links">{links}</span><a href="/">Powdayz home</a>. ', 1)
    for pat, new in ((r'<title>[^<]*', f"<title>{esc(t['name'])} Ski and Snowboard"), (r'<h1>[^<]*', f"<h1>{esc(t['name'])}"), (r'<p id="lead">[^<]*', f"<p id=\"lead\">{esc(t['lead'])}"), (r'<span id="owner">[^<]*', f"<span id=\"owner\">{esc(t['credit'])}"), (r'<span id="ground">[^<]*', f"<span id=\"ground\">{esc(t['ground'] or 'Terrain: USGS 3DEP.')}")):
        page, n = re.subn(pat, lambda _: new, page, count=1); assert n == 1, pat
    assert page.count('id="site" aria') == 1 and page.count('id="links"') == 1
    shutil.rmtree(out, ignore_errors=True); os.makedirs(out); open(f'{out}/index.html', 'w', encoding='utf-8').write(page); q['name'], q['about'] = t['name'], t['about']

# the cards of the page with all mountains, by name
def card(q, i):
    more = [q] + q.get('near', []) if q.get('id') else q.get('near', []); facts = f"{q['runs']} runs, up to {q['drop']:,} ft down" if q.get('runs') else ''
    return f'''      <li class="game-card">
        <a class="game-shot" href="/explore/{q['slug']}/" tabindex="-1" aria-hidden="true"><img src="/img/play-{q['slug']}-s.webp" alt="" width="800" height="450"{'' if i < 6 else ' loading="lazy"'}></a>
        <div class="game-text"><h2><a href="/explore/{q['slug']}/">{esc(q['name'])}</a></h2><p>{esc(q['place'])}</p><p class="note">{facts}</p>
          <p class="game-links"><a class="btn-dark" href="/explore/{q['slug']}/" aria-label="Play {esc(q['name'])}">Play</a>{''.join(f'<a href="/resort?id={n["id"]}">{esc(n["name"]) + " details" if n is not q else "Mountain details"}</a>' for n in more)}</p></div>
      </li>'''


LIST.sort(key=lambda q: q['name']); f = os.path.join(site, 'explore', 'index.html')
if os.path.exists(f):
    s = open(f, encoding='utf-8').read(); s, n = re.subn(r'(<!-- cards[^>]*-->).*?( *<!-- end of cards -->)', lambda m: m[1] + '\n' + '\n'.join(card(q, i) for i, q in enumerate(LIST)) + '\n' + m[2], s, flags=re.S); assert n == 1; open(f, 'w', encoding='utf-8').write(s)
by = {n['id']: dict(url=f"/explore/{q['slug']}/", shot=f"/img/play-{q['slug']}.webp", name=q['name'], alt=q.get('alt', f"Skiing in the {q['name']} game")) for q in LIST for n in ([q] if q.get('id') else []) + q.get('near', [])}
open(os.path.join(site, 'games.js'), 'w', encoding='utf-8').write('// Mountains that can be skied in the browser, by the id of their detail page. Written by tools/site.py of the hunter-ski-game repo, so change it there.\nexport const GAMES = {\n' + ''.join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},\n" for k, v in sorted(by.items())) + '};\n')
size = lambda p: sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(p) for f in fs) / 1e6; print(len(LIST), 'mountains,', round(size(game), 1), 'MB in', game)
