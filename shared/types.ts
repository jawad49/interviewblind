export type Stage = 'blind' | 'revealed';
export type Phase = 'blind' | 'revealed';
export type UniversityTier = 'elite' | 'standard';
export type Rubric = Record<'1' | '2' | '3' | '4' | '5', string>;

export interface Job {
  id: string;
  title: string;
  description: string;
  stage: Stage;
  revealedAt: string | null;
  createdAt: string;
  /** Sample data: the admin may score as any panel member. */
  isDemo: boolean;
}
export interface JobListItem extends Job {
  candidateCount: number;
  interviewerCount: number;
}
export interface Criterion {
  id: string;
  name: string;
  description: string;
  weight: number;
  rubric: Rubric;
  sortOrder: number;
}
export interface Question {
  id: string;
  prompt: string;
  sortOrder: number;
}
export interface Interviewer {
  id: string;
  name: string;
  /** The account that sits in this seat; null for seats made before accounts existed. */
  userId: string | null;
  /** Only sent to admins. */
  username?: string | null;
}

// ---------- accounts ----------
export type Role = 'admin' | 'interviewer';
export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  /** Signed in with a temporary password: must choose their own before anything else. */
  mustChangePassword: boolean;
}
/** The signed-in user and the panel seats they hold. */
export interface Me {
  user: User;
  seats: { jobId: string; interviewerId: string }[];
}
export interface Account extends User {
  createdAt: string;
  /** Number of job panels this account sits on. */
  panels: number;
  locked: boolean;
}

export interface BlindCandidate {
  id: string;
  anonCode: string;
  revealed: false;
}
export interface RevealedCandidate {
  id: string;
  anonCode: string;
  revealed: true;
  fullName: string;
  gender: string;
  university: string;
  universityTier: UniversityTier;
  background: string;
  avatarColor: string;
}
export type Candidate = BlindCandidate | RevealedCandidate;

export interface AnswerView {
  questionId: string;
  prompt: string;
  answerText: string;
}
export interface ScoreInput {
  criterionId: string;
  score: number;
  justification: string;
}
export interface Evaluation {
  id: string;
  candidateId: string;
  interviewerId: string;
  interviewerName: string;
  phase: Phase;
  overallNotes: string;
  updatedAt: string;
  scores: ScoreInput[];
}

// ---- Bias-awareness report (see build plan section 5) ----
export type Severity = 'high' | 'warning' | 'info';
export type FlagType =
  | 'disagreement'
  | 'leniency'
  | 'identity_shift'
  | 'ranking_changed'
  | 'group_shift'
  | 'no_shift';

export interface PhaseSummary {
  avg: number | null;
  n: number;
  rank: number | null;
}

export interface ReportCandidate {
  id: string;
  anonCode: string;
  identity: null | { fullName: string; gender: string; university: string; universityTier: UniversityTier };
  blind: PhaseSummary;
  revealed: PhaseSummary;
  delta: number | null;
  rankChange: number | null;
  criterionAverages: { criterionId: string; blind: number | null; revealed: number | null }[];
}

export interface ReportInterviewer {
  id: string;
  name: string;
  blindMean: number | null;
  revealedMean: number | null;
  leniency: number | null;
  avgShift: number | null;
  blindDone: number;
  revealedDone: number;
}

export interface ReportDisagreement {
  candidateId: string;
  anonCode: string;
  criterionId: string;
  criterionName: string;
  phase: Phase;
  scores: { interviewerName: string; score: number }[];
  range: number;
  stdDev: number;
}

export interface GroupShift {
  group: string;
  n: number;
  avgDelta: number;
}

export interface ReportFlag {
  severity: Severity;
  type: FlagType;
  message: string;
}

export interface Report {
  job: { id: string; title: string; stage: Stage };
  criteria: { id: string; name: string; weight: number }[];
  candidates: ReportCandidate[];
  interviewers: ReportInterviewer[];
  shifts: { interviewerId: string; candidateId: string; shift: number }[];
  disagreements: ReportDisagreement[];
  groupShifts: null | {
    byGender: GroupShift[];
    genderGap: number | null;
    byUniversityTier: GroupShift[];
    tierGap: number | null;
  };
  flags: ReportFlag[];
  summary: {
    blindRanking: string[];
    revealedRanking: string[];
    rankingChanged: boolean;
    avgAbsDelta: number | null;
    consistencyIndex: number | null;
    disclaimer: string;
  };
}

// ---- API response shapes used by the app ----
export interface JobDetail {
  job: Job;
  criteria: Criterion[];
  questions: Question[];
  interviewers: Interviewer[];
}
export interface CandidateListResponse {
  stage: Stage;
  candidates: Candidate[];
}
export interface CandidateDetailResponse {
  stage: Stage;
  candidate: Candidate;
  answers: AnswerView[];
}
