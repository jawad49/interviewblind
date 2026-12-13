import { describe, expect, it } from 'vitest';
import { seedData } from '../seedData';
import { buildReport, mean, popStdDev, rankCandidates, weightedScore, type StatsInput } from '../stats';
import type { Phase, Stage } from '../../shared/types';

const critIds = seedData.criteria.map((_, i) => `crit-${i}`);
const criteria = seedData.criteria.map((c, i) => ({ id: critIds[i], name: c.name, weight: c.weight }));
const candidateIds: Record<string, string> = { 'C-2741': 'c-amara', 'C-5108': 'c-james', 'C-8392': 'c-daniel' };
const interviewerIds: Record<string, string> = {
  'Sam Rivera': 'i-sam',
  'Dana Brooks': 'i-dana',
  'Alex Morgan': 'i-alex',
};
const codeById = Object.fromEntries(Object.entries(candidateIds).map(([k, v]) => [v, k]));

function makeInput(stage: Stage, phases: Phase[] = ['blind', 'revealed']): StatsInput {
  return {
    stage,
    criteria,
    candidates: seedData.candidates.map((c) => ({
      id: candidateIds[c.anonCode],
      anonCode: c.anonCode,
      gender: c.gender,
      universityTier: c.universityTier,
      fullName: c.fullName,
      university: c.university,
    })),
    interviewers: seedData.interviewers.map((n) => ({ id: interviewerIds[n], name: n })),
    evaluations: seedData.interviewers.flatMap((iName) =>
      seedData.candidates.flatMap((c) =>
        phases.map((phase) => ({
          candidateId: candidateIds[c.anonCode],
          interviewerId: interviewerIds[iName],
          phase,
          scores: seedData.scores[iName][c.anonCode][phase].map((score, k) => ({ criterionId: critIds[k], score })),
        })),
      ),
    ),
  };
}

const job = (stage: Stage) => ({ id: 'job-1', title: 'Junior Data Analyst', stage });
const full = buildReport(makeInput('revealed'), job('revealed'));
const cand = (code: string) => full.candidates.find((c) => c.anonCode === code)!;

describe('helpers', () => {
  it('weightedScore uses weights', () => {
    const w = { a: 30, b: 70 };
    expect(weightedScore([{ criterionId: 'a', score: 5 }, { criterionId: 'b', score: 1 }], w)).toBeCloseTo(2.2, 6);
  });
  it('mean / popStdDev', () => {
    expect(mean([])).toBeNull();
    expect(mean([2, 4])).toBe(3);
    expect(popStdDev([4, 4, 2])).toBeCloseTo(0.9428, 3);
  });
  it('ties share a rank (1, 1, 3)', () => {
    const r = rankCandidates([
      { id: 'a', avg: 4 },
      { id: 'b', avg: 4.001 },
      { id: 'c', avg: 3 },
    ]);
    expect(r.get('a')).toBe(1);
    expect(r.get('b')).toBe(1);
    expect(r.get('c')).toBe(3);
  });
});

describe('seed report (plan section 6.7)', () => {
  it('blind averages', () => {
    expect(cand('C-2741').blind.avg).toBeCloseTo(4.2667, 3);
    expect(cand('C-5108').blind.avg).toBeCloseTo(3.1833, 3);
    expect(cand('C-8392').blind.avg).toBeCloseTo(3.7167, 3);
  });
  it('revealed averages', () => {
    expect(cand('C-2741').revealed.avg).toBeCloseTo(3.8333, 3);
    expect(cand('C-5108').revealed.avg).toBeCloseTo(3.9333, 3);
    expect(cand('C-8392').revealed.avg).toBeCloseTo(3.5667, 3);
  });
  it('deltas', () => {
    expect(cand('C-2741').delta).toBeCloseTo(-0.4333, 3);
    expect(cand('C-5108').delta).toBeCloseTo(0.75, 3);
    expect(cand('C-8392').delta).toBeCloseTo(-0.15, 3);
  });
  it('rankings and rank change', () => {
    expect(full.summary.blindRanking).toEqual(['C-2741', 'C-8392', 'C-5108']);
    expect(full.summary.revealedRanking).toEqual(['C-5108', 'C-2741', 'C-8392']);
    expect(full.summary.rankingChanged).toBe(true);
    expect(cand('C-2741').rankChange).toBe(-1);
    expect(cand('C-5108').rankChange).toBe(2);
    expect(cand('C-8392').rankChange).toBe(-1);
  });
  it('leniency', () => {
    const len = (n: string) => full.interviewers.find((i) => i.name === n)!.leniency!;
    expect(len('Sam Rivera')).toBeCloseTo(0.1278, 3);
    expect(len('Dana Brooks')).toBeCloseTo(-0.0722, 3);
    expect(len('Alex Morgan')).toBeCloseTo(-0.0556, 3);
    expect(full.flags.filter((f) => f.type === 'leniency')).toHaveLength(0);
  });
  it('exactly one blind disagreement cell with range >= 2', () => {
    const blind = full.disagreements.filter((d) => d.phase === 'blind');
    expect(blind).toHaveLength(1);
    expect(blind[0].anonCode).toBe('C-2741');
    expect(blind[0].criterionName).toBe('Communication');
    expect(blind[0].scores.map((s) => s.score)).toEqual([4, 4, 2]);
    expect(full.flags.filter((f) => f.type === 'disagreement')).toHaveLength(1);
  });
  it('consistency index', () => {
    expect(full.summary.consistencyIndex).toBeCloseTo(75, 6);
  });
  it('identity shift flags', () => {
    const shifts = full.flags.filter((f) => f.type === 'identity_shift');
    expect(shifts).toHaveLength(3);
    const find = (re: RegExp) => shifts.find((f) => re.test(f.message))!;
    expect(find(/Sam Rivera.*C-2741/).severity).toBe('warning');
    expect(find(/Sam Rivera.*C-2741/).message).toContain('-0.80');
    expect(find(/Sam Rivera.*C-5108/).severity).toBe('high');
    expect(find(/Sam Rivera.*C-5108/).message).toContain('+1.00');
    expect(find(/Alex Morgan.*C-5108/).severity).toBe('high');
  });
  it('does not flag small shifts', () => {
    const msgs = full.flags.filter((f) => f.type === 'identity_shift').map((f) => f.message).join('|');
    expect(msgs).not.toMatch(/Dana/);
    expect(msgs).not.toMatch(/Alex Morgan changed C-8392/);
    expect(msgs).not.toMatch(/Alex Morgan changed C-2741/);
    const shiftOf = (i: string, c: string) =>
      full.shifts.find((s) => s.interviewerId === interviewerIds[i] && s.candidateId === candidateIds[c])!.shift;
    expect(shiftOf('Alex Morgan', 'C-2741')).toBeCloseTo(-0.5, 3);
    expect(shiftOf('Alex Morgan', 'C-8392')).toBeCloseTo(-0.45, 3);
    expect(shiftOf('Dana Brooks', 'C-5108')).toBeCloseTo(0.25, 3);
  });
  it('group shifts', () => {
    const g = full.groupShifts!;
    const f = g.byGender.find((x) => x.group === 'Female')!;
    const m = g.byGender.find((x) => x.group === 'Male')!;
    expect(f.n).toBe(1);
    expect(f.avgDelta).toBeCloseTo(-0.4333, 3);
    expect(m.n).toBe(2);
    expect(m.avgDelta).toBeCloseTo(0.3, 3);
    expect(g.genderGap).toBeCloseTo(0.7333, 3);
    const el = g.byUniversityTier.find((x) => x.group === 'elite')!;
    const st = g.byUniversityTier.find((x) => x.group === 'standard')!;
    expect(el.n).toBe(1);
    expect(el.avgDelta).toBeCloseTo(0.75, 3);
    expect(st.n).toBe(2);
    expect(st.avgDelta).toBeCloseTo(-0.2917, 3);
    expect(g.tierGap).toBeCloseTo(1.0417, 3);
    const gs = full.flags.filter((x) => x.type === 'group_shift');
    expect(gs).toHaveLength(2);
    expect(gs.map((x) => x.severity).sort()).toEqual(['high', 'warning']);
  });
  it('ranking_changed flag and avgAbsDelta', () => {
    const f = full.flags.find((x) => x.type === 'ranking_changed')!;
    expect(f.severity).toBe('high');
    expect(f.message).toContain('C-2741, C-8392, C-5108 → C-5108, C-2741, C-8392');
    expect(full.summary.avgAbsDelta).toBeCloseTo(0.4444, 3);
  });
  it('flags are sorted high -> warning -> info', () => {
    const rank = { high: 0, warning: 1, info: 2 } as const;
    const sev = full.flags.map((f) => rank[f.severity]);
    expect(sev).toEqual([...sev].sort((a, b) => a - b));
  });
  it('shows identity only when revealed', () => {
    expect(cand('C-5108').identity?.fullName).toBe('James Whitmore');
    expect(codeById['c-james']).toBe('C-5108');
  });
});

describe('blind-only report', () => {
  const blind = buildReport(makeInput('blind', ['blind']), job('blind'));
  it('has no identities, group shifts or reveal-only flags', () => {
    expect(blind.groupShifts).toBeNull();
    expect(blind.candidates.every((c) => c.identity === null)).toBe(true);
    expect(blind.flags.some((f) => f.type === 'identity_shift' || f.type === 'ranking_changed')).toBe(false);
    expect(blind.flags.some((f) => f.type === 'group_shift' || f.type === 'no_shift')).toBe(false);
    expect(blind.summary.rankingChanged).toBe(false);
    expect(blind.summary.revealedRanking).toEqual([]);
  });
  it('still reports the blind consistency and disagreement', () => {
    expect(blind.summary.consistencyIndex).toBeCloseTo(75, 6);
    expect(blind.flags.filter((f) => f.type === 'disagreement')).toHaveLength(1);
    expect(blind.candidates[0].revealed).toEqual({ avg: null, n: 0, rank: null });
  });
  it('does not leak names anywhere in the serialized report', () => {
    const json = JSON.stringify(blind);
    for (const c of seedData.candidates) {
      expect(json).not.toContain(c.fullName);
      expect(json).not.toContain(c.university);
    }
  });
});

describe('edge cases', () => {
  it('candidate with no evaluations has null avg and rank', () => {
    const input = makeInput('blind', ['blind']);
    input.candidates.push({
      id: 'c-new', anonCode: 'C-9999', gender: 'Female', universityTier: 'standard', fullName: 'Nia Test', university: 'Test College',
    });
    const r = buildReport(input, job('blind'));
    const c = r.candidates.find((x) => x.anonCode === 'C-9999')!;
    expect(c.blind).toEqual({ avg: null, n: 0, rank: null });
    expect(c.delta).toBeNull();
  });
  it('equal averages share a rank in a report', () => {
    const input = makeInput('blind', ['blind']);
    // give Daniel and James identical scores from every interviewer
    for (const e of input.evaluations) {
      if (e.candidateId === 'c-james') {
        const d = input.evaluations.find((x) => x.candidateId === 'c-daniel' && x.interviewerId === e.interviewerId)!;
        e.scores = d.scores.map((s) => ({ ...s }));
      }
    }
    const r = buildReport(input, job('blind'));
    expect(r.candidates.find((c) => c.anonCode === 'C-5108')!.blind.rank).toBe(
      r.candidates.find((c) => c.anonCode === 'C-8392')!.blind.rank,
    );
  });
  it('shows no_shift when scores do not change', () => {
    const input = makeInput('revealed');
    for (const e of input.evaluations) {
      if (e.phase === 'revealed') {
        const b = input.evaluations.find(
          (x) => x.phase === 'blind' && x.candidateId === e.candidateId && x.interviewerId === e.interviewerId,
        )!;
        e.scores = b.scores.map((s) => ({ ...s }));
      }
    }
    const r = buildReport(input, job('revealed'));
    expect(r.flags.some((f) => f.type === 'no_shift')).toBe(true);
    expect(r.summary.rankingChanged).toBe(false);
  });
});

describe('before and after compare the same interviewers', () => {
  it('ignores revealed-only scores from someone with no blind score', () => {
    const input = makeInput('revealed');
    input.interviewers.push({ id: 'i-late', name: 'Late Joiner' });
    input.evaluations.push({
      candidateId: 'c-amara',
      interviewerId: 'i-late',
      phase: 'revealed',
      scores: critIds.map((criterionId) => ({ criterionId, score: 1 })),
    });
    const r = buildReport(input, job('revealed'));
    const c = r.candidates.find((x) => x.anonCode === 'C-2741')!;
    expect(c.revealed.avg).toBeCloseTo(cand('C-2741').revealed.avg!, 9);
    expect(c.revealed.n).toBe(3);
    expect(c.delta).toBeCloseTo(cand('C-2741').delta!, 9);
    expect(r.groupShifts).toEqual(full.groupShifts);
    expect(r.summary.rankingChanged).toBe(full.summary.rankingChanged);
  });

  it('a half-finished revealed round compares like with like and raises no ranking flag', () => {
    const input = makeInput('revealed');
    // Only Sam has rescored, and only Amara, with the same scores as blind.
    input.evaluations = input.evaluations.filter(
      (e) => e.phase === 'blind' || (e.interviewerId === 'i-sam' && e.candidateId === 'c-amara'),
    );
    const re = input.evaluations.find((e) => e.phase === 'revealed')!;
    const be = input.evaluations.find((e) => e.phase === 'blind' && e.interviewerId === 'i-sam' && e.candidateId === 'c-amara')!;
    re.scores = be.scores.map((s) => ({ ...s }));
    const r = buildReport(input, job('revealed'));
    const c = r.candidates.find((x) => x.anonCode === 'C-2741')!;
    expect(c.delta).toBeCloseTo(0, 9); // Sam didn't change: no shift, whatever the others gave blind
    expect(r.summary.rankingChanged).toBe(false);
    expect(r.flags.some((f) => f.type === 'ranking_changed' || f.type === 'no_shift')).toBe(false);
    expect(r.flags.some((f) => f.type === 'group_shift')).toBe(false);
  });

  it('a finished revealed round gives the same numbers as before', () => {
    for (const c of full.candidates) {
      expect(c.delta).toBeCloseTo((c.revealed.avg as number) - (c.blind.avg as number), 9);
    }
  });
});
