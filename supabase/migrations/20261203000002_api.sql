-- ALERTAYO API: SECURITY DEFINER functions called by the app through RPC.
--
-- Each function identifies the caller with auth.uid(), loads their profile,
-- and applies the same role and workflow rules as src/lib/domain (permissions.ts,
-- workflow.ts, validation.ts). Errors use these SQLSTATEs so the app can map them:
--   28000 not signed in · 42501 not allowed · P0002 not found
--   22023 invalid input (DETAIL holds a JSON object of field errors) · P0001 workflow rule

-- ---------------------------------------------------------------- helpers

create function app_private.iso(t timestamptz) returns text
language sql immutable set search_path = '' as $$
  select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

create function app_private.require_me() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles;
begin
  if auth.uid() is null then
    raise exception 'Please sign in to continue.' using errcode = '28000';
  end if;
  select * into me from public.profiles p where p.id = auth.uid();
  if not found or not me.is_active then
    raise exception 'This account is not active.' using errcode = '42501';
  end if;
  return me;
end $$;

create function app_private.is_staff(me public.profiles) returns boolean
language sql immutable set search_path = '' as $$
  select me.role in ('barangay', 'city')
$$;

create function app_private.staff_covers(i public.incidents, me public.profiles) returns boolean
language sql stable set search_path = '' as $$
  select me.role = 'city' or (me.role = 'barangay' and me.barangay_id = i.barangay_id)
$$;

create function app_private.is_assigned(i public.incidents, me public.profiles) returns boolean
language sql stable security definer set search_path = '' as $$
  select me.role = 'responder' and exists (
    select 1 from public.assignments a
    where a.incident_id = i.id and a.responder_id = me.id and a.ended_at is null
  )
$$;

create function app_private.can_view(i public.incidents, me public.profiles) returns boolean
language sql stable security definer set search_path = '' as $$
  select case me.role
    when 'resident' then i.owner_id = me.id
    when 'responder' then app_private.is_assigned(i, me)
    else app_private.staff_covers(i, me)
  end
$$;

create function app_private.sees_internal(i public.incidents, me public.profiles) returns boolean
language sql stable security definer set search_path = '' as $$
  select app_private.staff_covers(i, me) or app_private.is_assigned(i, me)
$$;

create function app_private.role_display(role text) returns text
language sql immutable set search_path = '' as $$
  select case role
    when 'barangay' then 'Barangay operations'
    when 'city' then 'City operations'
    when 'responder' then 'Response team'
    else 'ALERTAYO'
  end
$$;

create function app_private.incident_json(i public.incidents, internal boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', i.id,
    'referenceNo', i.reference_no,
    'clientSubmissionId', i.client_submission_id,
    'ownerId', i.owner_id,
    'source', i.source,
    'enteredById', case when internal then i.entered_by_id end,
    'enteredByName', case when internal then i.entered_by_name else 'Operations' end,
    'assistedPersonAlias', i.assisted_person_alias,
    'category', i.category,
    'description', i.description,
    'barangay', i.barangay_id,
    'locationText', i.location_text,
    'pin', i.pin,
    'needsAssistance', i.needs_assistance,
    'assistanceDetails', i.assistance_details,
    'photo', case i.photo_status
      when 'none' then jsonb_build_object('status', 'none')
      when 'pending_upload' then jsonb_build_object('status', 'pending_upload', 'name', coalesce(i.photo_name, 'photo'))
      else jsonb_build_object('status', 'received', 'name', i.photo_name, 'type', i.photo_type,
                              'size', i.photo_size, 'path', i.photo_path)
    end,
    'verification', i.verification,
    'response', i.response,
    'priority', case when internal then i.priority else 'unassessed' end,
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'responderId', a.responder_id,
        'responderName', case when internal then a.responder_name else 'Response team' end,
        'assignedById', case when internal then a.assigned_by_id end,
        'assignedByName', case when internal then a.assigned_by_name else 'Operations' end,
        'assignedAt', app_private.iso(a.assigned_at),
        'instructions', case when internal then a.instructions end,
        'endedAt', app_private.iso(a.ended_at),
        'endReason', a.end_reason
      ) order by a.assigned_at)
      from public.assignments a where a.incident_id = i.id
    ), '[]'::jsonb),
    'reportedAt', app_private.iso(i.reported_at),
    'receivedAt', app_private.iso(i.received_at),
    'updatedAt', app_private.iso(i.updated_at)
  )
$$;

create function app_private.event_json(e public.incident_events, me public.profiles, internal boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id,
    'incidentId', e.incident_id,
    'at', app_private.iso(e.at),
    'actorId', case when internal or e.actor_id = me.id then e.actor_id end,
    'actorName', case
      when internal then e.actor_name
      when e.actor_id = me.id then 'You'
      else app_private.role_display(e.actor_role)
    end,
    'actorRole', e.actor_role,
    'type', e.type,
    'note', e.note,
    'visibility', e.visibility,
    'data', case when not internal and e.type = 'assigned' then '{}'::jsonb else e.data end
  )
$$;

create function app_private.add_event(
  p_incident uuid, me public.profiles, p_type text, p_visibility text, p_note text, p_data jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = '' as $$
  insert into public.incident_events (incident_id, actor_id, actor_name, actor_role, type, note, visibility, data)
  values (p_incident, me.id, coalesce(me.title, me.full_name), me.role, p_type, p_note, p_visibility, coalesce(p_data, '{}'::jsonb));
$$;

create function app_private.require_note(p_note text, p_min int, p_label text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  v text := trim(coalesce(p_note, ''));
begin
  if char_length(v) < p_min then
    raise exception '% is required (at least % characters).', p_label, p_min using errcode = 'P0001';
  end if;
  if char_length(v) > 1000 then
    raise exception '% must be under 1000 characters.', p_label using errcode = 'P0001';
  end if;
  return v;
end $$;

create function app_private.optional_note(p_note text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  v text := trim(coalesce(p_note, ''));
begin
  if char_length(v) > 1000 then
    raise exception 'Notes must be under 1000 characters.' using errcode = 'P0001';
  end if;
  return nullif(v, '');
end $$;

create function app_private.response_label(r text) returns text
language sql immutable set search_path = '' as $$
  select case r when 'new' then 'New' when 'acknowledged' then 'Acknowledged' when 'assigned' then 'Assigned'
                when 'in_progress' then 'In progress' else 'Resolved' end
$$;

-- ---------------------------------------------------------------- profile

create function public.get_my_profile() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
begin
  return jsonb_build_object(
    'id', me.id, 'role', me.role, 'name', me.full_name,
    'title', coalesce(me.title, case me.role when 'resident' then 'Resident' end),
    'barangay', me.barangay_id, 'phone', me.phone,
    'email', (select u.email from auth.users u where u.id = me.id)
  );
end $$;

create function public.update_my_profile(p jsonb) returns jsonb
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
  if v_phone is not null and v_phone !~ '^[0-9+() -]{7,20}$' then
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

-- ---------------------------------------------------------------- incidents

create function public.list_incidents() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
begin
  return coalesce((
    select jsonb_agg(app_private.incident_json(i, app_private.sees_internal(i, me)) order by i.updated_at desc)
    from public.incidents i
    where app_private.can_view(i, me)
  ), '[]'::jsonb);
end $$;

create function public.get_incident(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  i public.incidents;
  internal boolean;
begin
  select * into i from public.incidents x where x.id = p_id;
  if not found or not app_private.can_view(i, me) then
    raise exception 'Report not found.' using errcode = 'P0002';
  end if;
  internal := app_private.sees_internal(i, me);
  return jsonb_build_object(
    'incident', app_private.incident_json(i, internal),
    'events', coalesce((
      select jsonb_agg(app_private.event_json(e, me, internal) order by e.at, e.id)
      from public.incident_events e
      where e.incident_id = i.id and (internal or e.visibility = 'resident')
    ), '[]'::jsonb)
  );
end $$;

create function public.find_incident_by_client_id(p_client_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  i public.incidents;
begin
  select * into i from public.incidents x where x.client_submission_id = p_client_id;
  if not found or not (i.entered_by_id = me.id or app_private.can_view(i, me)) then
    return null;
  end if;
  return app_private.incident_json(i, app_private.sees_internal(i, me));
end $$;

create function public.submit_report(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  v_in jsonb := coalesce(p -> 'input', '{}'::jsonb);
  v_client text := trim(coalesce(p ->> 'clientId', ''));
  v_source text := p ->> 'source';
  v_errors jsonb := '{}'::jsonb;
  v_category text := v_in ->> 'category';
  v_desc text := trim(coalesce(v_in ->> 'description', ''));
  v_brgy text := v_in ->> 'barangay';
  v_loc text := trim(coalesce(v_in ->> 'locationText', ''));
  v_assist text := trim(coalesce(v_in ->> 'assistanceDetails', ''));
  v_alias text := trim(coalesce(v_in ->> 'assistedPersonAlias', ''));
  v_pin jsonb := v_in -> 'pin';
  v_reported timestamptz;
  v_existing public.incidents;
  v_inc public.incidents;
begin
  if char_length(v_client) < 8 or char_length(v_client) > 80 then
    raise exception 'Invalid submission ID.' using errcode = '22023', detail = '{}';
  end if;

  if me.role = 'resident' then
    if v_source is distinct from 'resident_app' then
      raise exception 'Residents submit reports from the app.' using errcode = '42501';
    end if;
  elsif app_private.is_staff(me) then
    if v_source is distinct from 'assistance_desk' then
      raise exception 'Staff enter reports through the assistance desk.' using errcode = '42501';
    end if;
  else
    raise exception 'Response team accounts cannot submit reports.' using errcode = '42501';
  end if;

  -- Idempotency: a retried submission returns the original report.
  select * into v_existing from public.incidents x where x.client_submission_id = v_client;
  if found then
    if v_existing.entered_by_id is distinct from me.id then
      raise exception 'This submission ID is already in use.' using errcode = '42501';
    end if;
    return jsonb_build_object(
      'incident', app_private.incident_json(v_existing, app_private.sees_internal(v_existing, me)),
      'alreadyReceived', true
    );
  end if;

  if v_category is null or v_category not in ('flooding', 'blocked_road', 'damaged_infrastructure', 'assistance_request') then
    v_errors := v_errors || '{"category": "Choose what kind of incident this is."}';
  end if;
  if char_length(v_desc) = 0 then
    v_errors := v_errors || '{"description": "Describe what is happening."}';
  elsif char_length(v_desc) < 10 then
    v_errors := v_errors || '{"description": "Add a little more detail (at least 10 characters)."}';
  elsif char_length(v_desc) > 1000 then
    v_errors := v_errors || '{"description": "Keep the description under 1000 characters."}';
  end if;
  if v_brgy is null or not exists (select 1 from public.barangays b where b.id = v_brgy) then
    v_errors := v_errors || '{"barangay": "Choose the barangay."}';
  elsif me.role = 'barangay' and me.barangay_id <> v_brgy then
    v_errors := v_errors || '{"barangay": "You can only enter reports for your own barangay."}';
  end if;
  if char_length(v_loc) < 3 then
    v_errors := v_errors || '{"locationText": "Enter a street, landmark, or nearby place."}';
  elsif char_length(v_loc) > 200 then
    v_errors := v_errors || '{"locationText": "Keep the location under 200 characters."}';
  end if;
  if v_pin is not null and jsonb_typeof(v_pin) <> 'null' then
    if jsonb_typeof(v_pin -> 'lat') <> 'number' or jsonb_typeof(v_pin -> 'lng') <> 'number'
       or abs((v_pin ->> 'lat')::float8) > 90 or abs((v_pin ->> 'lng')::float8) > 180 then
      v_errors := v_errors || '{"pin": "The map pin is not a valid location. Remove it or place it again."}';
    end if;
  else
    v_pin := null;
  end if;
  if jsonb_typeof(v_in -> 'needsAssistance') is distinct from 'boolean' then
    v_errors := v_errors || '{"needsAssistance": "Tell us whether assistance is needed."}';
  end if;
  if char_length(v_assist) > 300 then
    v_errors := v_errors || '{"assistanceDetails": "Keep this under 300 characters."}';
  end if;
  if v_source = 'assistance_desk' then
    if char_length(v_alias) = 0 then
      v_errors := v_errors || '{"assistedPersonAlias": "Enter initials or an alias for the person being assisted."}';
    elsif char_length(v_alias) > 60 then
      v_errors := v_errors || '{"assistedPersonAlias": "Keep this under 60 characters."}';
    end if;
  end if;
  if v_errors <> '{}'::jsonb then
    raise exception 'Some information is missing or invalid.' using errcode = '22023', detail = v_errors::text;
  end if;

  begin
    v_reported := least(coalesce((p ->> 'reportedAt')::timestamptz, now()), now());
  exception when others then
    v_reported := now();
  end;

  begin
    insert into public.incidents (
      reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name,
      assisted_person_alias, category, description, barangay_id, location_text, pin,
      needs_assistance, assistance_details, photo_status, photo_name, reported_at
    ) values (
      'AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'),
      v_client,
      case when me.role = 'resident' then me.id end,
      v_source, me.id, coalesce(me.title, me.full_name),
      case when v_source = 'assistance_desk' then v_alias end,
      v_category, v_desc, v_brgy, v_loc, v_pin,
      (v_in ->> 'needsAssistance')::boolean,
      case when (v_in ->> 'needsAssistance')::boolean then v_assist else '' end,
      case when coalesce((p ->> 'hasPhoto')::boolean, false) then 'pending_upload' else 'none' end,
      nullif(left(coalesce(p ->> 'photoName', ''), 200), ''),
      v_reported
    ) returning * into v_inc;
  exception when unique_violation then
    -- A concurrent retry inserted it first.
    select * into v_existing from public.incidents x where x.client_submission_id = v_client;
    return jsonb_build_object(
      'incident', app_private.incident_json(v_existing, app_private.sees_internal(v_existing, me)),
      'alreadyReceived', true
    );
  end;

  perform app_private.add_event(v_inc.id, me, 'received', 'resident', null);
  return jsonb_build_object(
    'incident', app_private.incident_json(v_inc, app_private.sees_internal(v_inc, me)),
    'alreadyReceived', false
  );
end $$;

create function public.attach_photo(p_client_id text, p_path text, p_name text, p_type text, p_size integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  i public.incidents;
begin
  select * into i from public.incidents x where x.client_submission_id = p_client_id for update;
  if not found or i.entered_by_id is distinct from me.id then
    raise exception 'Report not found.' using errcode = 'P0002';
  end if;
  if i.photo_status = 'received' then
    return app_private.incident_json(i, app_private.sees_internal(i, me));
  end if;
  if p_path is null or left(p_path, char_length(p_client_id) + 1) <> p_client_id || '/' then
    raise exception 'Invalid photo path.' using errcode = '22023', detail = '{}';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'incident-photos' and o.name = p_path) then
    raise exception 'The photo upload did not finish. Try again.' using errcode = 'P0001';
  end if;
  update public.incidents set
    photo_status = 'received', photo_path = p_path, photo_name = left(coalesce(p_name, 'photo'), 200),
    photo_type = p_type, photo_size = p_size, updated_at = now()
  where id = i.id
  returning * into i;
  perform app_private.add_event(i.id, me, 'photo_received', 'resident', null);
  return app_private.incident_json(i, app_private.sees_internal(i, me));
end $$;

create function public.list_responders() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
begin
  if not app_private.is_staff(me) then
    raise exception 'You are not allowed to do that.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'role', p.role, 'name', p.full_name, 'title', coalesce(p.title, 'Response team'),
      'barangay', p.barangay_id,
      'activeAssignments', (select count(*) from public.assignments a where a.responder_id = p.id and a.ended_at is null)
    ) order by p.full_name)
    from public.profiles p where p.role = 'responder' and p.is_active
  ), '[]'::jsonb);
end $$;

create function public.perform_incident_action(p_id uuid, p_action jsonb) returns jsonb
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

  return public.get_incident(i.id);
end $$;

-- ---------------------------------------------------------------- public map

create function public.list_public_incidents() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app_private.require_me();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'publicId', 'pub-' || substr(md5(i.id::text), 1, 10),
      'category', i.category,
      'barangay', i.barangay_id,
      'approxArea', jsonb_build_object(
        'lat', round((floor(coalesce((i.pin ->> 'lat')::float8, b.lat) / 0.01) * 0.01 + 0.005)::numeric, 4),
        'lng', round((floor(coalesce((i.pin ->> 'lng')::float8, b.lng) / 0.01) * 0.01 + 0.005)::numeric, 4)
      ),
      'status', case when i.response = 'resolved' then 'resolved' else 'being_addressed' end,
      'updatedAt', app_private.iso(i.updated_at)
    ) order by i.updated_at desc)
    from public.incidents i
    join public.barangays b on b.id = i.barangay_id
    where i.verification = 'verified' and i.updated_at > now() - interval '30 days'
  ), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- advisories

create function app_private.advisory_json(a public.advisories) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'title', a.title, 'message', a.message, 'level', a.level,
    'affectedAreas', to_jsonb(a.affected_areas), 'sourceLabel', a.source_label,
    'recommendedActions', to_jsonb(a.recommended_actions),
    'issuedAt', app_private.iso(a.issued_at), 'updatedAt', app_private.iso(a.updated_at),
    'status', a.status, 'supersedesId', a.supersedes_id, 'supersededById', a.superseded_by_id,
    'changeSummary', a.change_summary, 'createdById', a.created_by_id, 'createdByName', a.created_by_name
  )
$$;

create function public.list_advisories() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app_private.require_me();
  return coalesce((
    select jsonb_agg(app_private.advisory_json(a) order by (a.status = 'active') desc, a.issued_at desc)
    from public.advisories a
  ), '[]'::jsonb);
end $$;

create function public.get_advisory(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  a public.advisories;
begin
  perform app_private.require_me();
  select * into a from public.advisories x where x.id = p_id;
  if not found then
    return null;
  end if;
  return app_private.advisory_json(a);
end $$;

create function app_private.validate_advisory(p jsonb, is_update boolean) returns void
language plpgsql immutable set search_path = '' as $$
declare
  v_errors jsonb := '{}'::jsonb;
  v_title text := trim(coalesce(p ->> 'title', ''));
  v_message text := trim(coalesce(p ->> 'message', ''));
begin
  if char_length(v_title) < 5 then
    v_errors := v_errors || '{"title": "Enter a title (at least 5 characters)."}';
  elsif char_length(v_title) > 140 then
    v_errors := v_errors || '{"title": "Keep the title under 140 characters."}';
  end if;
  if char_length(v_message) < 10 then
    v_errors := v_errors || '{"message": "Enter the advisory message (at least 10 characters)."}';
  elsif char_length(v_message) > 2000 then
    v_errors := v_errors || '{"message": "Keep the message under 2000 characters."}';
  end if;
  if coalesce(p ->> 'level', '') not in ('information', 'caution', 'warning', 'urgent') then
    v_errors := v_errors || '{"level": "Choose a level."}';
  end if;
  if jsonb_typeof(p -> 'affectedAreas') <> 'array' or jsonb_array_length(p -> 'affectedAreas') = 0 then
    v_errors := v_errors || '{"affectedAreas": "Choose at least one affected area."}';
  end if;
  if is_update and char_length(trim(coalesce(p ->> 'changeSummary', ''))) < 5 then
    v_errors := v_errors || '{"changeSummary": "Explain what changed (at least 5 characters)."}';
  end if;
  if v_errors <> '{}'::jsonb then
    raise exception 'Some information is missing or invalid.' using errcode = '22023', detail = v_errors::text;
  end if;
end $$;

create function app_private.text_array(p jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array(
    select trim(x) from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) x
    where trim(x) <> ''
  ), '{}')
$$;

create function public.publish_advisory(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  a public.advisories;
begin
  if me.role <> 'city' then
    raise exception 'Only city operations can publish advisories.' using errcode = '42501';
  end if;
  perform app_private.validate_advisory(p, false);
  insert into public.advisories (title, message, level, affected_areas, source_label, recommended_actions, created_by_id, created_by_name)
  values (trim(p ->> 'title'), trim(p ->> 'message'), p ->> 'level', app_private.text_array(p -> 'affectedAreas'),
          coalesce(me.title, me.full_name), app_private.text_array(p -> 'recommendedActions'), me.id, me.full_name)
  returning * into a;
  return app_private.advisory_json(a);
end $$;

create function public.issue_advisory_update(p_original uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  o public.advisories;
  a public.advisories;
begin
  if me.role <> 'city' then
    raise exception 'Only city operations can update advisories.' using errcode = '42501';
  end if;
  select * into o from public.advisories x where x.id = p_original for update;
  if not found then
    raise exception 'Advisory not found.' using errcode = 'P0002';
  end if;
  if o.status <> 'active' then
    raise exception 'This advisory has already been replaced by a newer update.' using errcode = 'P0001';
  end if;
  perform app_private.validate_advisory(p, true);
  insert into public.advisories (title, message, level, affected_areas, source_label, recommended_actions,
                                 supersedes_id, change_summary, created_by_id, created_by_name)
  values (trim(p ->> 'title'), trim(p ->> 'message'), p ->> 'level', app_private.text_array(p -> 'affectedAreas'),
          coalesce(me.title, me.full_name), app_private.text_array(p -> 'recommendedActions'),
          o.id, trim(p ->> 'changeSummary'), me.id, me.full_name)
  returning * into a;
  update public.advisories set status = 'superseded', superseded_by_id = a.id, updated_at = now() where id = o.id;
  return app_private.advisory_json(a);
end $$;

-- ---------------------------------------------------------------- evacuation centers

create function app_private.center_json(c public.evacuation_centers) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'name', c.name, 'barangay', c.barangay_id, 'addressLabel', c.address_label,
    'location', jsonb_build_object('lat', c.lat, 'lng', c.lng),
    'capacity', c.capacity, 'occupancy', c.occupancy, 'status', c.status,
    'resources', c.resources, 'needs', to_jsonb(c.needs), 'notes', c.notes,
    'updatedAt', app_private.iso(c.updated_at), 'updatedById', c.updated_by_id, 'updatedByName', c.updated_by_name
  )
$$;

create function public.list_centers() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app_private.require_me();
  return coalesce((
    select jsonb_agg(app_private.center_json(c) order by c.name) from public.evacuation_centers c
  ), '[]'::jsonb);
end $$;

create function public.update_center(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
  c public.evacuation_centers;
  v_errors jsonb := '{}'::jsonb;
  v_capacity int;
  v_occupancy int;
  v_resources jsonb := coalesce(p -> 'resources', '[]'::jsonb);
  r jsonb;
begin
  select * into c from public.evacuation_centers x where x.id = p_id for update;
  if not found then
    raise exception 'Evacuation center not found.' using errcode = 'P0002';
  end if;
  if not (me.role = 'city' or (me.role = 'barangay' and me.barangay_id = c.barangay_id)) then
    raise exception 'You can only update evacuation centers in your area.' using errcode = '42501';
  end if;

  if jsonb_typeof(p -> 'capacity') <> 'number' or (p ->> 'capacity')::numeric < 0
     or (p ->> 'capacity')::numeric <> trunc((p ->> 'capacity')::numeric) then
    v_errors := v_errors || '{"capacity": "Capacity must be a whole number, 0 or more."}';
  end if;
  if jsonb_typeof(p -> 'occupancy') <> 'number' or (p ->> 'occupancy')::numeric < 0
     or (p ->> 'occupancy')::numeric <> trunc((p ->> 'occupancy')::numeric) then
    v_errors := v_errors || '{"occupancy": "Occupancy must be a whole number, 0 or more."}';
  end if;
  if v_errors = '{}'::jsonb then
    v_capacity := (p ->> 'capacity')::int;
    v_occupancy := (p ->> 'occupancy')::int;
    if v_occupancy > v_capacity then
      v_errors := v_errors || '{"occupancy": "Occupancy cannot be more than capacity."}';
    end if;
  end if;
  if coalesce(p ->> 'status', '') not in ('open', 'full', 'standby', 'closed') then
    v_errors := v_errors || '{"status": "Choose a status."}';
  end if;
  if jsonb_typeof(v_resources) <> 'array' then
    v_errors := v_errors || '{"resources": "Supplies are invalid."}';
  else
    for r in select * from jsonb_array_elements(v_resources) loop
      if trim(coalesce(r ->> 'name', '')) = '' or jsonb_typeof(r -> 'quantity') <> 'number'
         or (r ->> 'quantity')::numeric < 0 then
        v_errors := v_errors || '{"resources": "Each supply needs a name and a quantity of 0 or more."}';
      end if;
    end loop;
  end if;
  if char_length(coalesce(p ->> 'notes', '')) > 500 then
    v_errors := v_errors || '{"notes": "Keep notes under 500 characters."}';
  end if;
  if v_errors <> '{}'::jsonb then
    raise exception 'Some information is missing or invalid.' using errcode = '22023', detail = v_errors::text;
  end if;

  update public.evacuation_centers set
    capacity = v_capacity, occupancy = v_occupancy, status = p ->> 'status',
    resources = v_resources, needs = app_private.text_array(p -> 'needs'),
    notes = trim(coalesce(p ->> 'notes', '')), updated_at = now(),
    updated_by_id = me.id, updated_by_name = coalesce(me.title, me.full_name)
  where id = c.id
  returning * into c;
  return app_private.center_json(c);
end $$;

-- ---------------------------------------------------------------- accounts (city)

create function public.list_staff() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
begin
  if me.role <> 'city' then
    raise exception 'Only city operations can manage accounts.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'role', p.role, 'name', p.full_name, 'title', p.title, 'barangay', p.barangay_id,
      'email', u.email, 'isActive', p.is_active, 'createdAt', app_private.iso(p.created_at),
      'lastSignInAt', app_private.iso(u.last_sign_in_at)
    ) order by p.role, p.full_name)
    from public.profiles p join auth.users u on u.id = p.id
    where p.role <> 'resident'
  ), '[]'::jsonb);
end $$;

create function public.set_staff_active(p_id uuid, p_active boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles := app_private.require_me();
begin
  if me.role <> 'city' then
    raise exception 'Only city operations can manage accounts.' using errcode = '42501';
  end if;
  if p_id = me.id then
    raise exception 'You cannot deactivate your own account.' using errcode = 'P0001';
  end if;
  update public.profiles set is_active = p_active where id = p_id and role <> 'resident';
  if not found then
    raise exception 'Account not found.' using errcode = 'P0002';
  end if;
  return public.list_staff();
end $$;

-- ---------------------------------------------------------------- privileges

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig, n.nspname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app_private')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- The trigger function only runs from the auth.users trigger.
revoke execute on function app_private.handle_new_user() from authenticated;
