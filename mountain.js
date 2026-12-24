// Which mountain to load. A page of the site names it on its html element (tools/site.py), on a local server add ?m=breckenridge
const m = document.documentElement.dataset.hill ?? new URLSearchParams(location.search).get('m') ?? 'hunter';
export const { M } = await import(`./mountains/${/^[a-z]+$/.test(m) ? m : 'hunter'}/mountain.js`);
