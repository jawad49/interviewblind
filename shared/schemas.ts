import { z } from 'zod';

const rubricLevel = z.string().trim().min(3).max(300);

export const rubricSchema = z.object({
  '1': rubricLevel,
  '2': rubricLevel,
  '3': rubricLevel,
  '4': rubricLevel,
  '5': rubricLevel,
});

export const createJobSchema = z
  .object({
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().max(1000).default(''),
    criteria: z
      .array(
        z.object({
          name: z.string().trim().min(2).max(60),
          description: z.string().trim().max(300).default(''),
          weight: z.number().int().min(1).max(100),
          rubric: rubricSchema,
        }),
      )
      .min(1)
      .max(8),
    questions: z.array(z.object({ prompt: z.string().trim().min(10).max(500) })).min(1).max(10),
  })
  .refine((v) => v.criteria.reduce((s, c) => s + c.weight, 0) === 100, {
    message: 'Criteria weights must total 100',
    path: ['criteria'],
  });

export const createCandidateSchema = z.object({
  jobId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(100),
  gender: z.string().trim().min(1).max(40),
  university: z.string().trim().min(2).max(120),
  universityTier: z.enum(['elite', 'standard']),
  background: z.string().trim().max(500).default(''),
  answers: z.array(z.object({ questionId: z.string().uuid(), answerText: z.string().trim().min(20).max(3000) })),
});

/** Puts an account on a job's panel. */
export const createInterviewerSchema = z.object({
  jobId: z.string().uuid(),
  userId: z.string().uuid(),
});
/** Gives an older seat (made before accounts) its account. */
export const linkInterviewerSchema = z.object({
  interviewerId: z.string().uuid(),
  userId: z.string().uuid(),
});

// ---------- accounts ----------
const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/, 'Usernames are 3-32 characters: letters, numbers, dots, dashes or underscores');
const displayName = z.string().trim().min(2).max(60);
export const password = z.string().min(8, 'Passwords need at least 8 characters').max(200);

export const loginSchema = z.object({ username: z.string().trim().toLowerCase().min(1).max(64), password: z.string().min(1).max(200) });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password });
export const setupAdminSchema = z.object({ adminKey: z.string().min(1).max(500), username, displayName, password });
export const createAccountSchema = z.object({
  username,
  displayName,
  role: z.enum(['admin', 'interviewer']),
});
export const resetPasswordSchema = z.object({ userId: z.string().uuid() });

export const submitEvaluationSchema = z.object({
  candidateId: z.string().uuid(),
  /** Ignored except on demo jobs, where an admin picks which panel member they're scoring as. */
  interviewerId: z.string().uuid().optional(),
  phase: z.enum(['blind', 'revealed']),
  overallNotes: z.string().trim().max(1000).default(''),
  scores: z
    .array(
      z.object({
        criterionId: z.string().uuid(),
        score: z.number().int().min(1).max(5),
        justification: z.string().trim().min(10).max(1000),
      }),
    )
    .min(1),
});

export const revealSchema = z.object({ jobId: z.string().uuid() });

export const seedSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('seed'), withScores: z.boolean().default(false) }),
  z.object({ action: z.literal('reset') }),
]);

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type CreateCandidateInput = z.infer<typeof createCandidateSchema>;
export type CreateInterviewerInput = z.infer<typeof createInterviewerSchema>;
export type LinkInterviewerInput = z.infer<typeof linkInterviewerSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type SubmitEvaluationInput = z.infer<typeof submitEvaluationSchema>;
