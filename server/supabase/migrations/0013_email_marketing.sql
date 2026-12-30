-- Email marketing with Brevo (Admin → Email marketing).
-- Everything starts OFF: nothing is synced and no event is sent until the owner switches it on.
-- Safe to run more than once.

create table if not exists email_marketing (
  id smallint primary key default 1 check (id = 1),
  -- Switches (all off to start)
  sync_contacts boolean not null default false,   -- subscribers + their order details to Brevo
  checkout_events boolean not null default false, -- "checkout_started" (abandoned checkout emails)
  order_events boolean not null default false,    -- "order_paid" / "order_delivered" (after-purchase, win-back)
  -- Brevo set-up and status
  fields_ready boolean not null default false,    -- custom contact fields created in Brevo
  webhook_token text not null default replace(gen_random_uuid()::text, '-', ''),
  last_sync_at timestamptz,
  last_sync_count int,
  last_event_at timestamptz,
  last_event_name text,
  last_error text,
  last_error_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into email_marketing (id) values (1) on conflict do nothing;
alter table email_marketing enable row level security;

-- Unsubscribes and complaints from Brevo, so the site never adds those people back
alter table users add column if not exists marketing_opted_out_at timestamptz;

-- One row per person who agreed to marketing emails, with their order details.
-- Consent = a newsletter subscriber who hasn't unsubscribed, or a customer account with "send me offers" ticked.
create or replace view marketing_contacts as
with consent as (
  select lower(n.email::text) as email, n.source, n.created_at
    from newsletter_subscribers n
   where n.unsubscribed_at is null
  union all
  select lower(u.email::text), 'account', u.created_at
    from users u
   where u.marketing_opt_in and u.marketing_opted_out_at is null
),
people as (
  select email, min(created_at) as subscribed_at, (array_agg(source order by created_at))[1] as source
    from consent group by email
),
paid as (
  select lower(o.email::text) as email, o.id, o.total, o.paid_at, o.created_at, o.fullname,
         o.shipping_address->>'state' as state, o.shipping_address->>'city' as city
    from orders o
   where o.status in ('paid', 'processing', 'shipped', 'delivered')
),
stats as (
  select email,
         count(*)::int as orders_count,
         coalesce(sum(total), 0)::int as total_spent,
         min(coalesce(paid_at, created_at)) as first_order_at,
         max(coalesce(paid_at, created_at)) as last_order_at,
         (array_agg(fullname order by coalesce(paid_at, created_at) desc))[1] as last_name_used,
         (array_agg(state order by coalesce(paid_at, created_at) desc))[1] as state,
         (array_agg(city order by coalesce(paid_at, created_at) desc))[1] as city
    from paid group by email
),
fav as (
  select distinct on (p.email) p.email, coalesce(parent.name, c.name) as category
    from paid p
    join order_items oi on oi.order_id = p.id
    join products pr on pr.id = oi.product_id
    left join categories c on c.id = pr.category_id
    left join categories parent on parent.id = c.parent_id
   group by p.email, coalesce(parent.name, c.name)
   order by p.email, sum(oi.quantity) desc
)
select pe.email,
       pe.source,
       pe.subscribed_at,
       coalesce(u.fullname, s.last_name_used) as fullname,
       coalesce(s.orders_count, 0) as orders_count,
       coalesce(s.total_spent, 0) as total_spent,
       s.first_order_at,
       s.last_order_at,
       s.state,
       s.city,
       f.category as favourite_category
  from people pe
  left join users u on lower(u.email::text) = pe.email
  left join stats s on s.email = pe.email
  left join fav f on f.email = pe.email
 where not exists (select 1 from users x where lower(x.email::text) = pe.email and x.marketing_opted_out_at is not null);

revoke all on marketing_contacts from anon, authenticated;
