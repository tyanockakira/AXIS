-- Run on axis-local with psql -v ON_ERROR_STOP=1. All fixtures roll back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(1);
insert into auth.users(id,email) values
  ('f1230000-0000-4000-8000-000000000001','axis-sql-a@example.test'),
  ('f1230000-0000-4000-8000-000000000002','axis-sql-b@example.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','f1230000-0000-4000-8000-000000000001',true);
do $$ declare u uuid:=auth.uid(); inv text; c text; begin
  perform public.axis_sample(u);
  perform public.axis_sample(u);
  select id into strict inv from public.invoices;
  perform public.axis_command(u,jsonb_build_object('type','payInvoice','id',inv));
  if (select count(*) from public.transactions)<>1 or (select sum(amount) from public.transactions)<>250000 then raise exception 'payment mismatch'; end if;
  begin
    perform public.axis_command(u,jsonb_build_object('type','deleteInvoice','id',inv));
    raise exception 'paid invoice deleted';
  exception when raise_exception then if sqlerrm<>'invoiceLocked' then raise; end if; end;
  select id into strict c from public.clients;
  perform set_config('request.jwt.claim.sub','f1230000-0000-4000-8000-000000000002',true);
  if exists(select from public.clients) or exists(select from public.transactions) or exists(select from public.profiles where owner=u) then raise exception 'rls mismatch'; end if;
  if public.axis_snapshot()->'invoices'<>'[]'::jsonb then raise exception 'snapshot mismatch'; end if;
  begin
    perform public.axis_sample(u);
    raise exception 'owner mismatch accepted';
  exception when raise_exception then if sqlerrm<>'missing' then raise; end if; end;
  begin
    perform public.axis_command(auth.uid(), jsonb_build_object('type','saveTransaction','value',jsonb_build_object(
      'title','test','date',current_date,'kind','income','category','client','amount',50,'clientId',c)));
    raise exception 'foreign relationship accepted';
  exception when raise_exception then if sqlerrm<>'invalidLink' then raise; end if; end;
end $$;
reset role;
select pass('Personal workspaces isolate records and payments are idempotent');
select * from finish();
rollback;
