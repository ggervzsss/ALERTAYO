-- Assistance desk: staff record the name or initials of the person assisted.
do $$
declare
  def text;
begin
  select pg_get_functiondef('public.submit_report(jsonb)'::regprocedure) into def;
  def := replace(def, 'Enter initials or an alias for the person being assisted.', 'Enter the name or initials of the person being assisted.');
  execute def;
end $$;
