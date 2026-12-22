-- One row per season. The whole season (answers, shortlist, draft, progress) is one JSON document:
-- the app only ever reads or writes a season by one of its two secret tokens.
create table if not exists seasons (
  id text primary key,
  planner_token text unique not null,
  couple_token text unique not null,
  doc jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- No public access: the app talks to this table with the service-role key from the server only.
alter table seasons enable row level security;
