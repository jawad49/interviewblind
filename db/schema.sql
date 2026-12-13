-- InterviewBlind schema. Safe to run more than once.
create extension if not exists pgcrypto;

create table if not exists jobs (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text not null default '',
  stage        text not null default 'blind' check (stage in ('blind','revealed')),
  revealed_at  timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists criteria (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references jobs(id) on delete cascade,
  name        text not null,
  description text not null default '',
  weight      int  not null check (weight between 1 and 100),
  rubric      jsonb not null,               -- {"1":"...","2":"...","3":"...","4":"...","5":"..."}
  sort_order  int  not null default 0
);

create table if not exists questions (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references jobs(id) on delete cascade,
  prompt      text not null,
  sort_order  int  not null default 0
);

create table if not exists candidates (
  id              uuid primary key default gen_random_uuid(),
  job_id          uuid not null references jobs(id) on delete cascade,
  anon_code       text not null,
  full_name       text not null,
  gender          text not null,
  university      text not null,
  university_tier text not null check (university_tier in ('elite','standard')),
  background      text not null default '',
  avatar_color    text not null default '#6366F1',
  created_at      timestamptz not null default now(),
  unique (job_id, anon_code)
);

create table if not exists answers (
  id           uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references candidates(id) on delete cascade,
  question_id  uuid not null references questions(id) on delete cascade,
  answer_text  text not null,
  unique (candidate_id, question_id)
);

create table if not exists interviewers (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references jobs(id) on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now(),
  unique (job_id, name)
);

create table if not exists evaluations (
  id              uuid primary key default gen_random_uuid(),
  candidate_id    uuid not null references candidates(id) on delete cascade,
  interviewer_id  uuid not null references interviewers(id) on delete cascade,
  phase           text not null check (phase in ('blind','revealed')),
  overall_notes   text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (candidate_id, interviewer_id, phase)
);

create table if not exists evaluation_scores (
  evaluation_id  uuid not null references evaluations(id) on delete cascade,
  criterion_id   uuid not null references criteria(id) on delete cascade,
  score          int  not null check (score between 1 and 5),
  justification  text not null default '',
  primary key (evaluation_id, criterion_id)
);

create index if not exists idx_criteria_job      on criteria(job_id);
create index if not exists idx_questions_job     on questions(job_id);
create index if not exists idx_candidates_job    on candidates(job_id);
create index if not exists idx_answers_candidate on answers(candidate_id);
create index if not exists idx_interviewers_job  on interviewers(job_id);
create index if not exists idx_eval_candidate    on evaluations(candidate_id);
create index if not exists idx_eval_interviewer  on evaluations(interviewer_id);

-- ---------- accounts (same as db/migrations/002_accounts.sql) ----------

create table if not exists users (
  id                    uuid primary key default gen_random_uuid(),
  username              text not null,
  display_name          text not null,
  role                  text not null check (role in ('admin','interviewer')),
  password_hash         text not null,                 -- scrypt, see server/auth.ts
  must_change_password  boolean not null default false,
  failed_logins         int not null default 0,
  locked_until          timestamptz,
  created_at            timestamptz not null default now()
);
create unique index if not exists users_username_lower on users (lower(username));

-- Sign-in sessions. Only a hash of each token is stored.
create table if not exists sessions (
  token_hash  text primary key,
  user_id     uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists idx_sessions_user on sessions(user_id);

-- A panel seat belongs to an account. Seats from before accounts have none until an admin links one.
alter table interviewers add column if not exists user_id uuid references users(id) on delete set null;
create unique index if not exists interviewers_job_user on interviewers (job_id, user_id) where user_id is not null;
create index if not exists idx_interviewers_user on interviewers(user_id);

-- Demo jobs: the admin may score as any panel member (it's sample data).
alter table jobs add column if not exists is_demo boolean not null default false;
