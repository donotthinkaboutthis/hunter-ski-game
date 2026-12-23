# Makes the copy that lives inside another website: python3 tools/site.py <site folder> <mountain>
# hunter goes to explore/hunter, breckenridge to explore/breckenridge. Only the files that mountain needs are copied, and the page works with or
# without the closing slash in the address.
import os, re, shutil, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
site, key = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'hunter')
path = f'/explore/{key}/'; out = os.path.join(site, path.strip('/'))
M = open(f'{root}/mountains/{key}/mountain.js', encoding='utf-8').read()
say = {k: re.search(rf"\b{k}: '([^']*)'", M).group(1) for k in ('name', 'lead', 'about', 'credit')}
for d in ('src', 'data', 'assets', 'vendor', 'mountains'): shutil.rmtree(f'{out}/{d}', ignore_errors=True)
for d in ('src', 'assets', 'vendor', f'mountains/{key}'): shutil.copytree(f'{root}/{d}', f'{out}/{d}')
shutil.copy(f'{root}/THIRD_PARTY.md', out)
open(f'{out}/mountain.js', 'w').write(f"export {{ M }} from './mountains/{key}/mountain.js';\n")
page = open(f'{root}/index.html', encoding='utf-8').read()
page = page.replace('<meta charset="utf-8">', f'''<meta charset="utf-8">
<base href="{path}">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="canonical" href="https://pow.mx-k.com{path}">
<meta name="description" content="{say['about']}">''', 1)
page = page.replace('<p id="credit">', '<p id="credit"><a href="/">Powdayz home</a>. ', 1)
for pat, new in ((r'<title>[^<]*', f"<title>{say['name']} Ski and Snowboard"), (r'<h1>[^<]*', f"<h1>{say['name']}"), (r'<p id="lead">[^<]*', f"<p id=\"lead\">{say['lead']}"), (r'<span id="owner">[^<]*', f"<span id=\"owner\">{say['credit']}")):
    page, n = re.subn(pat, lambda _: new, page, count=1); assert n == 1, pat
page = '\n'.join(l for l in page.split('\n') if 'claude:search' not in l)
open(f'{out}/index.html', 'w', encoding='utf-8').write(page)
print(key, round(sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(out) for f in fs) / 1e6, 1), 'MB in', out)
