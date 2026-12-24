"""Gives the trails, bowls and lifts of a mountain that is already built the names that ground.py would give them now, in its data and in mountain.js.
usage: python3 tools/hill/names.py <key> ..."""
import json, os, re, sys
import ground

for key in sys.argv[1:]:
    G = ground.use(key); f = G.OUT + '/mountain.json'; J = json.load(open(f)); T = J['trails']; js = os.path.join(G.OUT, '..', 'mountain.js'); s = open(js).read() if os.path.exists(js) else ''; was = [t['n'] for t in T]; name = lambda n: G.plain(G.Q.get('rename', {}).get(n, n)) or ''

    def ref(m):
        """a trail named in a run or a park: the same piece under its new name"""
        q = m[1]; n, k = (m[2].replace("\\'", "'").replace('\\u2019', '\u2019') + '#1').split('#')[:2]; at = [i for i, w in enumerate(was) if w == n]
        if not at: return m[0]
        i = at[int(k) - 1]; new = T[i]['n']; k = 1 + sum(T[j]['n'] == new for j in range(i)); new += f'#{k}' if k > 1 else ''; return f'"{new}"' if "'" in new else f"'{new}'"

    for t in T: t['n'] = name(t['n']) or G.called(t['p'][0]) or ''
    for part in ('bowls', 'lifts'):
        for b in J.get(part) or []:
            if isinstance(b, dict) and b.get('n'): b['n'] = name(b['n'])
    R = re.compile(r'''(['"])((?:(?!\1).)+)\1'''); out = re.sub(r'path: \[[^\n]*?\], home|park\((?:\'[^\']*\'|"[^"]*"),', lambda m: R.sub(ref, m[0]), s)
    json.dump(J, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
    if s and out != s: open(js, 'w').write(out)
    print(key, sum(a != t['n'] for a, t in zip(was, T)), 'names changed', *sorted({f'{a} > {t["n"] or "none"}' for a, t in zip(was, T) if a != t['n']}), sep='\n  ')
