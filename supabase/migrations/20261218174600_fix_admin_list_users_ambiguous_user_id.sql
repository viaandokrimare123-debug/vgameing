create or replace function public.vg_admin_list_users()
returns table (
  user_id uuid,
  gamer_tag text,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  is_banned boolean,
  ban_reason text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  -- Qualify the admin table column: RETURNS TABLE creates an output variable
  -- named user_id, so an unqualified reference is ambiguous in PL/pgSQL.
  if not exists (
    select 1
    from public.vg_admins as admin_row
    where admin_row.user_id = auth.uid()
  ) then
    raise exception 'Not authorized';
  end if;

  return query
  select
    u.id as user_id,
    p.gamer_tag as gamer_tag,
    u.email as email,
    u.created_at as created_at,
    u.last_sign_in_at as last_sign_in_at,
    (b.user_id is not null) as is_banned,
    b.reason as ban_reason
  from auth.users as u
  left join public.vg_profiles as p on p.user_id = u.id
  left join public.vg_bans as b on b.user_id = u.id
  order by u.created_at asc;
end;
$function$;
