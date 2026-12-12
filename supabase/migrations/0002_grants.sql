-- Table privileges for the Supabase API roles.
-- Newer Supabase projects do not grant these automatically. Row Level Security
-- (set up in 0001_init.sql) still restricts every user to her own rows.

grant usage on schema public to anon, authenticated;

-- signed-in users: full access, filtered by RLS policies
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.log_wear(uuid, date) to authenticated;

-- not signed in: only the public occasion list
grant select on public.occasions to anon;

-- tables created later in this schema get the same access for signed-in users
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
