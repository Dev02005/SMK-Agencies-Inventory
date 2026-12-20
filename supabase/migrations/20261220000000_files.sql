-- Uploaded files (Personal › Documents, and the papers attached to insurance, warranties and chits), kept apart from
-- the records so they are fetched only when someone opens one, never on every request (src/lib/data/files.ts).
--
-- Locked like ska_records: no one can read or write the table directly, not even with the publishable key. Only the
-- three functions below can, and only with the app's data key (SKA_DATA_SECRET), checked by public.ska_key_ok from
-- 20261103000000_records.sql, which must be run first.

create table public.ska_files (
  id text primary key check (id ~ '^f-[a-z0-9-]{6,60}$'),
  name text not null check (char_length(name) between 1 and 200),
  type text not null check (char_length(type) between 1 and 100),
  size integer not null check (size > 0 and size <= 4194304),
  -- The file itself, base64.
  data text not null,
  created_at timestamptz not null default now()
);

alter table public.ska_files enable row level security;
revoke all on table public.ska_files from public, anon, authenticated;

-- Saves a file (or replaces one with the same id).
create function public.ska_file_put(p_key text, p_id text, p_name text, p_type text, p_size integer, p_data text)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not public.ska_key_ok(p_key) then
    raise exception 'wrong data key' using errcode = '28000';
  end if;
  insert into public.ska_files (id, name, type, size, data)
  values (p_id, p_name, p_type, p_size, p_data)
  on conflict (id) do update set name = excluded.name, type = excluded.type, size = excluded.size, data = excluded.data;
  return true;
end;
$$;

-- One file, or no row when there is none.
create function public.ska_file_get(p_key text, p_id text)
returns table (name text, type text, size integer, data text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.ska_key_ok(p_key) then
    raise exception 'wrong data key' using errcode = '28000';
  end if;
  return query select f.name, f.type, f.size, f.data from public.ska_files f where f.id = p_id;
end;
$$;

-- Deletes files by id; the answer is how many were there.
create function public.ska_file_delete(p_key text, p_ids text[])
returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  gone integer;
begin
  if not public.ska_key_ok(p_key) then
    raise exception 'wrong data key' using errcode = '28000';
  end if;
  delete from public.ska_files f where f.id = any (p_ids);
  get diagnostics gone = row_count;
  return gone;
end;
$$;

revoke all on function public.ska_file_put(text, text, text, text, integer, text), public.ska_file_get(text, text), public.ska_file_delete(text, text[]) from public, authenticated;
grant execute on function public.ska_file_put(text, text, text, text, integer, text), public.ska_file_get(text, text), public.ska_file_delete(text, text[]) to anon;
