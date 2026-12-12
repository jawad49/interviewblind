import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateCandidateInput, CreateInterviewerInput, CreateJobInput, SubmitEvaluationInput } from '../shared/schemas';
import type {
  CandidateDetailResponse,
  CandidateListResponse,
  Evaluation,
  Interviewer,
  Job,
  JobDetail,
  JobListItem,
  Phase,
  Report,
} from '../shared/types';
import { api } from './api';
import { useSession } from './session';

export interface EvaluationFilters {
  interviewerId?: string | null;
  phase?: Phase | null;
}

// ---------- queries ----------
export const useJobs = () =>
  useQuery({ queryKey: ['jobs'], queryFn: () => api<{ jobs: JobListItem[] }>('/jobs').then((r) => r.jobs) });

export const useJob = (jobId: string | undefined) =>
  useQuery({
    queryKey: ['job', jobId],
    queryFn: () => api<JobDetail>(`/jobs?id=${jobId}`),
    enabled: !!jobId,
  });

export const useCandidates = (jobId: string | undefined) =>
  useQuery({
    queryKey: ['candidates', jobId],
    queryFn: () => api<CandidateListResponse>(`/candidates?jobId=${jobId}`),
    enabled: !!jobId,
  });

export const useCandidate = (id: string | undefined) =>
  useQuery({
    queryKey: ['candidate', id],
    queryFn: () => api<CandidateDetailResponse>(`/candidates?id=${id}`),
    enabled: !!id,
  });

export const useInterviewers = (jobId: string | undefined) =>
  useQuery({
    queryKey: ['interviewers', jobId],
    queryFn: () => api<{ interviewers: Interviewer[] }>(`/interviewers?jobId=${jobId}`).then((r) => r.interviewers),
    enabled: !!jobId,
  });

export const useEvaluations = (jobId: string | undefined, filters: EvaluationFilters = {}) => {
  const params = new URLSearchParams({ jobId: jobId ?? '' });
  if (filters.interviewerId) params.set('interviewerId', filters.interviewerId);
  if (filters.phase) params.set('phase', filters.phase);
  return useQuery({
    queryKey: ['evaluations', jobId, { interviewerId: filters.interviewerId ?? null, phase: filters.phase ?? null }],
    queryFn: () => api<{ evaluations: Evaluation[] }>(`/evaluations?${params}`).then((r) => r.evaluations),
    enabled: !!jobId,
  });
};

export const useReport = (jobId: string | undefined) =>
  useQuery({
    queryKey: ['report', jobId],
    queryFn: () => api<Report>(`/report?jobId=${jobId}`),
    enabled: !!jobId,
  });

// ---------- mutations ----------
export function useCreateJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateJobInput) => api<{ job: Job }>('/jobs', { method: 'POST', body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['jobs'] }),
  });
}

export function useCreateCandidate(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCandidateInput) =>
      api<{ id: string; anonCode: string }>('/candidates', { method: 'POST', body: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['candidates', jobId] });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['report', jobId] });
    },
  });
}

export function useCreateInterviewer(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInterviewerInput) =>
      api<{ interviewer: Interviewer }>('/interviewers', { method: 'POST', body: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['interviewers', jobId] });
      qc.invalidateQueries({ queryKey: ['job', jobId] });
      qc.invalidateQueries({ queryKey: ['jobs'] });
    },
  });
}

/** Everything that shows people or scores for a job, refreshed after a removal. */
function invalidateJob(qc: ReturnType<typeof useQueryClient>, jobId: string) {
  for (const key of [['job', jobId], ['candidates', jobId], ['interviewers', jobId], ['evaluations', jobId], ['report', jobId], ['jobs'], ['candidate']]) {
    qc.invalidateQueries({ queryKey: key });
  }
}

export function useDeleteCandidate(jobId: string) {
  const qc = useQueryClient();
  const { adminKey } = useSession();
  return useMutation({
    mutationFn: (id: string) => api<{ ok: true }>(`/candidates?id=${encodeURIComponent(id)}`, { method: 'DELETE', adminKey }),
    onSuccess: () => invalidateJob(qc, jobId),
  });
}

export function useDeleteJob() {
  const qc = useQueryClient();
  const { adminKey } = useSession();
  return useMutation({
    mutationFn: (id: string) => api<{ ok: true }>(`/jobs?id=${encodeURIComponent(id)}`, { method: 'DELETE', adminKey }),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      for (const key of ['job', 'candidates', 'interviewers', 'evaluations', 'report']) qc.removeQueries({ queryKey: [key, id] });
    },
  });
}

export function useDeleteInterviewer(jobId: string) {
  const qc = useQueryClient();
  const { adminKey } = useSession();
  return useMutation({
    mutationFn: (id: string) => api<{ ok: true }>(`/interviewers?id=${encodeURIComponent(id)}`, { method: 'DELETE', adminKey }),
    onSuccess: () => invalidateJob(qc, jobId),
  });
}

export function useSubmitEvaluation(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitEvaluationInput) => api<{ id: string }>('/evaluations', { method: 'POST', body: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['evaluations', jobId] });
      qc.invalidateQueries({ queryKey: ['report', jobId] });
    },
  });
}

export function useReveal(jobId: string) {
  const qc = useQueryClient();
  const { adminKey } = useSession();
  return useMutation({
    mutationFn: () => api<{ job: Job }>('/reveal', { method: 'POST', body: { jobId }, adminKey }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['job', jobId] });
      qc.invalidateQueries({ queryKey: ['candidates', jobId] });
      qc.invalidateQueries({ queryKey: ['candidate'] });
      qc.invalidateQueries({ queryKey: ['evaluations', jobId] });
      qc.invalidateQueries({ queryKey: ['report', jobId] });
      qc.invalidateQueries({ queryKey: ['jobs'] });
    },
  });
}

export function useSeed() {
  const qc = useQueryClient();
  const { adminKey } = useSession();
  return useMutation({
    mutationFn: (opts: { withScores: boolean }) =>
      api<{ jobId: string }>('/seed', { method: 'POST', body: { action: 'seed', withScores: opts.withScores }, adminKey }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['jobs'] }),
  });
}

export function useReset() {
  const qc = useQueryClient();
  const { adminKey } = useSession();
  return useMutation({
    mutationFn: () => api<{ ok: true }>('/seed', { method: 'POST', body: { action: 'reset' }, adminKey }),
    onSuccess: () => qc.clear(),
  });
}
