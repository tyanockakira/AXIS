-- Keep database dates and cumulative amounts representable by the existing client model.
alter table public.projects add check ("startDate" >= date '1000-01-01' and "dueDate" <= date '9999-12-31');
alter table public.invoices add check ("issueDate" >= date '1000-01-01' and "dueDate" <= date '9999-12-31'
  and left("issueDate"::text,4)=substr(id,5,4));
alter table public.transactions add check (date between date '1000-01-01' and date '9999-12-31');

create function axis_private.check_totals() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_table_name='transactions' then
    if exists(select from public.transactions where owner=new.owner group by kind having sum(amount)>9007199254740991)
      then raise exception 'totalLimit'; end if;
  elsif (select sum(quantity*"unitPrice") from public.invoice_items where owner=new.owner)>9007199254740991
    then raise exception 'totalLimit';
  end if;
  return null;
end $$;
create trigger check_cash_totals after insert or update on public.transactions for each row execute function axis_private.check_totals();
create trigger check_invoice_totals after insert or update on public.invoice_items for each row execute function axis_private.check_totals();
