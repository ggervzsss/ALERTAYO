-- perform_incident_action returned public.get_incident(), which re-checks
-- visibility. After a response team resolves its own assignment it is no
-- longer "assigned", so that check failed and rolled the action back.
-- Build the returned detail with the access level the caller had when acting.

create function app_private.incident_detail(p_id uuid, me public.profiles, internal boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'incident', app_private.incident_json(i, internal),
    'events', coalesce((
      select jsonb_agg(app_private.event_json(e, me, internal) order by e.at, e.id)
      from public.incident_events e
      where e.incident_id = i.id and (internal or e.visibility = 'resident')
    ), '[]'::jsonb)
  )
  from public.incidents i where i.id = p_id
$$;
revoke all on function app_private.incident_detail(uuid, public.profiles, boolean) from public, anon;
grant execute on function app_private.incident_detail(uuid, public.profiles, boolean) to authenticated;

create or replace function public.get_incident(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  i public.incidents;
begin
  select * into i from public.incidents x where x.id = p_id;
  if not found or not app_private.can_view(i, me) then
    raise exception 'Report not found.' using errcode = 'P0002';
  end if;
  return app_private.incident_detail(i.id, me, app_private.sees_internal(i, me));
end $$;

create or replace function public.perform_incident_action(p_id uuid, p_action jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  i public.incidents;
  t text := p_action ->> 'type';
  v_staff boolean;
  v_responder boolean;
  v_allowed boolean;
  v_note text;
  v_value text;
  v_target public.profiles;
  v_current public.assignments;
begin
  select * into i from public.incidents x where x.id = p_id for update;
  if not found or not app_private.can_view(i, me) then
    raise exception 'Report not found.' using errcode = 'P0002';
  end if;
  v_staff := app_private.staff_covers(i, me);
  v_responder := app_private.is_assigned(i, me);

  v_allowed := case t
    when 'acknowledge' then v_staff and i.response = 'new'
    when 'set_verification' then v_staff and i.response <> 'resolved'
    when 'set_priority' then v_staff and i.response <> 'resolved'
    when 'assign' then v_staff and i.response in ('acknowledged', 'assigned', 'in_progress')
    when 'resolve' then (v_staff and i.response in ('acknowledged', 'assigned', 'in_progress'))
                     or (v_responder and i.response in ('assigned', 'in_progress'))
    when 'record_progress' then v_responder and i.response in ('assigned', 'in_progress')
    when 'add_note' then v_staff or v_responder
    else false
  end;
  if not v_allowed then
    if not (v_staff or v_responder) then
      raise exception 'You are not allowed to do that.' using errcode = '42501';
    end if;
    raise exception 'This action is not available while the report is "%".', app_private.response_label(i.response)
      using errcode = 'P0001';
  end if;

  case t
    when 'acknowledge' then
      update public.incidents set response = 'acknowledged', updated_at = now() where id = i.id;
      perform app_private.add_event(i.id, me, 'acknowledged', 'resident', null);
      v_note := app_private.optional_note(p_action ->> 'note');
      if v_note is not null then
        perform app_private.add_event(i.id, me, 'note', 'internal', v_note);
      end if;

    when 'set_verification' then
      v_value := p_action ->> 'value';
      if v_value is null or v_value not in ('unverified', 'verified', 'disputed') then
        raise exception 'Choose a verification status.' using errcode = 'P0001';
      end if;
      if v_value = i.verification then
        raise exception 'The report already has that verification status.' using errcode = 'P0001';
      end if;
      update public.incidents set verification = v_value, updated_at = now() where id = i.id;
      perform app_private.add_event(i.id, me, 'verification_changed', 'resident', null,
        jsonb_build_object('from', i.verification, 'to', v_value));
      v_note := app_private.optional_note(p_action ->> 'note');
      if v_note is not null then
        perform app_private.add_event(i.id, me, 'note', 'internal', v_note);
      end if;

    when 'set_priority' then
      v_value := p_action ->> 'value';
      if v_value is null or v_value not in ('unassessed', 'routine', 'urgent') then
        raise exception 'Choose a priority.' using errcode = 'P0001';
      end if;
      if v_value = i.priority then
        raise exception 'The report already has that priority.' using errcode = 'P0001';
      end if;
      update public.incidents set priority = v_value, updated_at = now() where id = i.id;
      perform app_private.add_event(i.id, me, 'priority_changed', 'internal',
        app_private.optional_note(p_action ->> 'note'), jsonb_build_object('from', i.priority, 'to', v_value));

    when 'assign' then
      begin
        select * into v_target from public.profiles p
        where p.id = (p_action ->> 'responderId')::uuid and p.role = 'responder' and p.is_active;
      exception when invalid_text_representation then
        v_target := null;
      end;
      if v_target.id is null then
        raise exception 'Select a response team to assign.' using errcode = 'P0001';
      end if;
      select * into v_current from public.assignments a where a.incident_id = i.id and a.ended_at is null;
      if v_current.responder_id = v_target.id then
        raise exception '% is already assigned.', v_target.full_name using errcode = 'P0001';
      end if;
      update public.assignments set ended_at = now(), end_reason = 'reassigned'
      where incident_id = i.id and ended_at is null;
      insert into public.assignments (incident_id, responder_id, responder_name, assigned_by_id, assigned_by_name, instructions)
      values (i.id, v_target.id, v_target.full_name, me.id, coalesce(me.title, me.full_name),
              app_private.optional_note(p_action ->> 'instructions'));
      update public.incidents set response = 'assigned', updated_at = now() where id = i.id;
      perform app_private.add_event(i.id, me, 'assigned', 'resident', null, jsonb_build_object(
        'responderId', v_target.id, 'responderName', v_target.full_name,
        'reassigned', case when v_current.id is not null then 'true' else 'false' end));

    when 'record_progress' then
      v_note := app_private.require_note(p_action ->> 'note', 3, 'A progress note');
      update public.incidents set response = 'in_progress', updated_at = now() where id = i.id;
      perform app_private.add_event(i.id, me, 'progress',
        case when coalesce((p_action ->> 'shareWithResident')::boolean, false) then 'resident' else 'internal' end, v_note);

    when 'add_note' then
      v_note := app_private.require_note(p_action ->> 'note', 3, 'A note');
      v_value := coalesce(p_action ->> 'visibility', 'internal');
      if v_value not in ('resident', 'internal') then
        raise exception 'Choose who can see the note.' using errcode = 'P0001';
      end if;
      update public.incidents set updated_at = now() where id = i.id;
      perform app_private.add_event(i.id, me, 'note', v_value, v_note);

    when 'resolve' then
      v_note := app_private.require_note(p_action ->> 'note', 5, 'A resolution note');
      update public.assignments set ended_at = now(), end_reason = 'resolved'
      where incident_id = i.id and ended_at is null;
      update public.incidents set response = 'resolved', updated_at = now() where id = i.id;
      perform app_private.add_event(i.id, me, 'resolved', 'resident', v_note);
  end case;

  return app_private.incident_detail(i.id, me, true);
end $$;

