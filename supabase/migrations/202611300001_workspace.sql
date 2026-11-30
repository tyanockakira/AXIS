create schema if not exists axis_private;
revoke all on schema axis_private from public, anon, authenticated;

create table public.profiles (
  owner uuid primary key references auth.users on delete cascade,
  display_name text not null default '' check(length(display_name)<=160)
);
create table public.workspaces (
  owner uuid primary key references public.profiles on delete cascade,
  sequences jsonb not null default '{}', sampled boolean not null default false
);
create function axis_private.provision() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(owner) values(new.id);
  insert into public.workspaces(owner) values(new.id);
  return new;
end $$;
create trigger axis_provision after insert on auth.users for each row execute function axis_private.provision();

create function axis_private.label_ok(v jsonb) returns boolean immutable language sql as $$
  select coalesce(case jsonb_typeof(v) when 'string' then length(btrim(v#>>'{}')) between 1 and 160
    when 'object' then v->>'key' ~ '^demo\.[a-z]+\.[a-z]+$' else false end,false)
$$;
create function axis_private.history_ok(h jsonb) returns boolean immutable language plpgsql as $$
declare v jsonb; prior date; d date; p numeric;
begin
  if h is null or jsonb_typeof(h)<>'array' or jsonb_array_length(h)=0 then return false; end if;
  for v in select value from jsonb_array_elements(h) loop
    d:=(v->>'date')::date; p:=(v->>'percent')::numeric;
    if d is null or to_char(d,'YYYY-MM-DD')<>v->>'date' or d<=prior or p is null or jsonb_typeof(v->'percent')<>'number'
      or p<>trunc(p) or p not between 0 and 100 or coalesce(v->>'status','') not in ('completed','onHold','inProgress','planned')
      or ((v->>'status'='completed')<>(p=100)) then return false; end if;
    prior:=d;
  end loop;
  return true;
end $$;
create table public.clients (
  owner uuid references public.workspaces on delete cascade, id text, name jsonb not null check(axis_private.label_ok(name)),
  contact text not null check(length(contact)<=160), email text not null check(length(email)<=254 and (email='' or email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  phone text not null check(length(phone)<=64), notes text not null check(length(notes)<=2000),
  status text not null check(status in ('active','lead','archived')), primary key(owner,id)
);
create table public.projects (
  owner uuid references public.workspaces on delete cascade, id text, "clientId" text not null,
  title jsonb not null check(axis_private.label_ok(title)), description text not null check(length(description)<=2000),
  budget bigint not null check(budget between 0 and 99999999999), "startDate" date not null, "dueDate" date not null check("dueDate">="startDate"),
  history jsonb not null check(axis_private.history_ok(history)), primary key(owner,id), unique(owner,id,"clientId"),
  foreign key(owner,"clientId") references public.clients(owner,id)
);
create table public.invoices (
  owner uuid references public.workspaces on delete cascade, id text check(id ~ '^INV-[1-9][0-9]{3}-[0-9]{4}$'),
  "clientId" text not null, "projectId" text, "issueDate" date not null, "dueDate" date not null check("dueDate">="issueDate"),
  "sentOn" date check("sentOn">="issueDate"), "cancelledOn" date check("cancelledOn">="sentOn"),
  primary key(owner,id), foreign key(owner,"clientId") references public.clients(owner,id),
  foreign key(owner,"projectId","clientId") references public.projects(owner,id,"clientId")
);
create table public.invoice_items (
  owner uuid, invoice_id text, position integer check(position between 1 and 100),
  title jsonb not null check(axis_private.label_ok(title)), quantity integer not null check(quantity between 1 and 999999),
  "unitPrice" bigint not null check("unitPrice" between 1 and 99999999999), primary key(owner,invoice_id,position),
  foreign key(owner,invoice_id) references public.invoices(owner,id) on delete cascade
);
create table public.transactions (
  owner uuid references public.workspaces on delete cascade, id text, date date not null, title jsonb not null check(axis_private.label_ok(title)),
  counterparty jsonb check(counterparty is null or axis_private.label_ok(counterparty)),
  category text not null check(category in ('client','software','services','operations')),
  kind text not null check(kind in ('income','expense')), amount bigint not null check(amount between 1 and 99999999999),
  "clientId" text, "projectId" text check("projectId" is null or "clientId" is not null), "invoiceId" text,
  primary key(owner,id), unique(owner,"invoiceId"), foreign key(owner,"invoiceId") references public.invoices(owner,id),
  foreign key(owner,"clientId") references public.clients(owner,id), foreign key(owner,"projectId","clientId") references public.projects(owner,id,"clientId")
);

do $$ declare tab text; begin
  foreach tab in array array['profiles','workspaces','clients','projects','invoices','invoice_items','transactions'] loop
    execute format('alter table public.%I enable row level security',tab);
    execute format('revoke all on public.%I from anon, authenticated, public',tab);
    execute format('grant select on public.%I to authenticated',tab);
    execute format('create policy own_rows on public.%I for select to authenticated using (owner=(select auth.uid()))',tab);
  end loop;
end $$;
grant update(display_name) on public.profiles to authenticated;
create policy edit_name on public.profiles for update to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));

create function public.axis_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
  'clients',coalesce((select jsonb_agg(to_jsonb(c)-'owner' order by id) from public.clients c),'[]'),
  'projects',coalesce((select jsonb_agg(to_jsonb(p)-'owner' order by id) from public.projects p),'[]'),
  'invoices',coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(i)-'owner') || jsonb_build_object('items',
    (select jsonb_agg(to_jsonb(it)-'owner'-'invoice_id'-'position' order by position) from public.invoice_items it where it.owner=i.owner and it.invoice_id=i.id)) order by id) from public.invoices i),'[]'),
  'transactions',coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(t)-'owner') order by date,id) from public.transactions t),'[]'),
  'invoiceSequences',w.sequences) from public.workspaces w where w.owner=auth.uid()
$$;
revoke all on function public.axis_snapshot() from public,anon;
grant execute on function public.axis_snapshot() to authenticated;
