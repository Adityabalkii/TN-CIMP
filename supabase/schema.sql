-- TN-CIMP database schema (Supabase / PostgreSQL)
-- Run this whole file once in the Supabase SQL Editor.

create table departments (
  id serial primary key,
  name text unique not null
);

insert into departments (name) values
  ('Public Works'), ('Water Supply'), ('Electricity'), ('Sanitation'),
  ('Health'), ('Education'), ('Roads & Transport'), ('Welfare Schemes');

create table constituencies (
  id serial primary key,
  name text not null,
  district text not null,
  population integer,
  area numeric,
  centroid_lat double precision,
  centroid_lng double precision
);

create table profiles (
  id uuid primary key references auth.users,
  full_name text,
  role text check (role in ('citizen','field_officer','district_admin','minister_cmo')),
  district text,
  phone text,
  created_at timestamptz default now()
);

create table citizens (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,                 -- assumed unique
  name text not null,
  last_constituency_id integer references constituencies(id),
  created_at timestamptz default now()
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('app','whatsapp','field_officer')),
  citizen_name text,
  citizen_phone text,
  district text,
  ward text,
  lat double precision,
  lng double precision,
  raw_text text,
  photo_url text,
  category text,
  severity integer check (severity between 1 and 4),
  sentiment text,
  ai_summary text,
  department_id integer references departments(id),
  status text default 'open' check (status in ('open','in_progress','escalated','resolved')),
  assigned_officer uuid references profiles(id),
  sla_deadline timestamptz,
  resolved_at timestamptz,
  resolution_notes text,
  classified_by text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constituency text,
  constituency_id integer references constituencies(id),   -- assumed foreign key
  citizen_id uuid references citizens(id),                 -- assumed foreign key
  issue_type text,
  report_type text,
  satisfaction_rating integer
);

create table assets (
  id serial primary key,
  constituency_id integer not null references constituencies(id),
  name text not null,
  type text,
  condition text not null,
  lat double precision,
  lng double precision
);

create table projects (
  id serial primary key,
  constituency_id integer not null references constituencies(id),
  name text not null,
  category text,
  status text not null,
  start_date date,
  target_date date
);

create table schemes (
  id serial primary key,
  constituency_id integer not null references constituencies(id),
  name text not null,
  category text,
  coverage_percent numeric
);

create table department_metrics (
  id serial primary key,
  constituency_id integer not null references constituencies(id),
  department_id integer not null references departments(id),
  metric_name text not null,
  value numeric not null,
  unit text,
  target_value numeric not null,
  period_date date not null,
  created_at timestamptz default now()
);

-- Security rules for reports (demo level).
alter table reports enable row level security;

create policy "reports read" on reports
  for select to anon, authenticated using (true);
create policy "reports insert" on reports
  for insert to anon, authenticated with check (true);
create policy "reports update" on reports
  for update to anon using (true) with check (true);

-- The other tables have no row level security so the seed scripts
-- (which use the publishable key) can fill them. Enable RLS on them
-- before using this with any real data.