
create extension if not exists unaccent with schema extensions;

create or replace function public.f_unaccent(text) returns text
language sql immutable parallel safe strict set search_path = public, extensions
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

create type public.doc_type as enum ('thong_bao','thu_tuc','quy_che','khac');

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  unit text not null,
  list_url text not null,
  base_url text not null,
  link_pattern text,
  enabled boolean not null default true,
  last_crawled_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.sources(id) on delete set null,
  url text not null unique,
  title text not null,
  posted_at date,
  unit text,
  content text not null default '',
  content_hash text not null,
  fetched_at timestamptz not null default now(),
  doc_type public.doc_type not null default 'khac',
  event_type text not null default 'khac',
  term text,
  applies_khoa int[] not null default '{}',
  applies_ct text[] not null default '{}',
  deadline date,
  is_amendment boolean not null default false,
  steps jsonb,
  office text,
  summary text,
  search tsvector generated always as (
    setweight(to_tsvector('simple', public.f_unaccent(lower(coalesce(title,'')))), 'A') ||
    setweight(to_tsvector('simple', public.f_unaccent(lower(coalesce(summary,'')))), 'B') ||
    setweight(to_tsvector('simple', public.f_unaccent(lower(left(coalesce(content,''), 20000)))), 'C')
  ) stored
);
create index documents_search_idx on public.documents using gin(search);
create index documents_event_term_idx on public.documents(event_type, term);

create table public.doc_relations (
  id uuid primary key default gen_random_uuid(),
  new_doc_id uuid not null references public.documents(id) on delete cascade,
  old_doc_id uuid not null references public.documents(id) on delete cascade,
  reason text not null,
  confidence numeric not null,
  created_at timestamptz not null default now(),
  unique(new_doc_id, old_doc_id)
);

create table public.subscribers (
  telegram_chat_id bigint primary key,
  khoa int,
  ct text,
  created_at timestamptz not null default now()
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  doc_id uuid not null references public.documents(id) on delete cascade,
  chat_id bigint not null,
  sent_at timestamptz not null default now(),
  unique(doc_id, chat_id)
);

create table public.query_logs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  profile jsonb,
  answer text,
  cited_doc_ids uuid[] not null default '{}',
  status text not null,
  latency_ms int,
  created_at timestamptz not null default now()
);

create table public.job_locks (
  name text primary key,
  locked_until timestamptz not null
);

grant select on public.sources, public.documents, public.doc_relations to anon, authenticated;
grant all on public.sources, public.documents, public.doc_relations, public.subscribers, public.alerts, public.query_logs, public.job_locks to service_role;

alter table public.sources enable row level security;
alter table public.documents enable row level security;
alter table public.doc_relations enable row level security;
alter table public.subscribers enable row level security;
alter table public.alerts enable row level security;
alter table public.query_logs enable row level security;
alter table public.job_locks enable row level security;

create policy "public read sources" on public.sources for select to anon, authenticated using (true);
create policy "public read documents" on public.documents for select to anon, authenticated using (true);
create policy "public read relations" on public.doc_relations for select to anon, authenticated using (true);

-- OR-query full-text search, accent-insensitive. q is a pre-built tsquery string like 'dang & ky | hoc'.
create or replace function public.search_documents(q text, lim int default 8)
returns table(id uuid, rank real)
language sql stable set search_path = public, extensions
as $$
  select d.id, ts_rank_cd(d.search, to_tsquery('simple', public.f_unaccent(q)), 32) as rank
  from public.documents d
  where d.search @@ to_tsquery('simple', public.f_unaccent(q))
  order by rank desc, d.posted_at desc nulls last
  limit lim
$$;
grant execute on function public.search_documents(text, int) to service_role;

-- single-flight lease
create or replace function public.try_lock(lock_name text, seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into public.job_locks(name, locked_until) values (lock_name, now() + make_interval(secs => seconds))
  on conflict (name) do update set locked_until = excluded.locked_until
  where public.job_locks.locked_until < now();
  return found;
end $$;
revoke execute on function public.try_lock(text,int) from public, anon, authenticated;
grant execute on function public.try_lock(text,int) to service_role;

insert into public.sources(name, unit, list_url, base_url, link_pattern) values
('Phòng Đào tạo', 'Phòng Đào tạo', 'https://hcmus.edu.vn/phong-dao-tao/', 'https://hcmus.edu.vn', null),
('Khoa CNTT', 'Khoa Công nghệ Thông tin', 'https://www.fit.hcmus.edu.vn/tin-tuc/c/thong-bao-chung', 'https://www.fit.hcmus.edu.vn', '/tin-tuc/d/'),
('Phòng CTSV', 'Phòng Công tác Sinh viên', 'https://ctsv.hcmus.edu.vn/sitemap.xml', 'https://ctsv.hcmus.edu.vn', null),
('Phòng Khảo thí', 'Phòng Khảo thí & ĐBCL', 'https://ktdbcl.hcmus.edu.vn', 'https://ktdbcl.hcmus.edu.vn', '/index.php/thong-bao/\d+');
