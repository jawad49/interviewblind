-- Accounts: admins and interviewers sign in with their own username and password.
-- Only adds tables and columns, so it is safe to run on a live database, and more than once.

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
