-- FBI Collections — 0002: women-only catalogue, staff roles, admin modules.
-- Run AFTER 0001_init.sql, in the Supabase SQL Editor (paste → Run).
-- Non-destructive for orders/users. Demo products are replaced by seed_0002.sql (run next).

-- ───────────────────────── Staff roles ─────────────────────────
alter table users drop constraint if exists users_role_check;
update users set role = 'owner' where role = 'admin';
alter table users add constraint users_role_check
  check (role in ('customer', 'owner', 'store_manager', 'fulfilment', 'content_editor', 'customer_care'));
alter table users
  add column if not exists staff_status text check (staff_status in ('active', 'pending', 'disabled')),
  add column if not exists last_active_at timestamptz,
  add column if not exists birthday date,
  add column if not exists admin_note text,
  add column if not exists marketing_sms boolean not null default false,
  add column if not exists marketing_whatsapp boolean not null default false;
update users set staff_status = 'active' where role <> 'customer' and staff_status is null;

create table if not exists staff_invites (
  id uuid primary key default gen_random_uuid(),
  email citext not null,
  role text not null check (role in ('owner', 'store_manager', 'fulfilment', 'content_editor', 'customer_care')),
  token_hash text not null,
  invited_by uuid references users(id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists staff_invites_email on staff_invites (email);

-- ───────────────────────── Categories → tree ─────────────────────────
alter table categories
  add column if not exists parent_id uuid references categories(id) on delete cascade,
  add column if not exists is_active boolean not null default true,
  add column if not exists show_in_nav boolean not null default true;
create index if not exists categories_parent on categories (parent_id, sort);

-- ───────────────────────── Products ─────────────────────────
-- The catalogue view selects p.*, so drop it before changing product columns.
drop view if exists product_catalog;

alter table products drop column if exists gender;
alter table products
  add column if not exists cost_price int check (cost_price is null or cost_price >= 0),
  add column if not exists publish_at timestamptz,
  add column if not exists occasions text[] not null default '{}',
  add column if not exists collections text[] not null default '{}',
  add column if not exists track_quantity boolean not null default true,
  add column if not exists continue_selling boolean not null default false,
  add column if not exists low_stock_threshold int not null default 3,
  add column if not exists updated_by uuid references users(id) on delete set null;

alter table product_variants
  add column if not exists incoming_qty int not null default 0 check (incoming_qty >= 0),
  add column if not exists incoming_due date;

-- Catalogue view: sub-type + its parent category, live flag (handles scheduled publish).
create view product_catalog with (security_invoker = true) as
select
  p.*,
  c.slug as category_slug,
  c.name as category_name,
  pc.slug as parent_category_slug,
  pc.name as parent_category_name,
  (p.is_active and (p.publish_at is null or p.publish_at <= now())) as is_live,
  coalesce(array_agg(distinct v.size) filter (where v.id is not null), '{}') as sizes,
  coalesce(array_agg(distinct v.size) filter (where v.stock > 0), '{}') as sizes_in_stock,
  coalesce(array_agg(distinct v.color) filter (where v.id is not null), '{}') as colors,
  coalesce(sum(v.stock), 0)::int as total_stock,
  (select i.url from product_images i where i.product_id = p.id order by i.sort limit 1) as image_url,
  (select i.url from product_images i where i.product_id = p.id order by i.sort offset 1 limit 1) as hover_image_url
from products p
left join categories c on c.id = p.category_id
left join categories pc on pc.id = c.parent_id
left join product_variants v on v.product_id = p.id
group by p.id, c.slug, c.name, pc.slug, pc.name;

-- ───────────────────────── Inventory log ─────────────────────────
create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  change int not null,
  reason text not null check (reason in ('received', 'count', 'sale', 'return', 'cancelled', 'correction')),
  note text,
  user_id uuid references users(id) on delete set null,
  order_id uuid references orders(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_variant on stock_movements (variant_id, created_at desc);

-- ───────────────────────── Delivery: zones with methods ─────────────────────────
create table if not exists shipping_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  states text[] not null,
  standard_fee int not null check (standard_fee >= 0),
  express_fee int check (express_fee is null or express_fee >= 0),   -- null = no express in this zone
  eta_min_days int not null,
  eta_max_days int not null,
  free_threshold int,                                               -- free standard delivery at/above
  sort int not null default 0
);
create index if not exists shipping_zones_states on shipping_zones using gin (states);

insert into shipping_zones (name, states, standard_fee, express_fee, eta_min_days, eta_max_days, free_threshold, sort)
select * from (values
  ('Lagos', array['Lagos'], 3500, 6000, 1, 2, 50000, 0),
  ('Major cities', array['FCT', 'Rivers', 'Oyo'], 5500, null::int, 2, 3, 80000, 1),
  ('South & East', array['Ogun', 'Osun', 'Ondo', 'Ekiti', 'Edo', 'Delta', 'Bayelsa', 'Cross River', 'Akwa Ibom', 'Abia', 'Anambra', 'Ebonyi', 'Enugu', 'Imo'], 7500, null::int, 3, 5, 100000, 2),
  ('North', array['Kwara', 'Kogi', 'Niger', 'Nasarawa', 'Benue', 'Plateau', 'Kaduna', 'Kano', 'Katsina', 'Jigawa', 'Bauchi', 'Gombe', 'Adamawa', 'Taraba', 'Borno', 'Yobe', 'Kebbi', 'Sokoto', 'Zamfara'], 7500, null::int, 3, 5, 100000, 3)
) as z(name, states, standard_fee, express_fee, eta_min_days, eta_max_days, free_threshold, sort)
where not exists (select 1 from shipping_zones);

drop table if exists delivery_zones;

-- ───────────────────────── Discounts ─────────────────────────
create table if not exists discounts (
  id uuid primary key default gen_random_uuid(),
  code citext not null unique,
  description text not null default '',
  type text not null check (type in ('percent', 'fixed', 'free_delivery')),
  value int not null default 0 check (value >= 0),        -- percent (1–100) or naira
  min_order int not null default 0,
  zone_id uuid references shipping_zones(id) on delete set null, -- free_delivery limited to a zone
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit int,                                        -- null = unlimited
  per_customer_limit int not null default 1,
  first_order_only boolean not null default false,
  exclude_sale_items boolean not null default false,
  status text not null default 'active' check (status in ('active', 'draft')),
  used_count int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists discount_redemptions (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references discounts(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  email citext not null,
  amount int not null,
  created_at timestamptz not null default now(),
  unique (discount_id, order_id)
);
create index if not exists discount_redemptions_email on discount_redemptions (discount_id, email);

-- ───────────────────────── Orders ─────────────────────────
alter table orders
  add column if not exists delivery_method text not null default 'standard' check (delivery_method in ('standard', 'express', 'pickup')),
  add column if not exists discount_code text,
  add column if not exists discount_id uuid references discounts(id) on delete set null,
  add column if not exists internal_note text,
  add column if not exists refunded_amount int not null default 0;
alter table order_events add column if not exists actor text;   -- 'Customer', 'System', or staff name

-- Stock functions now write to the inventory log.
create or replace function confirm_order_payment(p_order_id uuid, p_channel text)
returns text language plpgsql as $$
declare
  o orders%rowtype;
  item record;
begin
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status <> 'pending' then return o.status; end if;

  for item in select variant_id, quantity, product_id from order_items where order_id = p_order_id loop
    update product_variants set stock = stock - item.quantity
      where id = item.variant_id and stock >= item.quantity;
    if not found then raise exception 'OUT_OF_STOCK'; end if;
    update products set sold_count = sold_count + item.quantity where id = item.product_id;
    insert into stock_movements (variant_id, change, reason, order_id) values (item.variant_id, -item.quantity, 'sale', p_order_id);
  end loop;

  update orders set status = 'paid', payment_channel = p_channel, paid_at = now(), updated_at = now() where id = p_order_id;
  insert into order_events (order_id, status, note, actor) values (p_order_id, 'paid', 'Payment confirmed', 'System');
  if o.discount_id is not null then
    update discounts set used_count = used_count + 1 where id = o.discount_id;
  end if;
  return 'paid';
end $$;

create or replace function restock_order(p_order_id uuid) returns void language plpgsql as $$
declare item record;
begin
  for item in select variant_id, quantity from order_items where order_id = p_order_id and variant_id is not null loop
    update product_variants set stock = stock + item.quantity where id = item.variant_id;
    insert into stock_movements (variant_id, change, reason, order_id) values (item.variant_id, item.quantity, 'cancelled', p_order_id);
  end loop;
end $$;

-- Atomic manual adjustment from the Inventory screen (never lets stock go below 0).
create or replace function adjust_stock(p_variant_id uuid, p_change int, p_reason text, p_note text, p_user_id uuid)
returns int language plpgsql as $$
declare new_stock int;
begin
  update product_variants set stock = greatest(0, stock + p_change) where id = p_variant_id returning stock into new_stock;
  if not found then raise exception 'VARIANT_NOT_FOUND'; end if;
  insert into stock_movements (variant_id, change, reason, note, user_id) values (p_variant_id, p_change, p_reason, p_note, p_user_id);
  return new_stock;
end $$;

-- ───────────────────────── Returns ─────────────────────────
create table if not exists return_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  status text not null default 'requested' check (status in ('requested', 'approved', 'rejected', 'refunded')),
  reason text not null,
  note text,
  resolved_by uuid references users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists return_items (
  return_id uuid not null references return_requests(id) on delete cascade,
  order_item_id uuid not null references order_items(id) on delete cascade,
  quantity int not null check (quantity > 0),
  primary key (return_id, order_item_id)
);
create index if not exists return_requests_order on return_requests (order_id);

-- ───────────────────────── Reviews ─────────────────────────
alter table reviews
  add column if not exists admin_reply text,
  add column if not exists replied_at timestamptz,
  add column if not exists is_spam boolean not null default false;

-- ───────────────────────── Newsletter + back-in-stock ─────────────────────────
create table if not exists newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  source text not null default 'footer',
  brevo_synced boolean not null default false,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists stock_alerts (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  email citext not null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (variant_id, email)
);

-- ───────────────────────── Homepage content + settings ─────────────────────────
create table if not exists site_content (
  key text primary key,                 -- 'homepage'
  draft jsonb not null,
  published jsonb not null,
  published_at timestamptz,
  updated_by uuid references users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists store_settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'FBI Collections',
  support_email text not null default 'fbicollectionsltd@gmail.com',
  support_phone text not null default '+234 812 359 9686',
  business_address text not null default 'Breadfruit Plaza, 10 Davies Street, Balogun, Lagos Island, Lagos',
  vat_rate numeric(4,2) not null default 7.5,
  vat_inclusive boolean not null default true,
  pay_card boolean not null default true,
  pay_transfer boolean not null default true,
  pay_ussd boolean not null default false,
  notify_new_order boolean not null default true,
  notify_daily_summary boolean not null default true,
  notify_low_stock boolean not null default true,
  pickup_enabled boolean not null default true,
  pickup_location text not null default 'FBI Collections, Breadfruit Plaza, 10 Davies Street, Balogun, Lagos Island',
  pickup_ready_text text not null default '2 hours (orders before 6pm)',
  courier_partner text not null default 'GIG Logistics',
  express_cutoff text not null default '12:00',
  updated_at timestamptz not null default now()
);
insert into store_settings (id) values (1) on conflict do nothing;

-- ───────────────────────── Visits (conversion rate) ─────────────────────────
create table if not exists daily_sessions (
  day date not null,
  session_id text not null,
  primary key (day, session_id)
);

-- ───────────────────────── RLS + grants for the new tables ─────────────────────────
alter table staff_invites enable row level security;
alter table stock_movements enable row level security;
alter table shipping_zones enable row level security;
alter table discounts enable row level security;
alter table discount_redemptions enable row level security;
alter table return_requests enable row level security;
alter table return_items enable row level security;
alter table newsletter_subscribers enable row level security;
alter table stock_alerts enable row level security;
alter table site_content enable row level security;
alter table store_settings enable row level security;
alter table daily_sessions enable row level security;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;
