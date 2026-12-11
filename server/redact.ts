const STOPLIST = new Set([
  'university', 'college', 'institute', 'institution', 'technology', 'school',
  'academy', 'community', 'state', 'national', 'of', 'the', 'and', 'for',
]);

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function words(s: string): string[] {
  return s.split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean);
}

/** Replaces the candidate's name and university words with [REDACTED]. */
export function redact(text: string, id: { fullName: string; university: string }): string {
  const tokens = new Set<string>();
  for (const w of [...words(id.fullName), ...words(id.university)]) {
    if (w.length >= 3 && !STOPLIST.has(w.toLowerCase())) tokens.add(w);
  }
  const fullUni = id.university.trim();
  if (fullUni.length >= 3) tokens.add(fullUni);

  const sorted = [...tokens].sort((a, b) => b.length - a.length);
  let out = text;
  for (const t of sorted) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(t)}(?![\\p{L}\\p{N}])`, 'giu');
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}
