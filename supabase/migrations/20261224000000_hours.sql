-- What a person writes down, one row per thing, so two devices can change the same day without
-- stepping on each other. The app keeps its own copy and sends changes here (docs/decisions/0003).

create sequence public.change_seq as bigint;

create table public.days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  scheduled boolean not null,
  holiday boolean not null,
  usual_start integer not null check (usual_start between 0 and 2880),
  usual_end integer not null check (usual_end between 0 and 2880),
  start_min integer check (start_min between 0 and 2880),
  end_min integer check (end_min between 0 and 2880),
  dispo integer check (dispo between 0 and 1440),
  upvto boolean not null,
  updated_at bigint not null check (updated_at > 0),
  deleted boolean not null default false,
  seq bigint not null default 0,
  primary key (user_id, date),
  check ((start_min is null) = (end_min is null)),
  check (start_min is null or start_min < end_min),
  check (usual_start < usual_end)
);

create table public.entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  date date not null,
  kind text not null
    check (kind in ('break', 'lunch', 'meeting', 'vto', 'vacation', 'extra', 'note')),
  start_min integer not null check (start_min between 0 and 2880),
  end_min integer not null check (end_min between 0 and 2880),
  double boolean not null,
  note text not null check (length(note) <= 1000),
  assumed boolean not null,
  updated_at bigint not null check (updated_at > 0),
  deleted boolean not null default false,
  seq bigint not null default 0,
  primary key (user_id, id),
  check (start_min < end_min)
);

create table public.terms (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_date date not null,
  hourly integer not null check (hourly between 0 and 100000000),
  double integer not null check (double between 0 and 100000000),
  lunch integer not null check (lunch between 0 and 1440),
  breaks integer not null check (breaks between 0 and 1440),
  dispo integer not null check (dispo between 0 and 1440),
  updated_at bigint not null check (updated_at > 0),
  deleted boolean not null default false,
  seq bigint not null default 0,
  primary key (user_id, from_date)
);

create table public.periods (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_date date not null,
  to_date date not null,
  pay_date date not null,
  updated_at bigint not null check (updated_at > 0),
  deleted boolean not null default false,
  seq bigint not null default 0,
  primary key (user_id, from_date),
  check (from_date <= to_date)
);

create table public.settings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null default 'main' check (id = 'main'),
  winter_start integer not null check (winter_start between 0 and 1439),
  winter_end integer not null check (winter_end between 0 and 1439),
  summer_start integer not null check (summer_start between 0 and 1439),
  summer_end integer not null check (summer_end between 0 and 1439),
  weekdays smallint[] not null
    check (cardinality(weekdays) <= 7 and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  other_deductions integer not null check (other_deductions between 0 and 100000000),
  show_taxes boolean not null,
  updated_at bigint not null check (updated_at > 0),
  deleted boolean not null default false,
  seq bigint not null default 0,
  primary key (user_id, id)
);

-- The latest change wins, and every accepted change gets the next number, which is what the other
-- devices ask for. The lock makes a person's changes finish in the order of their numbers: without
-- it, a device could read number 10 before 9 was saved and never see 9.
create function public.accept_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;
  end if;
  new.seq := pg_catalog.nextval('public.change_seq');
  return new;
end;
$$;

revoke all on function public.accept_change() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['days', 'entries', 'terms', 'periods', 'settings'] loop
    execute format('create trigger accept_change before insert or update on public.%I
      for each row execute function public.accept_change()', t);
    execute format('create index on public.%I (user_id, seq)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy "read own" on public.%I for select to authenticated
      using (user_id = (select auth.uid()))', t);
    execute format('create policy "add own" on public.%I for insert to authenticated
      with check (user_id = (select auth.uid()))', t);
    execute format('create policy "change own" on public.%I for update to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

revoke all on sequence public.change_seq from anon, authenticated;

-- Deletes the account of whoever calls it. Everything they wrote goes with it.
create function public.delete_my_account() returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
