// Which mountain to load. The copies made for the site (tools/site.py) name one here, on a local server add ?m=breckenridge
const m = new URLSearchParams(location.search).get('m') ?? 'hunter';
export const { M } = await import(`./mountains/${/^[a-z]+$/.test(m) ? m : 'hunter'}/mountain.js`);
