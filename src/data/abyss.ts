import type { AbyssEnemy, AbyssRoom, AbyssSnapshot } from '../engine/clearTimes';

/**
 * Spiral Abyss rotations from alioth.wiki (docs/CLEAR_TIMES_PHASE.md §4). Its JSON is public and
 * sent with `Access-Control-Allow-Origin: *`, so the browser reads it directly; nothing is stored in
 * the repo. A match keeps a snapshot, so it never changes once Clear Times starts.
 */

const BASE = 'https://json.alioth.wiki/data/gi/en/';

// ---------- alioth.wiki's shapes (only the fields we read) ----------

export interface AliothPhase {
  _id: number;
  /** e.g. '7.2', or a range like '7.1-7.2' for a different rotation. */
  Ver: string;
  /** e.g. '2026/11/16 - 2026/12/16' */
  Time: string;
}

export interface AliothIndex {
  Phases: AliothPhase[];
}

interface AliothMonsterRef {
  ID: number;
  HP: number;
  Num: number;
}

export interface AliothDetail {
  Blessings?: { Name: string; Desc: string }[];
  Floors: {
    Index: number;
    Disorder?: string;
    Chambers: { Index: number; Half: number; Level: number; Waves: { Monsters: AliothMonsterRef[] }[] }[];
  }[];
  Monsters: Record<string, { Name: string; Icon: string }>;
}

// ---------- parsing (pure, tested) ----------

/** alioth text carries a little markup (<b>, <color>, <br>). */
export function stripMarkup(s: string): string {
  return s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Splits a floor's disorder into one line per chamber. alioth marks halves with `P1` / `P2`;
 * lines without a marker apply to every chamber.
 */
export function splitDisorder(raw: string | undefined, chambers: number): string[] {
  const out = Array.from({ length: chambers }, () => [] as string[]);
  for (const line of stripMarkup(raw ?? '').split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = /^P(\d+)\s+(.*)$/.exec(line);
    if (m) out[Number(m[1]) - 1]?.push(m[2]!.trim());
    else out.forEach((o) => o.push(line));
  }
  return out.map((o) => o.join(' '));
}

/** 'latest' = the newest phase that has opened by `now` (alioth lists upcoming ones too). */
export function pickPhase(index: AliothIndex, phase: string, now: Date = new Date()): AliothPhase | null {
  const want = phase.trim().toLowerCase();
  if (want !== 'latest') return index.Phases.find((p) => p.Ver.toLowerCase() === want) ?? null;
  const opened = index.Phases.filter((p) => {
    const start = parseStart(p.Time);
    return start === null || start <= now.getTime();
  });
  return opened.sort((a, b) => b._id - a._id)[0] ?? null;
}

function parseStart(time: string): number | null {
  const m = /^(\d{4})\/(\d{2})\/(\d{2})/.exec(time.trim());
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/**
 * The snapshot for one floor. Room r of chamber c is alioth's chamber r, half c: Chamber 1 (the
 * first player) runs every first half.
 */
export function toSnapshot(
  phase: AliothPhase,
  detail: AliothDetail,
  floor: number,
  chambers: number,
  roomsPerChamber: number,
): AbyssSnapshot | null {
  const f = detail.Floors.find((x) => x.Index === floor);
  if (!f) return null;
  const rooms: AbyssRoom[][] = Array.from({ length: chambers }, (_, c) =>
    Array.from({ length: roomsPerChamber }, (_, r): AbyssRoom => {
      const ch = f.Chambers.find((x) => x.Index === r + 1 && x.Half === c + 1);
      if (!ch) return { level: 0, enemies: [] };
      // The same enemy can appear in several waves: count it once, with the total number.
      const byId = new Map<number, AbyssEnemy>();
      for (const w of ch.Waves) {
        for (const m of w.Monsters) {
          const info = detail.Monsters[String(m.ID)];
          const prev = byId.get(m.ID);
          if (prev) prev.count += m.Num;
          else byId.set(m.ID, { name: stripMarkup(info?.Name ?? `#${m.ID}`), icon: info?.Icon ?? '', count: m.Num, hp: m.HP });
        }
      }
      return { level: ch.Level, enemies: [...byId.values()] };
    }),
  );
  const b = detail.Blessings?.[0];
  return {
    source: 'alioth.wiki',
    phaseId: phase._id,
    version: phase.Ver,
    dates: phase.Time,
    floor,
    disorder: splitDisorder(f.Disorder, chambers),
    blessing: b ? { name: stripMarkup(b.Name), description: stripMarkup(b.Desc) } : null,
    rooms,
  };
}

// ---------- fetching ----------

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`alioth.wiki answered ${res.status} for ${path}`);
  return (await res.json()) as T;
}

let indexCache: Promise<AliothIndex> | null = null;

/** Every rotation alioth knows, newest first. Cached for the page's lifetime. */
export function loadAbyssIndex(): Promise<AliothIndex> {
  indexCache ??= getJson<AliothIndex>('abyss.json').catch((e: unknown) => {
    indexCache = null; // let a retry fetch again
    throw e;
  });
  return indexCache;
}

export async function loadAbyss(phase: string, floor: number, chambers: number, roomsPerChamber: number): Promise<AbyssSnapshot> {
  const index = await loadAbyssIndex();
  const p = pickPhase(index, phase);
  if (!p) throw new Error(`alioth.wiki has no abyss rotation called "${phase}"`);
  const detail = await getJson<AliothDetail>(`abyss/${p._id}.json`);
  const snap = toSnapshot(p, detail, floor, chambers, roomsPerChamber);
  if (!snap) throw new Error(`The ${p.Ver} abyss has no floor ${floor}`);
  return snap;
}
