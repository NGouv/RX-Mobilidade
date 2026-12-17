-- Replace the example address with the exact, confirmed Supabase Auth email.
do $$
declare
  target_email text := lower('admin@rxmobilidade.com.br');
  updated_users integer;
begin
  update auth.users
  set raw_app_meta_data =
    coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin')
  where lower(email) = target_email;

  get diagnostics updated_users = row_count;

  if updated_users <> 1 then
    raise exception 'Expected exactly one auth user for %, updated % rows.', target_email, updated_users;
  end if;
end;
$$;
