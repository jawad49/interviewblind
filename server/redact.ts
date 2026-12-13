/** Generic institution words: redacting them would hide ordinary text and reveal nothing. */
const STOPLIST = new Set([
  'university', 'college', 'institute', 'institution', 'technology', 'school',
  'academy', 'community', 'state', 'national', 'of', 'the', 'and', 'for',
  'universitat', 'universite', 'universita', 'universidad', 'universidade', 'hochschule', 'polytechnic',
  // common words that only identify as part of the full name ("New York University")
  'new', 'north', 'south', 'east', 'west', 'northern', 'southern', 'eastern', 'western', 'central',
  'city', 'royal', 'free', 'open', 'saint', 'st', 'upper', 'lower', 'great', 'international', 'global',
]);
/** Words left out when building a university's initials (Massachusetts Institute of Technology → MIT). */
const ACRONYM_SKIP = new Set(['of', 'the', 'and', 'for', 'at', 'in', 'de', 'la']);

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Drops accents so "Zoë" matches "Zoe" and "Zürich" matches "Zurich". */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');

/** Words of a name or university; hyphens and apostrophes split too, so each part is caught. */
function words(s: string): string[] {
  return fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/**
 * Text with accents folded, plus where each folded character came from, so matches found
 * in the folded text can be cut out of the original.
 */
function foldWithMap(text: string): { folded: string; from: number[] } {
  let folded = '';
  const from: number[] = [];
  let i = 0;
  for (const ch of text) {
    const f = fold(ch);
    for (let k = 0; k < f.length; k++) from.push(i);
    folded += f;
    i += ch.length;
  }
  from.push(text.length);
  return { folded, from };
}

interface Term {
  text: string;
  /** Short words and initials match only as written ("Li", "MIT"), so "li" or "mit" in prose stays. */
  exactCase: boolean;
}

function terms(id: { fullName: string; university: string }): Term[] {
  const out = new Map<string, Term>();
  const add = (text: string, exactCase: boolean) => {
    const key = exactCase ? text : text.toLowerCase();
    const prev = out.get(key);
    if (!prev || (prev.exactCase && !exactCase)) out.set(key, { text, exactCase });
  };

  // The whole university as written (it can contain stoplist words: "Institute of Technology"),
  // then each word of the name and university.
  const wholeUni = fold(id.university).trim();
  if (wholeUni.length >= 3) add(wholeUni, false);
  for (const w of [...words(id.fullName), ...words(id.university)]) {
    if (STOPLIST.has(w.toLowerCase())) continue;
    if (w.length >= 3) add(w, false);
    else if (w.length === 2) add(w, true);
  }
  // Hyphenated or apostrophe names also as written together ("Smith-Jones", "O'Brien").
  for (const w of fold(id.fullName).split(/[^\p{L}\p{N}'’-]+/u)) {
    if (/['’-]/.test(w) && w.length >= 3) add(w, false);
  }

  // University initials, with and without the small words: MIT, NYU, UCL.
  const uni = words(id.university);
  for (const list of [uni.filter((w) => !ACRONYM_SKIP.has(w.toLowerCase())), uni]) {
    const initials = list.map((w) => w[0]!.toUpperCase()).join('');
    if (initials.length >= 3) add(initials, true);
  }
  return [...out.values()];
}

/** Replaces the candidate's name and university (words, parts and initials) with [REDACTED]. */
export function redact(text: string, id: { fullName: string; university: string }): string {
  const { folded, from } = foldWithMap(text);
  // Longest first, so "Eastvale Institute of Technology" wins over "Eastvale".
  const list = terms(id).sort((a, b) => b.text.length - a.text.length);

  const taken: [number, number][] = [];
  const overlaps = (s: number, e: number) => taken.some(([ts, te]) => s < te && e > ts);
  for (const t of list) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(t.text)}(?![\\p{L}\\p{N}])`, t.exactCase ? 'gu' : 'giu');
    for (const m of folded.matchAll(re)) {
      const s = from[m.index]!;
      const e = from[m.index + m[0].length]!;
      if (!overlaps(s, e)) taken.push([s, e]);
    }
  }

  taken.sort((a, b) => a[0] - b[0]);
  let out = '';
  let pos = 0;
  for (const [s, e] of taken) {
    out += text.slice(pos, s) + '[REDACTED]';
    pos = e;
  }
  return out + text.slice(pos);
}
