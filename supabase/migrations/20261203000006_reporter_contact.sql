-- Staff and assigned teams see the reporting resident's name and mobile number
-- so they can follow up. Residents never receive this field for other people.

create or replace function app_private.incident_json(i public.incidents, internal boolean) returns jsonb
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
    'reporter', case when internal and i.owner_id is not null then (
      select jsonb_build_object('name', p.full_name, 'phone', p.phone) from public.profiles p where p.id = i.owner_id
    ) end,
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
