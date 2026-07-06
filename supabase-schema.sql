-- Matches table
create table if not exists matches (
  id text primary key,
  host_id text not null,
  total_rounds int not null default 5,
  current_round int not null default 1,
  elimination_mode text not null default 'none',
  joker_mode text not null default 'draft',
  round_target_scores int[] not null default '{}',
  discard_limit int not null default 3,
  joker_pool text[] not null default '{}',
  players text[] not null default '{}',
  phase text not null default 'lobby',
  created_at timestamptz not null default now()
);

-- Player round states
create table if not exists player_states (
  id uuid primary key default gen_random_uuid(),
  match_id text not null references matches(id) on delete cascade,
  player_id text not null,
  player_name text not null default '',
  round int not null default 1,
  deck text[] not null default '{}',
  hand text[] not null default '{}',
  discards_left int not null default 3,
  has_played boolean not null default false,
  played_at bigint,
  round_score int not null default 0,
  round_hand text,
  total_score int not null default 0,
  jokers text[] not null default '{}',
  eliminated boolean not null default false,
  unique (match_id, player_id, round)
);

-- Draft states
create table if not exists draft_states (
  id uuid primary key default gen_random_uuid(),
  match_id text not null references matches(id) on delete cascade,
  round int not null,
  ranking_order text[] not null default '{}',
  draft_offers text[] not null default '{}',
  draft_turn_index int not null default 0,
  draft_picks jsonb not null default '{}',
  joker_mode text not null default 'draft',
  unique (match_id, round)
);

-- Enable Realtime
alter publication supabase_realtime add table matches;
alter publication supabase_realtime add table player_states;
alter publication supabase_realtime add table draft_states;

-- RLS (disable for now, enable per-row auth later)
alter table matches enable row level security;
alter table player_states enable row level security;
alter table draft_states enable row level security;

create policy "allow all" on matches for all using (true);
create policy "allow all" on player_states for all using (true);
create policy "allow all" on draft_states for all using (true);
