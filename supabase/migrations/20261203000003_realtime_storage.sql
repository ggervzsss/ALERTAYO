-- Live updates and photo storage.
--
-- Realtime: database triggers broadcast a tiny "something changed" message
-- (table name only, never record contents) on private channels. The app then
-- re-reads data through the API functions, which apply the role rules.
--   public          advisories, evacuation centers, public map
--   city            every incident change
--   brgy:<id>       incident changes in that barangay
--   user:<uid>      changes to a resident's own reports / a team's assignments

create function app_private.can_receive_topic(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_topic = 'public' then true
    when p_topic = 'user:' || auth.uid()::text then true
    when p_topic = 'city' then exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'city' and p.is_active)
    when p_topic like 'brgy:%' then exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'barangay' and p.is_active and 'brgy:' || p.barangay_id = p_topic)
    else false
  end
$$;
grant execute on function app_private.can_receive_topic(text) to authenticated;

create policy "Signed-in users receive their ALERTAYO topics"
  on realtime.messages for select to authenticated
  using (app_private.can_receive_topic((select realtime.topic())));

create function app_private.broadcast(p_topic text, p_table text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('table', p_table), 'change', p_topic, true);
exception when others then
  -- Live updates are best-effort; never block the change itself.
  null;
end $$;

create function app_private.on_incident_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r record;
begin
  perform app_private.broadcast('city', 'incidents');
  perform app_private.broadcast('brgy:' || new.barangay_id, 'incidents');
  if tg_op = 'UPDATE' and old.barangay_id <> new.barangay_id then
    perform app_private.broadcast('brgy:' || old.barangay_id, 'incidents');
  end if;
  if new.owner_id is not null then
    perform app_private.broadcast('user:' || new.owner_id, 'incidents');
  end if;
  if new.entered_by_id is not null and new.entered_by_id is distinct from new.owner_id then
    perform app_private.broadcast('user:' || new.entered_by_id, 'incidents');
  end if;
  for r in select distinct a.responder_id from public.assignments a
           where a.incident_id = new.id and a.ended_at is null and a.responder_id is not null loop
    perform app_private.broadcast('user:' || r.responder_id, 'incidents');
  end loop;
  if new.verification = 'verified' or (tg_op = 'UPDATE' and old.verification = 'verified') then
    perform app_private.broadcast('public', 'incidents');
  end if;
  return null;
end $$;

create trigger incidents_broadcast
  after insert or update on public.incidents
  for each row execute function app_private.on_incident_change();

create function app_private.on_assignment_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.responder_id is not null then
    perform app_private.broadcast('user:' || new.responder_id, 'incidents');
  end if;
  return null;
end $$;

create trigger assignments_broadcast
  after insert or update on public.assignments
  for each row execute function app_private.on_assignment_change();

create function app_private.on_public_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.broadcast('public', tg_table_name);
  return null;
end $$;

create trigger advisories_broadcast
  after insert or update on public.advisories
  for each row execute function app_private.on_public_change();

create trigger centers_broadcast
  after insert or update on public.evacuation_centers
  for each row execute function app_private.on_public_change();

revoke execute on function app_private.broadcast(text, text) from authenticated;
revoke execute on function app_private.on_incident_change() from public, anon, authenticated;
revoke execute on function app_private.on_assignment_change() from public, anon, authenticated;
revoke execute on function app_private.on_public_change() from public, anon, authenticated;

-- ---------------------------------------------------------------- photos

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('incident-photos', 'incident-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Photos live at "<client submission id>/<file name>".
create function app_private.can_upload_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.incidents i
    where i.client_submission_id = split_part(p_name, '/', 1)
      and i.entered_by_id = auth.uid()
      and i.photo_status = 'pending_upload'
  )
$$;

create function app_private.can_view_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.incidents i, public.profiles me
    where i.client_submission_id = split_part(p_name, '/', 1)
      and me.id = auth.uid() and me.is_active
      and (i.entered_by_id = me.id or app_private.can_view(i, me))
  )
$$;
grant execute on function app_private.can_upload_photo(text) to authenticated;
grant execute on function app_private.can_view_photo(text) to authenticated;

create policy "Reporters upload photos for their own reports"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'incident-photos' and app_private.can_upload_photo(name));

create policy "Authorized users view report photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'incident-photos' and app_private.can_view_photo(name));
