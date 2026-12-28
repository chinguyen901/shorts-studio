-- Shorts Studio web dashboard: state on Neon Postgres. Apply with `node db/migrate.mjs` (idempotent).
-- The worker on the PC (dashboard/worker.py) writes the snapshots; the Vercel functions read them and only add `actions`.

-- One row per video project: the same JSON dashboard/server.py returns for /api/projects, /api/projects/<slug>, /risk.
create table if not exists projects (
  slug        text primary key,
  summary     jsonb not null,
  detail      jsonb,
  risk        jsonb not null default '[]',
  sig         text,                        -- worker's change signature (skip unchanged uploads)
  updated_at  timestamptz not null default now()
);

-- Mirror of the worker's job queue (server.py JOBS): `data` is the job JSON shown in the UI.
create table if not exists jobs (
  id          text primary key,
  kind        text not null,
  slug        text not null,
  status      text not null,
  data        jsonb not null,
  log         text not null default '',
  cancel      boolean not null default false, -- set by the web, the worker stops the process
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists jobs_open on jobs (status) where status in ('queued', 'running');
create index if not exists jobs_created on jobs (created_at desc);

-- What the web asked for (the POST body of a server.py route). The worker claims rows in order, runs
-- server.apply_action(path, body) and writes the answer back.
create table if not exists actions (
  id          bigserial primary key,
  path        text not null,                -- e.g. api/projects/<slug>/render
  body        jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  taken_at    timestamptz,
  taken_by    text,
  done_at     timestamptz,
  code        int,
  result      jsonb
);
create index if not exists actions_pending on actions (id) where done_at is null;

create table if not exists ideas_runs (
  id          text primary key,
  run         jsonb not null,               -- one row of server.ideas_runs()
  ideas       jsonb not null default '[]',
  trend_errors jsonb not null default '[]',
  updated_at  timestamptz not null default now()
);

create table if not exists samples (
  name        text primary key,
  row         jsonb not null,               -- one row of server.samples_list()
  detail      jsonb,                        -- server.sample_detail(name)
  updated_at  timestamptz not null default now()
);

create table if not exists workers (
  id          text primary key,
  tools       jsonb not null,               -- server.tools() of that PC
  last_seen   timestamptz not null default now()
);

-- Files the worker stores for the web (key = p/<slug>/<path>, s/<name>/<file>), cut into chunks of at most 2 MB.
-- Only the newest videos are kept (dashboard/worker.py), so the whole studio fits Neon's free storage.
create table if not exists files (
  key         text primary key,
  size        bigint not null,              -- bytes stored here
  src_size    bigint not null,              -- size and mtime of the file on the PC, to upload only what changed
  mtime       double precision not null,
  type        text not null default 'application/octet-stream',
  updated_at  timestamptz not null default now()
);

create table if not exists file_chunks (
  key         text not null,                -- also uploads/<name>/<file>: a reference video sent from the browser
  n           int not null,
  data        bytea not null,
  primary key (key, n)
);

-- Failed logins per client, for rate limiting.
create table if not exists login_attempts (
  ip          text not null,
  at          timestamptz not null default now()
);
create index if not exists login_attempts_ip on login_attempts (ip, at);
