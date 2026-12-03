-- ALERTAYO starter records: evacuation centers, advisories and recent reports.
-- Run after the staff and resident accounts exist (they are created through
-- the accounts edge function). Safe to re-run: it clears these tables first.

do $$
declare
  v_city uuid := (select id from auth.users where email = 'operations@alert-tayo.vercel.app');
  v_landayan uuid := (select id from auth.users where email = 'brgy.landayan@alert-tayo.vercel.app');
  v_poblacion uuid := (select id from auth.users where email = 'brgy.poblacion@alert-tayo.vercel.app');
  v_pacita uuid := (select id from auth.users where email = 'brgy.pacita1@alert-tayo.vercel.app');
  v_alpha uuid := (select id from auth.users where email = 'team.alpha@alert-tayo.vercel.app');
  v_bravo uuid := (select id from auth.users where email = 'team.bravo@alert-tayo.vercel.app');
  v_ana uuid := (select id from auth.users where email = 'ana.delacruz@alert-tayo.vercel.app');
  v_ben uuid := (select id from auth.users where email = 'ben.santos@alert-tayo.vercel.app');
  v_carla uuid := (select id from auth.users where email = 'carla.mendoza@alert-tayo.vercel.app');
  v_rodel uuid := (select id from auth.users where email = 'rodel.villanueva@alert-tayo.vercel.app');
  v_inc uuid;
  v_adv uuid;
  v_t timestamptz;

begin
  if v_city is null or v_ana is null then
    raise exception 'Create the accounts first.';
  end if;

  delete from public.incident_events;
  delete from public.assignments;
  delete from public.incidents;
  update public.advisories set supersedes_id = null, superseded_by_id = null;
  delete from public.advisories;
  delete from public.evacuation_centers;
  perform setval('public.incident_ref_seq', 1, false);

  -- ------------------------------------------------------------ evacuation centers
  insert into public.evacuation_centers
    (name, barangay_id, address_label, lat, lng, capacity, occupancy, status, resources, needs, notes, updated_at, updated_by_id, updated_by_name)
  values
    ('Landayan Covered Court', 'landayan', 'Beside Landayan Barangay Hall', 14.35295, 121.06655, 150, 18, 'open',
     '[{"id":"r1","name":"Drinking water","quantity":120,"unit":"gallons","level":"adequate"},{"id":"r2","name":"Sleeping mats","quantity":40,"unit":"pcs","level":"adequate"},{"id":"r3","name":"Hygiene kits","quantity":12,"unit":"kits","level":"low"}]',
     '{"Hygiene kits","Baby formula"}', 'Four families from low-lying streets near the lakeshore are staying overnight.',
     now() - interval '3 hours', v_landayan, 'Barangay Landayan Operations'),
    ('Poblacion Multi-Purpose Hall', 'poblacion', 'Near the Poblacion plaza', 14.36452, 121.05935, 120, 0, 'standby',
     '[{"id":"r1","name":"Drinking water","quantity":60,"unit":"gallons","level":"adequate"},{"id":"r2","name":"Folding cots","quantity":30,"unit":"pcs","level":"adequate"}]',
     '{}', 'Ready to open within one hour if needed.', now() - interval '1 day', v_poblacion, 'Barangay Poblacion Operations'),
    ('Pacita 1 Covered Court', 'pacita-1', 'Inside Pacita Complex 1, near the chapel', 14.34362, 121.05768, 200, 0, 'standby',
     '[{"id":"r1","name":"Drinking water","quantity":80,"unit":"gallons","level":"adequate"},{"id":"r2","name":"Sleeping mats","quantity":25,"unit":"pcs","level":"low"}]',
     '{"Sleeping mats"}', '', now() - interval '2 days', v_pacita, 'Barangay Pacita 1 Operations'),
    ('San Vicente Gymnasium', 'san-vicente', 'San Vicente, main road', 14.35588, 121.04842, 250, 0, 'standby',
     '[{"id":"r1","name":"Drinking water","quantity":150,"unit":"gallons","level":"adequate"},{"id":"r2","name":"Family food packs","quantity":100,"unit":"packs","level":"adequate"},{"id":"r3","name":"Generator fuel","quantity":20,"unit":"liters","level":"low"}]',
     '{"Generator fuel"}', 'Main city evacuation site. Generator tested this week.', now() - interval '20 hours', v_city, 'City Operations Center'),
    ('San Roque Covered Court', 'san-roque', 'San Roque, near the elementary school', 14.36680, 121.06092, 140, 0, 'standby',
     '[{"id":"r1","name":"Drinking water","quantity":50,"unit":"gallons","level":"adequate"}]',
     '{}', '', now() - interval '2 days', v_city, 'City Operations Center'),
    ('Cuyab Barangay Hall Annex', 'cuyab', 'Cuyab Barangay Hall compound', 14.37390, 121.05720, 80, 0, 'standby',
     '[{"id":"r1","name":"Drinking water","quantity":30,"unit":"gallons","level":"low"}]',
     '{"Drinking water"}', '', now() - interval '3 days', v_city, 'City Operations Center'),
    ('United Bayanihan Multi-Purpose Hall', 'united-bayanihan', 'United Bayanihan, beside the health center', 14.33512, 121.02851, 100, 0, 'closed',
     '[]', '{}', 'Closed for roof repairs. Use San Vicente Gymnasium instead.', now() - interval '4 days', v_city, 'City Operations Center');

  -- ------------------------------------------------------------ advisories
  insert into public.advisories (title, message, level, affected_areas, source_label, recommended_actions, issued_at, updated_at, created_by_id, created_by_name)
  values (
    'Rainy season preparedness reminder',
    'The rainy season brings frequent heavy downpours. Prepare your household now so you can act quickly if flooding starts in your area. Report flooding, blocked roads and damaged structures through ALERTAYO so your barangay can respond.',
    'information', '{"All barangays"}', 'City Operations Center',
    '{"Prepare a go-bag with water, food, medicine, flashlight and copies of IDs","Clear drainage and canals around your home","Know the nearest evacuation center on the Map tab","Keep your phone charged and your contact details updated in ALERTAYO"}',
    now() - interval '5 days', now() - interval '5 days', v_city, 'City Operations Desk');

  insert into public.advisories (title, message, level, affected_areas, source_label, recommended_actions, issued_at, updated_at, created_by_id, created_by_name)
  values (
    'Lakeshore barangays: monitor water levels during heavy rain',
    'Low-lying streets near Laguna de Bay flood first during prolonged rain. Residents in these areas should watch water levels closely, move valuables to higher ground, and be ready to go to the nearest open evacuation center.',
    'caution', '{"Landayan","San Roque","Cuyab","Santo Niño","Poblacion"}', 'City Operations Center',
    '{"Move appliances and documents to higher ground","Prepare to evacuate children, seniors and persons with disabilities first","Landayan Covered Court is open for families who need shelter"}',
    now() - interval '6 hours', now() - interval '6 hours', v_city, 'City Operations Desk');

  insert into public.advisories (title, message, level, affected_areas, source_label, recommended_actions, issued_at, updated_at, status, created_by_id, created_by_name)
  values (
    'Drainage declogging in Pacita 1 on Thursday',
    'Declogging of drainage lines will be carried out on Thursday from 8:00 AM to 4:00 PM. Expect partial lane closures on interior streets.',
    'information', '{"Pacita 1"}', 'City Operations Center',
    '{"Avoid parking along interior streets during the work","Use alternate routes when possible"}',
    now() - interval '3 days', now() - interval '2 days', 'superseded', v_city, 'City Operations Desk')
  returning id into v_adv;

  insert into public.advisories (title, message, level, affected_areas, source_label, recommended_actions, issued_at, updated_at, supersedes_id, change_summary, created_by_id, created_by_name)
  values (
    'Drainage declogging in Pacita 1 moved to Saturday',
    'Declogging of drainage lines has been moved to Saturday from 7:00 AM to 3:00 PM because of rain. Expect partial lane closures on interior streets.',
    'information', '{"Pacita 1"}', 'City Operations Center',
    '{"Avoid parking along interior streets during the work","Use alternate routes when possible"}',
    now() - interval '2 days', now() - interval '2 days', v_adv, 'Schedule moved from Thursday to Saturday, 7:00 AM to 3:00 PM.', v_city, 'City Operations Desk')
  returning id into v_inc;
  update public.advisories set superseded_by_id = v_inc where id = v_adv;

  -- ------------------------------------------------------------ incidents
  -- 1. Landayan flooding: resolved after assistance (verified, urgent)
  v_t := now() - interval '26 hours';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0001', v_ana, 'resident_app', v_ana, 'Ana Dela Cruz',
    'flooding', 'Knee-deep water along our street after two hours of heavy rain. Water is starting to enter some houses.',
    'landayan', 'Interior street behind Landayan Barangay Hall', '{"lat":14.35212,"lng":121.06801,"source":"device","accuracyM":18}',
    true, 'Two seniors in our house need help moving to the covered court.', 'verified', 'resolved', 'urgent', v_t, v_t, v_t + interval '5 hours')
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_ana, 'Ana Dela Cruz', 'resident', 'received', null, 'resident', '{}'),
    (v_inc, v_t + interval '6 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'acknowledged', null, 'resident', '{}'),
    (v_inc, v_t + interval '8 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'priority_changed', 'Seniors involved; water still rising.', 'internal', '{"from":"unassessed","to":"urgent"}'),
    (v_inc, v_t + interval '15 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'verification_changed', null, 'resident', '{"from":"unverified","to":"verified"}'),
    (v_inc, v_t + interval '17 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'assigned', null, 'resident', jsonb_build_object('responderId', v_alpha, 'responderName', 'Rescue Team Alpha', 'reassigned', 'false')),
    (v_inc, v_t + interval '50 minutes', v_alpha, 'Rescue Team Alpha', 'responder', 'progress', 'Team on site. Assisting the two seniors to Landayan Covered Court.', 'resident', '{}'),
    (v_inc, v_t + interval '5 hours', v_alpha, 'Rescue Team Alpha', 'responder', 'resolved', 'Both seniors safely moved to Landayan Covered Court. Water has started to recede.', 'resident', '{}');
  insert into public.assignments (incident_id, responder_id, responder_name, assigned_by_id, assigned_by_name, assigned_at, instructions, ended_at, end_reason)
  values (v_inc, v_alpha, 'Rescue Team Alpha', v_landayan, 'Barangay Landayan Operations', v_t + interval '17 minutes',
    'Bring a stretcher; one senior uses a walker.', v_t + interval '5 hours', 'resolved');

  -- 2. Landayan flooding: in progress (verified)
  v_t := now() - interval '3 hours';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0002', v_ana, 'resident_app', v_ana, 'Ana Dela Cruz',
    'flooding', 'Flood water near the lakeshore is ankle-deep again and the canal is overflowing.',
    'landayan', 'Lakeshore side, near the fish port road', '{"lat":14.35090,"lng":121.07110,"source":"map"}',
    false, '', 'verified', 'in_progress', 'routine', v_t, v_t, now() - interval '40 minutes')
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_ana, 'Ana Dela Cruz', 'resident', 'received', null, 'resident', '{}'),
    (v_inc, v_t + interval '10 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'acknowledged', null, 'resident', '{}'),
    (v_inc, v_t + interval '12 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'verification_changed', null, 'resident', '{"from":"unverified","to":"verified"}'),
    (v_inc, v_t + interval '12 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'priority_changed', null, 'internal', '{"from":"unassessed","to":"routine"}'),
    (v_inc, v_t + interval '25 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'assigned', null, 'resident', jsonb_build_object('responderId', v_bravo, 'responderName', 'Road Clearing Team Bravo', 'reassigned', 'false')),
    (v_inc, now() - interval '40 minutes', v_bravo, 'Road Clearing Team Bravo', 'responder', 'progress', 'Clearing debris blocking the canal outlet.', 'resident', '{}');
  insert into public.assignments (incident_id, responder_id, responder_name, assigned_by_id, assigned_by_name, assigned_at, instructions)
  values (v_inc, v_bravo, 'Road Clearing Team Bravo', v_landayan, 'Barangay Landayan Operations', v_t + interval '25 minutes', 'Check the canal outlet for debris.');

  -- 3. Poblacion blocked road: assigned
  v_t := now() - interval '2 hours';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0003', v_ben, 'resident_app', v_ben, 'Benjamin Santos',
    'blocked_road', 'A large acacia branch fell and is blocking one lane. Tricycles are squeezing through the other lane.',
    'poblacion', 'Near the Poblacion plaza, beside the church parking area', '{"lat":14.36498,"lng":121.05880,"source":"device","accuracyM":25}',
    false, '', 'verified', 'assigned', 'urgent', v_t, v_t, now() - interval '90 minutes')
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_ben, 'Benjamin Santos', 'resident', 'received', null, 'resident', '{}'),
    (v_inc, v_t + interval '15 minutes', v_poblacion, 'Barangay Poblacion Operations', 'barangay', 'acknowledged', null, 'resident', '{}'),
    (v_inc, v_t + interval '20 minutes', v_poblacion, 'Barangay Poblacion Operations', 'barangay', 'verification_changed', null, 'resident', '{"from":"unverified","to":"verified"}'),
    (v_inc, v_t + interval '21 minutes', v_poblacion, 'Barangay Poblacion Operations', 'barangay', 'priority_changed', 'Main route for tricycles; risk of collision.', 'internal', '{"from":"unassessed","to":"urgent"}'),
    (v_inc, v_t + interval '30 minutes', v_poblacion, 'Barangay Poblacion Operations', 'barangay', 'assigned', null, 'resident', jsonb_build_object('responderId', v_bravo, 'responderName', 'Road Clearing Team Bravo', 'reassigned', 'false'));
  insert into public.assignments (incident_id, responder_id, responder_name, assigned_by_id, assigned_by_name, assigned_at, instructions)
  values (v_inc, v_bravo, 'Road Clearing Team Bravo', v_poblacion, 'Barangay Poblacion Operations', v_t + interval '30 minutes', 'Bring a chainsaw. Coordinate with traffic aides.');

  -- 4. Poblacion damaged infrastructure: acknowledged, unverified
  v_t := now() - interval '70 minutes';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0004', v_ben, 'resident_app', v_ben, 'Benjamin Santos',
    'damaged_infrastructure', 'Electric post is leaning after the strong wind. Wires are hanging lower than usual.',
    'poblacion', 'Corner of the street going to the public market', null,
    false, '', 'unverified', 'acknowledged', 'urgent', v_t, v_t, now() - interval '55 minutes')
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_ben, 'Benjamin Santos', 'resident', 'received', null, 'resident', '{}'),
    (v_inc, now() - interval '55 minutes', v_poblacion, 'Barangay Poblacion Operations', 'barangay', 'acknowledged', null, 'resident', '{}'),
    (v_inc, now() - interval '55 minutes', v_poblacion, 'Barangay Poblacion Operations', 'barangay', 'priority_changed', 'Reported to the power utility hotline. Waiting for their crew.', 'internal', '{"from":"unassessed","to":"urgent"}');

  -- 5. Pacita 1 flooding: new
  v_t := now() - interval '25 minutes';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0005', v_carla, 'resident_app', v_carla, 'Carla Mendoza',
    'flooding', 'Clogged drainage is causing water to pool across the whole street. Cars cannot pass.',
    'pacita-1', 'Phase 2, near the basketball court', '{"lat":14.34410,"lng":121.05730,"source":"map"}',
    false, '', 'unverified', 'new', 'unassessed', v_t, v_t, v_t)
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_carla, 'Carla Mendoza', 'resident', 'received', null, 'resident', '{}');

  -- 6. Pacita 1 assistance request: new, urgent need
  v_t := now() - interval '12 minutes';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0006', v_carla, 'resident_app', v_carla, 'Carla Mendoza',
    'assistance_request', 'Our neighbor is bedridden and the water is rising inside their house. They need help evacuating.',
    'pacita-1', 'Phase 2, house beside the sari-sari store with a green gate', '{"lat":14.34388,"lng":121.05702,"source":"device","accuracyM":12}',
    true, 'Bedridden adult, needs a stretcher. Family of four.', 'unverified', 'new', 'unassessed', v_t, v_t, v_t)
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_carla, 'Carla Mendoza', 'resident', 'received', null, 'resident', '{}');

  -- 7. San Vicente blocked road: resolved, entered by city desk on behalf of a caller
  v_t := now() - interval '2 days';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, assisted_person_alias, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0007', null, 'assistance_desk', v_city, 'City Operations Center', 'R.T. (phone call)',
    'blocked_road', 'Caller reports a fallen tree blocking the road completely after the thunderstorm.',
    'san-vicente', 'Road near San Vicente Gymnasium', '{"lat":14.35610,"lng":121.04780,"source":"map"}',
    false, '', 'verified', 'resolved', 'routine', v_t, v_t, v_t + interval '4 hours')
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_city, 'City Operations Center', 'city', 'received', null, 'resident', '{}'),
    (v_inc, v_t + interval '5 minutes', v_city, 'City Operations Center', 'city', 'acknowledged', null, 'resident', '{}'),
    (v_inc, v_t + interval '20 minutes', v_city, 'City Operations Center', 'city', 'verification_changed', null, 'resident', '{"from":"unverified","to":"verified"}'),
    (v_inc, v_t + interval '22 minutes', v_city, 'City Operations Center', 'city', 'assigned', null, 'resident', jsonb_build_object('responderId', v_bravo, 'responderName', 'Road Clearing Team Bravo', 'reassigned', 'false')),
    (v_inc, v_t + interval '4 hours', v_bravo, 'Road Clearing Team Bravo', 'responder', 'resolved', 'Tree cut and cleared. Road fully open.', 'resident', '{}');
  insert into public.assignments (incident_id, responder_id, responder_name, assigned_by_id, assigned_by_name, assigned_at, ended_at, end_reason)
  values (v_inc, v_bravo, 'Road Clearing Team Bravo', v_city, 'City Operations Center', v_t + interval '22 minutes', v_t + interval '4 hours', 'resolved');

  -- 8. San Vicente damaged infrastructure: disputed
  v_t := now() - interval '30 hours';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0008', v_rodel, 'resident_app', v_rodel, 'Rodel Villanueva',
    'damaged_infrastructure', 'Crack on the footbridge railing. It looks unsafe for children crossing.',
    'san-vicente', 'Footbridge near the elementary school', null,
    false, '', 'disputed', 'acknowledged', 'routine', v_t, v_t, v_t + interval '6 hours')
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_rodel, 'Rodel Villanueva', 'resident', 'received', null, 'resident', '{}'),
    (v_inc, v_t + interval '2 hours', v_city, 'City Operations Center', 'city', 'acknowledged', null, 'resident', '{}'),
    (v_inc, v_t + interval '6 hours', v_city, 'City Operations Center', 'city', 'verification_changed', null, 'resident', '{"from":"unverified","to":"disputed"}'),
    (v_inc, v_t + interval '6 hours', v_city, 'City Operations Center', 'city', 'note', 'Engineering office inspected: the crack is cosmetic paint damage. Scheduled for repainting.', 'resident', '{}');

  -- 9. Landayan assistance desk entry: acknowledged
  v_t := now() - interval '50 minutes';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, assisted_person_alias, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0009', null, 'assistance_desk', v_landayan, 'Barangay Landayan Operations', 'M.G. (walk-in)',
    'assistance_request', 'Walk-in resident requests drinking water and food packs for a family of six staying at home with flood water inside.',
    'landayan', 'Sitio near the lakeshore chapel', null,
    true, 'Family of six, includes an infant.', 'verified', 'acknowledged', 'routine', v_t, v_t, now() - interval '45 minutes')
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_landayan, 'Barangay Landayan Operations', 'barangay', 'received', null, 'resident', '{}'),
    (v_inc, now() - interval '46 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'acknowledged', null, 'resident', '{}'),
    (v_inc, now() - interval '45 minutes', v_landayan, 'Barangay Landayan Operations', 'barangay', 'verification_changed', null, 'resident', '{"from":"unverified","to":"verified"}');

  -- 10. Cuyab flooding: resolved last week
  v_t := now() - interval '6 days';
  insert into public.incidents (reference_no, client_submission_id, owner_id, source, entered_by_id, entered_by_name, category, description,
    barangay_id, location_text, pin, needs_assistance, assistance_details, verification, response, priority, reported_at, received_at, updated_at)
  values ('AT-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.incident_ref_seq')::text, 5, '0'), 'sub_seed_0010', v_rodel, 'resident_app', v_rodel, 'Rodel Villanueva',
    'flooding', 'Street flooded up to the sidewalk while visiting relatives in Cuyab. Water drained after about an hour.',
    'cuyab', 'Road going to the Cuyab Barangay Hall', '{"lat":14.37450,"lng":121.05800,"source":"map"}',
    false, '', 'verified', 'resolved', 'routine', v_t, v_t, v_t + interval '3 hours')
  returning id into v_inc;
  insert into public.incident_events (incident_id, at, actor_id, actor_name, actor_role, type, note, visibility, data) values
    (v_inc, v_t, v_rodel, 'Rodel Villanueva', 'resident', 'received', null, 'resident', '{}'),
    (v_inc, v_t + interval '30 minutes', v_city, 'City Operations Center', 'city', 'acknowledged', null, 'resident', '{}'),
    (v_inc, v_t + interval '35 minutes', v_city, 'City Operations Center', 'city', 'verification_changed', null, 'resident', '{"from":"unverified","to":"verified"}'),
    (v_inc, v_t + interval '3 hours', v_city, 'City Operations Center', 'city', 'resolved', 'Water receded. Drainage crew scheduled to clear the inlet this week.', 'resident', '{}');
end $$;
