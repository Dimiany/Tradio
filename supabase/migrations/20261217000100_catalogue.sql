-- Catalogue metadata for real albums (catalogue/*.json + *.csv, scripts/catalogue.ts).
-- Additive: existing codes keep their keys, older clients ignore the new columns.
-- Rollback: drop the foreign keys and new columns, then drop album_sections and albums.
create table private.albums (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  title_en text not null check (length(title_en) between 1 and 120),
  title_el text not null check (length(title_el) between 1 and 120),
  season text not null check (length(season) between 1 and 40),
  publisher text check (length(publisher) between 1 and 80),
  sport text not null check (length(sport) between 1 and 40),
  status text not null check (status in ('live','coming-soon','demo','retired')),
  updated_at timestamptz not null default now()
);
create table private.album_sections (
  edition text not null references private.albums on delete cascade,
  key text not null check (key ~ '^[A-Za-z0-9-]{1,60}$'),
  position integer not null check (position>0),
  title_en text not null check (length(title_en) between 1 and 120),
  title_el text not null check (length(title_el) between 1 and 120),
  primary key (edition,key),
  unique (edition,position) deferrable initially deferred
);

-- Every edition already in use gets a placeholder row; the generated seed fills it in.
insert into private.albums(id,title_en,title_el,season,sport,status)
select distinct edition,edition,edition,'-','other','demo' from private.sticker_codes;

alter table private.sticker_codes
  add column position integer check (position>0),
  add column name text check (length(name) between 1 and 120),
  add column section text,
  add column kind text not null default 'other'
    check (kind in ('intro','badge','team','coach','player','special','legend','stadium','history','other')),
  add column team text check (length(team) between 1 and 120),
  add constraint sticker_codes_album foreign key (edition) references private.albums,
  add constraint sticker_codes_section foreign key (edition,section) references private.album_sections(edition,key);
create index sticker_codes_order on private.sticker_codes(edition,position);

alter table private.albums enable row level security;
alter table private.album_sections enable row level security;
revoke all on private.albums,private.album_sections from public,anon,authenticated;
