// Fills `nameCard` in data/characters.json: each character's namecard, shown behind their pick card.
//
//   node scripts/fetch-namecards.mjs
//
// Source: Yatta's avatar data (gi.yatta.moe/api/v2/en/avatar/<enkaId>), whose nameCard.icon is
// "UI_NameCardIcon_<name>". The app hotlinks the wide version from Enka:
// https://enka.network/ui/UI_NameCardPic_<name>_P.png (see assetUrls in src/assets.ts).
// Characters without one (Traveler) keep whatever is set by hand. Every URL is checked.
import { readFile, writeFile } from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const FILE = new URL('data/characters.json', ROOT);
const API = 'https://gi.yatta.moe/api/v2/en/avatar/';
const PIC = (name) => `https://enka.network/ui/UI_NameCardPic_${name}_P.png`;

const text = await readFile(FILE, 'utf8');
const eol = text.includes('\r\n') ? '\r\n' : '\n';
const doc = JSON.parse(text);

async function fetchJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
  }
  return null;
}

const missing = [];
const broken = [];
for (const c of doc.characters) {
  const json = await fetchJson(API + c.enkaId);
  const icon = json?.data?.fetter?.nameCard?.icon ?? findNameCard(json?.data);
  const name = icon?.replace(/^UI_NameCardIcon_/, '');
  if (name) c.nameCard = name;
  if (!c.nameCard) {
    missing.push(c.name);
    continue;
  }
  const res = await fetch(PIC(c.nameCard), { method: 'HEAD' }).catch(() => null);
  if (res?.status !== 200) broken.push(`${c.name} (${c.nameCard})`);
  process.stdout.write('.');
}

/** The nameCard object sits in different places across Yatta versions: find it anywhere. */
function findNameCard(node) {
  if (!node || typeof node !== 'object') return undefined;
  if (node.nameCard?.icon) return node.nameCard.icon;
  for (const v of Object.values(node)) {
    const found = findNameCard(v);
    if (found) return found;
  }
  return undefined;
}

let out = JSON.stringify(doc, null, 1).replace(/\n/g, eol);
if (text.endsWith(eol)) out += eol;
await writeFile(FILE, out);
console.log(`\nUpdated ${doc.characters.length} characters.`);
if (missing.length) console.log(`No namecard (set "nameCard" by hand): ${missing.join(', ')}`);
if (broken.length) console.log(`Namecard image missing on Enka: ${broken.join(', ')}`);
