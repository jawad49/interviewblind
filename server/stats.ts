import type {
  FlagType,
  GroupShift,
  Phase,
  Report,
  ReportCandidate,
  ReportDisagreement,
  ReportFlag,
  ReportInterviewer,
  Severity,
  Stage,
  UniversityTier,
} from '../shared/types.js';

export interface StatsInput {
  stage: Stage;
  criteria: { id: string; name: string; weight: number }[];
  candidates: {
    id: string;
    anonCode: string;
    gender: string;
    universityTier: UniversityTier;
    fullName: string;
    university: string;
  }[];
  interviewers: { id: string; name: string }[];
  evaluations: {
    candidateId: string;
    interviewerId: string;
    phase: Phase;
    scores: { criterionId: string; score: number }[];
  }[];
}

export const DISCLAIMER =
  'This report shows patterns, not proof. With small panels and few candidates, differences can happen by chance. Use it to start a conversation about evidence-based evaluation.';

const EPS = 1e-9;
/** Two averages closer than this share a rank. */
const TIE = 0.005;

// ---------- small pure helpers (exported for tests) ----------

export function mean(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function popStdDev(xs: number[]): number {
  const m = mean(xs);
  if (m === null) return 0;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length);
}

/** Weighted score on the 1-5 scale: sum(score*weight) / sum(weight). */
export function weightedScore(
  scores: { criterionId: string; score: number }[],
  weights: Record<string, number>,
): number | null {
  let num = 0;
  let den = 0;
  for (const s of scores) {
    const w = weights[s.criterionId];
    if (w === undefined) continue;
    num += s.score * w;
    den += w;
  }
  return den === 0 ? null : num / den;
}

/** Competition ranking (1, 1, 3). Items with a null average get rank null. */
export function rankCandidates(
  items: { id: string; avg: number | null }[],
): Map<string, number | null> {
  const ranks = new Map<string, number | null>();
  const ranked = items
    .filter((i): i is { id: string; avg: number } => i.avg !== null)
    .sort((a, b) => b.avg - a.avg);
  let groupLeaderAvg = 0;
  let groupRank = 0;
  ranked.forEach((item, idx) => {
    if (idx === 0 || groupLeaderAvg - item.avg >= TIE) {
      groupRank = idx + 1;
      groupLeaderAvg = item.avg;
    }
    ranks.set(item.id, groupRank);
  });
  for (const i of items) if (i.avg === null) ranks.set(i.id, null);
  return ranks;
}

const fmt = (n: number) => n.toFixed(2);
const fmtSigned = (n: number) => (n >= 0 ? '+' : '') + n.toFixed(2);
const geq = (x: number, t: number) => x >= t - EPS;

function groupShifts(
  rows: { group: string; delta: number }[],
): { groups: GroupShift[]; gap: number | null } {
  const buckets = new Map<string, number[]>();
  for (const r of rows) buckets.set(r.group, [...(buckets.get(r.group) ?? []), r.delta]);
  const groups = [...buckets.entries()]
    .map(([group, ds]) => ({ group, n: ds.length, avgDelta: mean(ds) as number }))
    .sort((a, b) => a.group.localeCompare(b.group));
  if (groups.length < 2) return { groups, gap: null };
  const vals = groups.map((g) => g.avgDelta);
  return { groups, gap: Math.max(...vals) - Math.min(...vals) };
}

// ---------- the report ----------

export function buildReport(input: StatsInput, job: { id: string; title: string; stage: Stage }): Report {
  const { stage, criteria, candidates, interviewers, evaluations } = input;
  const revealed = stage === 'revealed';

  const weights: Record<string, number> = {};
  for (const c of criteria) weights[c.id] = c.weight;
  const criterionName = new Map(criteria.map((c) => [c.id, c.name]));
  const interviewerName = new Map(interviewers.map((i) => [i.id, i.name]));
  const codeOf = new Map(candidates.map((c) => [c.id, c.anonCode]));

  // weighted score of every evaluation
  const evals = evaluations
    .map((e) => ({ ...e, ws: weightedScore(e.scores, weights) }))
    .filter((e): e is typeof e & { ws: number } => e.ws !== null);

  // Before/after must compare the same people. A revealed score counts only if the same
  // interviewer also scored that candidate blind; anything else (an interviewer who joined
  // after the reveal) would look like a change of mind that never happened.
  const pairKey = (e: { interviewerId: string; candidateId: string }) => `${e.interviewerId}|${e.candidateId}`;
  const blindPairs = new Set(evals.filter((e) => e.phase === 'blind').map(pairKey));
  const counts = (e: { interviewerId: string; candidateId: string; phase: Phase }) =>
    e.phase === 'blind' || blindPairs.has(pairKey(e));
  const revealedPairs = new Set(evals.filter((e) => e.phase === 'revealed' && counts(e)).map(pairKey));
  /** Every blind score has its after-reveal counterpart: only then are rankings comparable. */
  const revealComplete = revealed && blindPairs.size > 0 && [...blindPairs].every((k) => revealedPairs.has(k));

  const evalsFor = (candidateId: string, phase: Phase) =>
    evals.filter((e) => e.candidateId === candidateId && e.phase === phase && counts(e));

  // per-candidate phase averages and ranks
  const sortedCandidates = [...candidates].sort((a, b) => a.anonCode.localeCompare(b.anonCode));
  const avgs = sortedCandidates.map((c) => {
    const b = evalsFor(c.id, 'blind');
    const r = evalsFor(c.id, 'revealed');
    // The change uses only interviewers who scored this candidate in both phases, so a
    // half-finished revealed round doesn't compare different people.
    const paired = r.flatMap((re) => {
      const be = b.find((x) => x.interviewerId === re.interviewerId);
      return be ? [re.ws - be.ws] : [];
    });
    return { c, bAvg: mean(b.map((e) => e.ws)), bN: b.length, rAvg: mean(r.map((e) => e.ws)), rN: r.length, pairedDelta: mean(paired) };
  });
  const blindRanks = rankCandidates(avgs.map((a) => ({ id: a.c.id, avg: a.bAvg })));
  const revealedRanks = rankCandidates(avgs.map((a) => ({ id: a.c.id, avg: a.rAvg })));

  const reportCandidates: ReportCandidate[] = avgs.map(({ c, bAvg, bN, rAvg, rN, pairedDelta }) => {
    const bRank = blindRanks.get(c.id) ?? null;
    const rRank = revealedRanks.get(c.id) ?? null;
    const criterionAverages = criteria.map((cr) => {
      const pick = (phase: Phase) =>
        mean(
          evaluations
            .filter((e) => e.candidateId === c.id && e.phase === phase && counts(e))
            .flatMap((e) => e.scores.filter((s) => s.criterionId === cr.id).map((s) => s.score)),
        );
      return { criterionId: cr.id, blind: pick('blind'), revealed: pick('revealed') };
    });
    return {
      id: c.id,
      anonCode: c.anonCode,
      identity: revealed
        ? { fullName: c.fullName, gender: c.gender, university: c.university, universityTier: c.universityTier }
        : null,
      blind: { avg: bAvg, n: bN, rank: bRank },
      revealed: { avg: rAvg, n: rN, rank: rRank },
      delta: pairedDelta,
      rankChange: bRank !== null && rRank !== null ? bRank - rRank : null,
      criterionAverages,
    };
  });

  // per-interviewer shift, leniency
  const shifts: Report['shifts'] = [];
  for (const i of interviewers) {
    for (const c of sortedCandidates) {
      const b = evals.find((e) => e.interviewerId === i.id && e.candidateId === c.id && e.phase === 'blind');
      const r = evals.find((e) => e.interviewerId === i.id && e.candidateId === c.id && e.phase === 'revealed');
      if (b && r) shifts.push({ interviewerId: i.id, candidateId: c.id, shift: r.ws - b.ws });
    }
  }
  const blindEvals = evals.filter((e) => e.phase === 'blind');
  const panelBlindMean = mean(blindEvals.map((e) => e.ws));

  const reportInterviewers: ReportInterviewer[] = interviewers.map((i) => {
    const b = evals.filter((e) => e.interviewerId === i.id && e.phase === 'blind');
    const r = evals.filter((e) => e.interviewerId === i.id && e.phase === 'revealed' && counts(e));
    const blindMean = mean(b.map((e) => e.ws));
    return {
      id: i.id,
      name: i.name,
      blindMean,
      revealedMean: mean(r.map((e) => e.ws)),
      leniency: blindMean !== null && panelBlindMean !== null ? blindMean - panelBlindMean : null,
      avgShift: mean(shifts.filter((s) => s.interviewerId === i.id).map((s) => s.shift)),
      blindDone: b.length,
      revealedDone: r.length,
    };
  });

  // disagreement cells (candidate x criterion x phase with >= 2 scores)
  const cells: ReportDisagreement[] = [];
  for (const c of sortedCandidates) {
    for (const cr of criteria) {
      for (const phase of ['blind', 'revealed'] as Phase[]) {
        const scores = interviewers.flatMap((i) => {
          const e = evaluations.find(
            (x) => x.candidateId === c.id && x.interviewerId === i.id && x.phase === phase,
          );
          const s = e?.scores.find((x) => x.criterionId === cr.id);
          return s ? [{ interviewerName: i.name, score: s.score }] : [];
        });
        if (scores.length < 2) continue;
        const vals = scores.map((s) => s.score);
        cells.push({
          candidateId: c.id,
          anonCode: c.anonCode,
          criterionId: cr.id,
          criterionName: cr.name,
          phase,
          scores,
          range: Math.max(...vals) - Math.min(...vals),
          stdDev: popStdDev(vals),
        });
      }
    }
  }
  const blindCells = cells.filter((c) => c.phase === 'blind');
  const meanRange = mean(blindCells.map((c) => c.range));
  const consistencyIndex = meanRange === null ? null : 100 * (1 - meanRange / 4);
  const disagreements = cells
    .filter((c) => geq(c.range, 2))
    .sort((a, b) => (a.phase === b.phase ? b.range - a.range : a.phase === 'blind' ? -1 : 1));

  // group shifts (only once revealed)
  const withDelta = reportCandidates.filter((c) => c.delta !== null);
  const sourceById = new Map(candidates.map((c) => [c.id, c]));
  let groupShiftsOut: Report['groupShifts'] = null;
  if (revealed) {
    const g = groupShifts(withDelta.map((c) => ({ group: sourceById.get(c.id)!.gender, delta: c.delta as number })));
    const t = groupShifts(
      withDelta.map((c) => ({ group: sourceById.get(c.id)!.universityTier, delta: c.delta as number })),
    );
    groupShiftsOut = { byGender: g.groups, genderGap: g.gap, byUniversityTier: t.groups, tierGap: t.gap };
  }

  const avgAbsDelta = mean(withDelta.map((c) => Math.abs(c.delta as number)));

  // rankings
  const order = (phase: 'blind' | 'revealed') =>
    reportCandidates
      .filter((c) => c[phase].rank !== null)
      .sort((a, b) => (a[phase].rank as number) - (b[phase].rank as number) || a.anonCode.localeCompare(b.anonCode))
      .map((c) => c.anonCode);
  const blindRanking = order('blind');
  const revealedRanking = order('revealed');
  // Only once everyone has rescored: a partial revealed ranking lists fewer candidates and
  // would always look "changed".
  const rankingChanged = revealComplete && blindRanking.join(',') !== revealedRanking.join(',');

  // flags
  const flags: ReportFlag[] = [];
  const flag = (severity: Severity, type: FlagType, message: string) => flags.push({ severity, type, message });

  for (const c of blindCells) {
    if (geq(c.range, 2)) {
      flag(
        'warning',
        'disagreement',
        `Interviewers disagreed on ${c.criterionName} for ${c.anonCode} (scores ${c.scores.map((s) => s.score).join(', ')}). Discuss the evidence against the rubric.`,
      );
    }
  }
  for (const i of reportInterviewers) {
    if (i.leniency !== null && geq(Math.abs(i.leniency), 0.75)) {
      flag(
        'warning',
        'leniency',
        `${i.name} scores ${fmt(Math.abs(i.leniency))} points ${i.leniency > 0 ? 'higher' : 'lower'} than the panel average (${i.leniency > 0 ? 'lenient' : 'strict'}).`,
      );
    }
  }
  for (const s of shifts) {
    if (geq(Math.abs(s.shift), 0.75)) {
      flag(
        geq(Math.abs(s.shift), 1.0) ? 'high' : 'warning',
        'identity_shift',
        `${interviewerName.get(s.interviewerId)} changed ${codeOf.get(s.candidateId)}'s score by ${fmtSigned(s.shift)} after seeing the profile.`,
      );
    }
  }
  if (rankingChanged) {
    flag(
      'high',
      'ranking_changed',
      `The ranking changed after identities were revealed: ${blindRanking.join(', ')} → ${revealedRanking.join(', ')}.`,
    );
  }
  if (groupShiftsOut) {
    const dims: [GroupShift[], number | null, string][] = [
      [groupShiftsOut.byGender, groupShiftsOut.genderGap, 'candidates'],
      [groupShiftsOut.byUniversityTier, groupShiftsOut.tierGap, 'university candidates'],
    ];
    for (const [groups, gap, noun] of dims) {
      if (gap === null || groups.length < 2 || !geq(gap, 0.5)) continue;
      const hi = groups.reduce((a, b) => (b.avgDelta > a.avgDelta ? b : a));
      const lo = groups.reduce((a, b) => (b.avgDelta < a.avgDelta ? b : a));
      flag(
        geq(gap, 1.0) ? 'high' : 'warning',
        'group_shift',
        `After reveal, ${hi.group} ${noun} changed ${fmtSigned(hi.avgDelta)} on average while ${lo.group} ${noun} changed ${fmtSigned(lo.avgDelta)}.`,
      );
    }
  }
  if (revealComplete && avgAbsDelta !== null && avgAbsDelta < 0.1) {
    flag('info', 'no_shift', 'Scores barely changed after reveal. The evaluation looks consistent.');
  }
  const sevOrder: Record<Severity, number> = { high: 0, warning: 1, info: 2 };
  flags.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

  return {
    job,
    criteria: criteria.map((c) => ({ id: c.id, name: c.name, weight: c.weight })),
    candidates: reportCandidates,
    interviewers: reportInterviewers,
    shifts,
    disagreements,
    groupShifts: groupShiftsOut,
    flags,
    summary: {
      blindRanking,
      revealedRanking,
      rankingChanged,
      avgAbsDelta,
      consistencyIndex,
      disclaimer: DISCLAIMER,
    },
  };
}
