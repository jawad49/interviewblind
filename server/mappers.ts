import type { BlindCandidate, Candidate, Criterion, Job, Question, Rubric, Stage } from '../shared/types.js';

// Rows from the Neon driver are loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export const iso = (v: unknown): string => new Date(v as string | number | Date).toISOString();

export function toJob(r: Row): Job {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    stage: r.stage as Stage,
    revealedAt: r.revealed_at ? iso(r.revealed_at) : null,
    createdAt: iso(r.created_at),
    isDemo: Boolean(r.is_demo),
  };
}

export function toCriterion(r: Row): Criterion {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    weight: Number(r.weight),
    rubric: (typeof r.rubric === 'string' ? JSON.parse(r.rubric) : r.rubric) as Rubric,
    sortOrder: Number(r.sort_order),
  };
}

export function toQuestion(r: Row): Question {
  return { id: r.id, prompt: r.prompt, sortOrder: Number(r.sort_order) };
}

/** The ONLY place a candidate row becomes an API object. Blind stage = no identity fields. */
export function maskCandidate(r: Row, stage: Stage): Candidate {
  if (stage === 'blind') {
    const blind: BlindCandidate = { id: r.id, anonCode: r.anon_code, revealed: false };
    return blind;
  }
  return {
    id: r.id,
    anonCode: r.anon_code,
    revealed: true,
    fullName: r.full_name,
    gender: r.gender,
    university: r.university,
    universityTier: r.university_tier,
    background: r.background,
    avatarColor: r.avatar_color,
  };
}

export function isPgError(e: unknown, code: string): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === code;
}
