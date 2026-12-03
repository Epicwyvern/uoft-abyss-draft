// Builds data/quotes.json: the in-game voice lines shown in the pick / ban cut-ins.
//
//   node scripts/fetch-quotes.mjs
//
// Picks use a character's "Joining Party" lines (what they say when added to a party), bans use
// their "Fallen" lines. Source: Yatta's mirror of the game text (gi.yatta.moe, the same mirror the
// element icons come from). Each line keeps its audio id, so the app can play the voice-over from
// gi.yatta.moe/assets/Audio/<LANG>/<avatarId>/<audio>.ogg (see voiceLineUrl in src/assets.ts).
// Run it again after a patch adds characters. Characters marked "edited": true are kept unless
// you pass --overwrite.
import { readFile, writeFile } from 'node:fs/promises';

const API = 'https://gi.yatta.moe/api/v2/en/avatarFetter/';
const ROOT = new URL('../', import.meta.url);
const OUT = new URL('data/quotes.json', ROOT);
const overwrite = process.argv.includes('--overwrite');

/** Line groups by title prefix, best first. Fallbacks fill in when a character has too few. */
const PICK_TITLES = ['Joining Party', 'Elemental Burst'];
const BAN_TITLES = ['Fallen', 'Low HP'];
const MIN_LINES = 2;

const { characters } = JSON.parse(await readFile(new URL('data/characters.json', ROOT), 'utf8'));
const old = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => null);

/** Strip markup and keep lines that say something (not "Hah!" grunts). */
function clean(text) {
  const t = text
    .replace(/<[^>]+>/g, '')
    .replace(/\{[^}]*\}/g, '')
    .replace(/\\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = t.split(' ').filter((w) => /[a-z]{2,}/i.test(w));
  return words.length >= 2 ? t : null;
}

/** Lines as { text, audio }: audio is the voice-over id (the first, if the game lists several). */
function pickLines(quotes, prefixes) {
  const out = [];
  for (const prefix of prefixes) {
    for (const q of quotes) {
      if (!q.title?.startsWith(prefix)) continue;
      const text = clean(q.text ?? '');
      if (!text || out.some((l) => l.text === text)) continue;
      const audio = String(q.audio ?? '').split(',')[0].trim();
      out.push(audio ? { text, audio } : { text });
    }
    if (out.length >= MIN_LINES) break;
  }
  return out;
}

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

const quotes = {};
const missing = [];
for (const c of characters) {
  const kept = !overwrite && old?.quotes?.[c.id];
  if (kept && kept.edited) {
    quotes[c.id] = kept;
    continue;
  }
  // Traveler: the first twin's lines (both twins share the same audio ids).
  const json = await fetchJson(API + (c.voiceIds?.[0] ?? c.enkaId));
  const list = Object.values(json?.data?.quotes ?? {});
  const pick = pickLines(list, PICK_TITLES);
  const ban = pickLines(list, BAN_TITLES);
  if (!pick.length && !ban.length) missing.push(c.name);
  quotes[c.id] = { pick, ban };
  process.stdout.write('.');
}

const doc = {
  _source: `Yatta (gi.yatta.moe/api/v2/en/avatarFetter/<enkaId>), fetched ${new Date().toISOString().slice(0, 10)} by scripts/fetch-quotes.mjs`,
  _notes: [
    "pick = the character's 'Joining Party' lines (else 'Elemental Burst'); ban = 'Fallen' (else 'Low HP'). One is chosen per step.",
    'Each line is { text, audio }: audio is the in-game voice-over id. A line without audio (or a plain string) is shown silently.',
    'Edit freely. Add "edited": true to a character to keep your lines when the script runs again.',
    'Characters with no lines use the fallback lines; {name} is replaced by the character name.',
  ],
  fallback: old?.fallback ?? {
    pick: ['{name} answers the call.', '{name} joins the fray.', 'The Abyss will remember {name}.'],
    ban: ['{name} is sealed away.', '{name} will sit this one out.', 'The Abyss swallows {name}.'],
  },
  quotes,
};
await writeFile(OUT, JSON.stringify(doc, null, 1) + '\n');
console.log(`\nWrote ${Object.keys(quotes).length} characters to data/quotes.json`);
if (missing.length) console.log(`No lines found (fallback used): ${missing.join(', ')}`);
