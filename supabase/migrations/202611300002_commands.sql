create function public.axis_command(expected_owner uuid, command jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid(); op text:=command->>'type'; k text:=command->>'id'; v jsonb:=command->'value';
  i public.invoices; p public.projects; h jsonb; pct integer; st text;
  day date:=(now() at time zone 'Europe/Kyiv')::date; yr text; seq integer; total numeric;
begin
  if u is null or u is distinct from expected_owner then raise exception 'missing'; end if;
  perform 1 from public.workspaces where owner=u for update;
  if not found then raise exception 'missing'; end if;
  case op
  when 'saveClient' then
    if k is null then
      insert into public.clients values(u,gen_random_uuid()::text,v->'name',v->>'contact',v->>'email',v->>'phone',v->>'notes',v->>'status');
    else
      update public.clients set name=v->'name',contact=v->>'contact',email=v->>'email',phone=v->>'phone',notes=v->>'notes',status=v->>'status' where owner=u and id=k;
    end if;
  when 'archiveClient' then update public.clients set status='archived' where owner=u and id=k;
  when 'deleteClient' then delete from public.clients where owner=u and id=k;
  when 'saveProject','moveProject' then
    if k is not null then
      select * into strict p from public.projects where owner=u and id=k;
    end if;
    st:=case when op='moveProject' then command->>'status' else v->>'status' end;
    pct:=case when op='moveProject' then case when st='completed' then 100 else least(99,(p.history->-1->>'percent')::int) end else (v->>'percent')::int end;
    select coalesce(jsonb_agg(value order by value->>'date'),'[]') into h from jsonb_array_elements(p.history) where (value->>'date')::date<day;
    h:=h||jsonb_build_array(jsonb_build_object('date',day,'status',st,'percent',pct));
    if op='moveProject' then update public.projects set history=h where owner=u and id=k;
    elsif k is null then insert into public.projects values(u,gen_random_uuid()::text,v->>'clientId',v->'title',v->>'description',(v->>'budget')::bigint,(v->>'startDate')::date,(v->>'dueDate')::date,h);
    else update public.projects set "clientId"=v->>'clientId',title=v->'title',description=v->>'description',budget=(v->>'budget')::bigint,"startDate"=(v->>'startDate')::date,"dueDate"=(v->>'dueDate')::date,history=h where owner=u and id=k; end if;
  when 'deleteProject' then delete from public.projects where owner=u and id=k;
  when 'saveTransaction','deleteTransaction' then
    if k is not null then
      if exists(select from public.transactions where owner=u and id=k and "invoiceId" is not null) then raise exception 'linkedPayment'; end if;
      delete from public.transactions where owner=u and id=k;
      if not found then raise exception 'missing'; end if;
    end if;
    if op='saveTransaction' then
      if (v->>'date')::date>day then raise exception 'futureTransaction'; end if;
      insert into public.transactions values(u,coalesce(k,gen_random_uuid()::text),(v->>'date')::date,v->'title',v->'counterparty',v->>'category',v->>'kind',(v->>'amount')::bigint,v->>'clientId',v->>'projectId',null);
    end if;
  when 'saveInvoice','deleteInvoice','sendInvoice','cancelInvoice','payInvoice' then
    if k is not null then select * into strict i from public.invoices where owner=u and id=k; end if;
    if op in ('saveInvoice','deleteInvoice','sendInvoice') and (i."sentOn" is not null or i."cancelledOn" is not null) then raise exception 'invoiceLocked'; end if;
    if op='saveInvoice' then
      yr:=left(v->>'issueDate',4);
      if k is null then
        select coalesce((sequences->>yr)::int,0)+1 into seq from public.workspaces where owner=u;
        if seq>9999 then raise exception 'invoiceLimit'; end if;
        update public.workspaces set sequences=sequences||jsonb_build_object(yr,seq) where owner=u;
        k:='INV-'||yr||'-'||lpad(seq::text,4,'0');
        insert into public.invoices values(u,k,v->>'clientId',v->>'projectId',(v->>'issueDate')::date,(v->>'dueDate')::date,null,null);
      else
        if substr(k,5,4)<>yr then raise exception 'invoiceYear'; end if;
        update public.invoices set "clientId"=v->>'clientId',"projectId"=v->>'projectId',"issueDate"=(v->>'issueDate')::date,"dueDate"=(v->>'dueDate')::date where owner=u and id=k;
        delete from public.invoice_items where owner=u and invoice_id=k;
      end if;
      insert into public.invoice_items select u,k,ordinality,value->'title',(value->>'quantity')::integer,(value->>'unitPrice')::bigint from jsonb_array_elements(v->'items') with ordinality;
      select sum(quantity*"unitPrice") into total from public.invoice_items where owner=u and invoice_id=k;
      if coalesce(total,0) not between 1 and 99999999999 then raise exception 'invalid'; end if;
    elsif op='deleteInvoice' then delete from public.invoices where owner=u and id=k;
    elsif op='sendInvoice' then
      if i."issueDate">day then raise exception 'futureIssue'; end if;
      update public.invoices set "sentOn"=day where owner=u and id=k;
    else
      if i."sentOn" is null or i."cancelledOn" is not null then raise exception 'invoiceLocked'; end if;
      if exists(select from public.transactions where owner=u and "invoiceId"=k) then
        if op='payInvoice' then return; end if;
        raise exception 'invoiceLocked';
      end if;
      if op='cancelInvoice' then update public.invoices set "cancelledOn"=day where owner=u and id=k;
      else
        insert into public.transactions(owner,id,date,title,category,kind,amount,"clientId","projectId","invoiceId")
          select u,'payment-'||k,day,(array_agg(title order by position))[1],'client','income',sum(quantity*"unitPrice"),i."clientId",i."projectId",k
          from public.invoice_items where owner=u and invoice_id=k;
      end if;
    end if;
  else raise exception 'invalid';
  end case;
  if not found then raise exception 'missing'; end if;
exception when no_data_found then raise exception 'missing';
when foreign_key_violation then
  if op='deleteClient' then raise exception 'clientLinked'; end if;
  if op in ('deleteProject','saveProject') and k is not null then raise exception 'projectLinked'; end if;
  raise exception 'invalidLink';
end $$;
revoke all on function public.axis_command(uuid,jsonb) from public,anon;
grant execute on function public.axis_command(uuid,jsonb) to authenticated;
