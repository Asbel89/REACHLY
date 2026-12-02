-- Reachly: Ordem de Serviço (OS) number
-- Each account gets a random, unique OS number at creation time for easy
-- location. Stored as text (numeric string) so leading zeros are preserved.
-- Run after 0001_init.sql. Idempotent where PostgreSQL allows it.

-- ---------------------------------------------------------------------------
-- Random 8-digit numeric OS number generator
-- ---------------------------------------------------------------------------
create or replace function public.gen_os_number()
returns text
language plpgsql
volatile
as $$
declare
  n text;
begin
  n := lpad((floor(random() * 100000000))::int::text, 8, '0');
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Add os_number column
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists os_number text;

-- Backfill existing rows with unique random numbers.
do $$
declare
  r record;
  v_os_number text;
begin
  for r in select id from public.profiles where os_number is null loop
    loop
      v_os_number := public.gen_os_number();
      exit when not exists (select 1 from public.profiles p where p.os_number = v_os_number);
    end loop;
    update public.profiles set os_number = v_os_number where id = r.id;
  end loop;
end;
$$;

-- Uniqueness + defaults + not null.
create unique index if not exists profiles_os_number_unique on public.profiles (os_number);
alter table public.profiles alter column os_number set default public.gen_os_number();
alter table public.profiles alter column os_number set not null;

-- ---------------------------------------------------------------------------
-- Auto-create profile on signup WITH a random OS number
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_os_number text;
  attempts integer := 0;
begin
  loop
    attempts := attempts + 1;
    v_os_number := public.gen_os_number();
    begin
      insert into public.profiles (id, full_name, email, locale, profile_status, os_number)
      values (
        new.id,
        coalesce(
          nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
          split_part(coalesce(new.email, ''), '@', 1)
        ),
        coalesce(new.email, ''),
        'pt',
        'draft',
        v_os_number
      )
      on conflict (id) do nothing;
      exit;
    exception when unique_violation then
      if attempts >= 10 then
        raise;
      end if;
    end;
  end loop;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
