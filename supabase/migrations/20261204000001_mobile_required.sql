-- A mobile number is required on every account except city operations, so
-- responders and operations can call people back. Existing accounts without
-- one are asked for it the next time they save their profile.
create or replace function public.update_my_profile(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  v_name text := trim(coalesce(p ->> 'name', me.full_name));
  v_phone text := nullif(trim(coalesce(p ->> 'phone', '')), '');
  v_brgy text := nullif(trim(coalesce(p ->> 'barangay', me.barangay_id, '')), '');
  v_errors jsonb := '{}'::jsonb;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    v_errors := v_errors || '{"name": "Enter your name (2 to 120 characters)."}';
  end if;
  if v_phone is null and me.role <> 'city' then
    v_errors := v_errors || '{"phone": "Enter your mobile number."}';
  elsif v_phone is not null and v_phone !~ '^[0-9+() -]{7,20}$' then
    v_errors := v_errors || '{"phone": "Enter a valid mobile number."}';
  end if;
  if me.role = 'resident' and v_brgy is not null and not exists (select 1 from public.barangays b where b.id = v_brgy) then
    v_errors := v_errors || '{"barangay": "Choose your barangay."}';
  end if;
  if v_errors <> '{}'::jsonb then
    raise exception 'Some information is missing or invalid.' using errcode = '22023', detail = v_errors::text;
  end if;
  update public.profiles set
    full_name = v_name,
    phone = v_phone,
    barangay_id = case when me.role = 'resident' then v_brgy else barangay_id end
  where id = me.id;
  return public.get_my_profile();
end $$;
