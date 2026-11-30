create table axis_private.sample_template (
  singleton boolean primary key check(singleton), client_name jsonb not null, project_title jsonb not null, service jsonb not null
);
create function public.axis_sample(expected_owner uuid) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); already boolean; template axis_private.sample_template;
  c text:=gen_random_uuid()::text; p text:=gen_random_uuid()::text; day date:=(now() at time zone 'Europe/Kyiv')::date; inv text;
begin
  if u is null or u is distinct from expected_owner then raise exception 'missing'; end if;
  select sampled into strict already from public.workspaces where owner=u for update;
  if already then return; end if;
  select * into strict template from axis_private.sample_template;
  insert into public.clients values(u,c,template.client_name,'','','','','active');
  insert into public.projects values(u,p,c,template.project_title,'',750000,day,day+30,
    jsonb_build_array(jsonb_build_object('date',day,'percent',25,'status','inProgress')));
  perform public.axis_command(u,jsonb_build_object('type','saveInvoice','value',jsonb_build_object('clientId',c,'projectId',p,'issueDate',day,'dueDate',day+7,
    'items',jsonb_build_array(jsonb_build_object('title',template.service,'quantity',1,'unitPrice',250000)))));
  select id into strict inv from public.invoices where owner=u and "projectId"=p;
  perform public.axis_command(u,jsonb_build_object('type','sendInvoice','id',inv));
  perform public.axis_command(u,jsonb_build_object('type','payInvoice','id',inv));
  update public.workspaces set sampled=true where owner=u;
end $$;
revoke all on function public.axis_sample(uuid) from public,anon;
grant execute on function public.axis_sample(uuid) to authenticated;
