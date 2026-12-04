-- Add an "Other" incident category, for reports that fit none of the listed
-- kinds. The person describes what it is in the description.

alter table public.incidents drop constraint if exists incidents_category_check;
alter table public.incidents add constraint incidents_category_check
  check (category in ('flooding', 'blocked_road', 'damaged_infrastructure', 'assistance_request', 'other'));

-- Accept the new category in submit_report (patched in place, like 20261203000007).
do $$
declare
  def text;
  old_list constant text := '''flooding'', ''blocked_road'', ''damaged_infrastructure'', ''assistance_request'')';
begin
  select pg_get_functiondef('public.submit_report(jsonb)'::regprocedure) into def;
  if position(old_list in def) = 0 then
    raise exception 'submit_report: category list not found';
  end if;
  def := replace(def, old_list, '''flooding'', ''blocked_road'', ''damaged_infrastructure'', ''assistance_request'', ''other'')');
  execute def;
end $$;
