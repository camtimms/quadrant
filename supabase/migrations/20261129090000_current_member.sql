-- ---------------------------------------------------------------------------
-- current_member(): the member check in one round trip (NFR28, design
-- 29.3.2, task T53)
-- ---------------------------------------------------------------------------
-- Every signed-in page used to ask the database two things, one after the
-- other: "is this visitor on the invite list?" (is_current_user_member) and
-- then "what is their profile?" (a select on profiles). Each question is a
-- trip from Vercel to Supabase and back. This answers both in one.
--
-- It always returns exactly one row, for whoever is calling (auth.uid()):
--   is_member        true if their email is on the invite list right now
--   display_name     their chosen name, or null (no profile yet, or not a
--   picture_source   member); the app supplies the defaults
--   picture_version
--
-- "security invoker": the function runs with the CALLER's rights, so the
-- profiles table's own row-level-security policies still apply inside it.
-- (The design first said "security definer", which would run with the
-- owner's rights and step around those policies; nothing here needs that,
-- because private.is_member() is already a definer function of its own.)
-- The "and private.is_member()" in the join is a second lock: even if a
-- policy were loosened one day, a non-member still gets no profile back.
create function public.current_member()
returns table (
  is_member boolean,
  display_name text,
  picture_source text,
  picture_version integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    private.is_member(),
    p.display_name,
    p.picture_source,
    p.picture_version
  -- A one-row starting point, so there is always exactly one row: a left
  -- join keeps it even when there is no matching profile.
  from (select 1) as one
  left join public.profiles as p
    on p.id = auth.uid() and private.is_member();
$$;

-- Only signed-in users may call it, as with is_current_user_member.
revoke all on function public.current_member() from public, anon;
grant execute on function public.current_member() to authenticated;
