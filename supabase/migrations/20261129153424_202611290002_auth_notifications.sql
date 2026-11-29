begin;
create table canteen_private.password_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  failures integer not null default 0,
  locked_until timestamptz
);

create function public.canteen_password_attempt(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  account uuid := (event->>'user_id')::uuid;
  attempt canteen_private.password_attempts;
begin
  insert into canteen_private.password_attempts(user_id) values (account)
    on conflict do nothing;
  select * into attempt from canteen_private.password_attempts where user_id = account for update;
  if attempt.locked_until > clock_timestamp() then
    return jsonb_build_object('decision','reject','message','Account locked. Try again in 15 minutes.','should_logout_user',false);
  end if;
  if (event->>'valid')::boolean then
    delete from canteen_private.password_attempts where user_id = account;
    return '{"decision":"continue"}'::jsonb;
  end if;
  attempt.failures := case when attempt.locked_until is null then attempt.failures else 0 end + 1;
  update canteen_private.password_attempts set failures = attempt.failures,
    locked_until = case when attempt.failures >= 3 then clock_timestamp() + interval '15 minutes' end
    where user_id = account;
  if attempt.failures >= 3 then
    return jsonb_build_object('decision','reject','message','Account locked. Try again in 15 minutes.','should_logout_user',false);
  end if;
  return '{"decision":"continue"}'::jsonb;
end;
$$;
revoke all on function public.canteen_password_attempt(jsonb) from public, anon, authenticated;
grant execute on function public.canteen_password_attempt(jsonb) to supabase_auth_admin;

create table canteen_private.order_emails (
  id uuid primary key default gen_random_uuid(),
  order_number text not null,
  recipient text not null,
  status text not null,
  queued_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  attempts integer not null default 0,
  sent_at timestamptz,
  last_error text
);
create index order_emails_pending on canteen_private.order_emails(available_at, queued_at) where sent_at is null;

create function canteen_private.enqueue_order_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status is distinct from new.status then
    insert into canteen_private.order_emails(order_number, recipient, status)
      select new.order_number, email, case when new.status = 'Ready' then 'Ready for Pickup' else new.status end
      from auth.users where id = new.customer_id and email is not null;
  end if;
  return new;
end;
$$;
create trigger queue_order_status_email after update of status on public.orders
  for each row execute function canteen_private.enqueue_order_email();

create function public.claim_canteen_emails()
returns table(id uuid, order_number text, recipient text, status text, attempts integer)
language sql security definer set search_path = '' as $$
  with next_batch as (
    select e.id from canteen_private.order_emails e
    where e.sent_at is null and e.available_at <= now()
    order by e.queued_at, e.id limit 15 for update skip locked
  )
  update canteen_private.order_emails e set attempts = e.attempts + 1,
    available_at = now() + interval '10 minutes'
  from next_batch where e.id = next_batch.id
  returning e.id, e.order_number, e.recipient, e.status, e.attempts;
$$;

create function public.finish_canteen_email(p_id uuid, p_attempt integer, p_error text)
returns void language sql security definer set search_path = '' as $$
  update canteen_private.order_emails set
    sent_at = case when p_error is null then now() else null end,
    last_error = left(p_error, 500),
    available_at = now() + interval '1 minute' * least(60, power(2, least(p_attempt, 6)))
  where id = p_id and attempts = p_attempt and sent_at is null;
$$;
revoke all on function public.claim_canteen_emails(), public.finish_canteen_email(uuid,integer,text)
  from public, anon, authenticated;
grant execute on function public.claim_canteen_emails(), public.finish_canteen_email(uuid,integer,text) to service_role;
select cron.schedule('canteen-expire-orders', '5 seconds', 'select canteen_private.expire_orders()');
commit;
