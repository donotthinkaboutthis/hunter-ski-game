# Makes the copy that lives inside another website: python3 tools/site.py <site folder> [/explore/hunter/]
# Only the files the game needs are copied, and the page works with or without the closing slash in the address.
import os, shutil, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
site, path = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else '/explore/hunter/')
out = os.path.join(site, path.strip('/'))
for d in ('src', 'data', 'assets', 'vendor'): shutil.rmtree(f'{out}/{d}', ignore_errors=True); shutil.copytree(f'{root}/{d}', f'{out}/{d}')
shutil.copy(f'{root}/THIRD_PARTY.md', out)
page = open(f'{root}/index.html', encoding='utf-8').read()
page = page.replace('<meta charset="utf-8">', f'''<meta charset="utf-8">
<base href="{path}">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="canonical" href="https://pow.mx-k.com{path}">
<meta name="description" content="Ski or snowboard the real Hunter Mountain, New York, in your browser. Five runs, built from survey data.">''', 1)
page = page.replace('<p id="credit">', '<p id="credit"><a href="/">Powdayz home</a>. ', 1)
page = page.replace('<meta name="claude:search"', '<meta name="x-search"', 1)
page = '\n'.join(l for l in page.split('\n') if 'x-search' not in l)
open(f'{out}/index.html', 'w', encoding='utf-8').write(page)
