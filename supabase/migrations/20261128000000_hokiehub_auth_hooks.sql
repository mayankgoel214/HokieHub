-- Two Supabase Auth hooks that make "only proven @vt.edu inboxes" true at the identity provider,
-- not only in the HokieHub API (decision 3). Same pattern in the real project once it exists.

-- 1. Refuse a sign-up unless the address is exactly local@vt.edu, before any code is emailed.
create or replace function public.hokiehub_before_user_created(event jsonb)
returns jsonb
language plpgsql
as $$
declare
  email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if email !~ '^[^@\s]+@vt\.edu$' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'HokieHub is only for Virginia Tech students. Use your @vt.edu email.'));
  end if;
  return '{}'::jsonb;
end;
$$;

-- 2. Stamp every access token with whether the email in it has been confirmed. amr only says how
--    someone signed in; this says the address itself was proven. The API refuses tokens without it.
create or replace function public.hokiehub_access_token(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb := event -> 'claims';
  confirmed boolean;
begin
  select u.email_confirmed_at is not null
         and lower(u.email) = lower(coalesce(claims ->> 'email', ''))
    into confirmed
    from auth.users u
   where u.id = (event ->> 'user_id')::uuid;
  claims := jsonb_set(claims, '{hh_email_confirmed}', to_jsonb(coalesce(confirmed, false)));
  return jsonb_build_object('claims', claims);
end;
$$;

-- Only Supabase Auth may call the hooks; nobody else, including signed-in users through the API.
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hokiehub_before_user_created(jsonb) to supabase_auth_admin;
grant execute on function public.hokiehub_access_token(jsonb) to supabase_auth_admin;
revoke execute on function public.hokiehub_before_user_created(jsonb) from authenticated, anon, public;
revoke execute on function public.hokiehub_access_token(jsonb) from authenticated, anon, public;
grant select on table auth.users to supabase_auth_admin;
