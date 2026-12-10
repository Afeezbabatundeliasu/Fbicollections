-- FBI Collections — initial schema
-- Run in Supabase: SQL Editor → paste → Run (or `supabase db push`).
-- The Express server talks to these tables with the service_role key, so RLS is
-- enabled with NO policies: the public anon key can read/write nothing.

create extension if not exists pgcrypto;
create extension if not exists citext;
create extension if not exists pg_trgm;

-- ───────────────────────── Users & auth ─────────────────────────
create table users (
  id uuid primary key default gen_random_uuid(),
  fullname text not null,
  email citext not null unique,
  phone text,
  password_hash text,
  google_id text unique,
  avatar_url text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  email_verified boolean not null default false,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table otp_codes (
  id uuid primary key default gen_random_uuid(),
  email citext not null,
  purpose text not null check (purpose in ('verify_email', 'reset_password', 'guest_orders')),
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index otp_codes_lookup on otp_codes (email, purpose, created_at desc);

create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  label text not null default 'Home',
  fullname text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  city text not null,
  state text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user on addresses (user_id);

-- express-session store (connect-pg-simple)
create table "session" (
  sid varchar not null primary key,
  sess json not null,
  expire timestamp(6) not null
);
create index session_expire on "session" (expire);

-- ───────────────────────── Catalogue ─────────────────────────
create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  sort int not null default 0
);

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  details text[] not null default '{}',
  category_id uuid references categories(id) on delete set null,
  gender text not null default 'unisex' check (gender in ('men', 'women', 'unisex')),
  price int not null check (price >= 0),               -- whole naira
  compare_at_price int check (compare_at_price is null or compare_at_price > price),
  is_active boolean not null default true,
  is_featured boolean not null default false,
  tags text[] not null default '{}',
  rating_avg numeric(2,1) not null default 0,
  rating_count int not null default 0,
  sold_count int not null default 0,
  search_text text generated always as (lower(name || ' ' || description)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category on products (category_id) where is_active;
create index products_search on products using gin (search_text gin_trgm_ops);

create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  url text not null,
  public_id text,
  alt text not null default '',
  sort int not null default 0
);
create index product_images_product on product_images (product_id, sort);

create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  size text not null,
  color text not null,
  color_hex text not null default '#16130F',
  sku text not null unique,
  stock int not null default 0 check (stock >= 0),
  unique (product_id, size, color)
);
create index product_variants_product on product_variants (product_id);

-- Flattened, filterable catalogue: one row per product with its sizes, colours,
-- stock and first two images, so listing queries never N+1.
create view product_catalog with (security_invoker = true) as
select
  p.*,
  c.slug as category_slug,
  c.name as category_name,
  coalesce(array_agg(distinct v.size) filter (where v.id is not null), '{}') as sizes,
  coalesce(array_agg(distinct v.size) filter (where v.stock > 0), '{}') as sizes_in_stock,
  coalesce(array_agg(distinct v.color) filter (where v.id is not null), '{}') as colors,
  coalesce(sum(v.stock), 0)::int as total_stock,
  (select i.url from product_images i where i.product_id = p.id order by i.sort limit 1) as image_url,
  (select i.url from product_images i where i.product_id = p.id order by i.sort offset 1 limit 1) as hover_image_url
from products p
left join categories c on c.id = p.category_id
left join product_variants v on v.product_id = p.id
group by p.id, c.slug, c.name;

create table wishlists (
  user_id uuid not null references users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  title text not null,
  body text not null,
  size_bought text,
  fit text check (fit in ('small', 'true', 'large')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  verified_purchase boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index reviews_product on reviews (product_id, status, created_at desc);

-- Keep products.rating_avg / rating_count in sync with APPROVED reviews only.
create or replace function refresh_product_rating() returns trigger language plpgsql as $$
declare pid uuid := coalesce(new.product_id, old.product_id);
begin
  update products set
    rating_avg = coalesce((select round(avg(rating)::numeric, 1) from reviews where product_id = pid and status = 'approved'), 0),
    rating_count = (select count(*) from reviews where product_id = pid and status = 'approved')
  where id = pid;
  return null;
end $$;
create trigger reviews_rating after insert or update or delete on reviews
for each row execute function refresh_product_rating();

-- ───────────────────────── Delivery ─────────────────────────
create table delivery_zones (
  state text primary key,
  fee int not null,
  eta_min_days int not null,
  eta_max_days int not null,
  free_threshold int            -- free delivery at/above this subtotal; null = never free
);

-- ───────────────────────── Orders ─────────────────────────
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references users(id) on delete set null,
  email citext not null,
  fullname text not null,
  phone text not null,
  shipping_address jsonb not null,   -- { line1, line2, city, state }
  subtotal int not null,
  delivery_fee int not null,
  discount int not null default 0,
  total int not null,
  status text not null default 'pending' check (status in
    ('pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'failed', 'refund_pending', 'refunded')),
  payment_channel text,              -- card | bank_transfer (from Paystack)
  paystack_reference text not null unique,
  paystack_access_code text,
  tracking_number text,
  courier text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user on orders (user_id, created_at desc);
create index orders_email on orders (email, created_at desc);
create index orders_status on orders (status, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  variant_id uuid references product_variants(id) on delete set null,
  product_name text not null,
  product_slug text not null,
  size text not null,
  color text not null,
  image_url text,
  unit_price int not null,
  quantity int not null check (quantity > 0)
);
create index order_items_order on order_items (order_id);

create table order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  status text not null,
  note text,
  created_at timestamptz not null default now()
);
create index order_events_order on order_events (order_id, created_at);

-- Atomically decrement stock for every line of a paid order and mark it paid.
-- Raises 'OUT_OF_STOCK' (and changes nothing) if any line can no longer be filled,
-- so two shoppers can never both buy the last unit.
create or replace function confirm_order_payment(p_order_id uuid, p_channel text)
returns text language plpgsql as $$
declare
  o orders%rowtype;
  item record;
begin
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status <> 'pending' then return o.status; end if;   -- idempotent

  for item in select variant_id, quantity, product_id from order_items where order_id = p_order_id loop
    update product_variants set stock = stock - item.quantity
      where id = item.variant_id and stock >= item.quantity;
    if not found then raise exception 'OUT_OF_STOCK'; end if;
    update products set sold_count = sold_count + item.quantity where id = item.product_id;
  end loop;

  update orders set status = 'paid', payment_channel = p_channel, paid_at = now(), updated_at = now()
    where id = p_order_id;
  insert into order_events (order_id, status, note) values (p_order_id, 'paid', 'Payment confirmed');
  return 'paid';
end $$;

-- Put stock back when a paid order is cancelled.
create or replace function restock_order(p_order_id uuid) returns void language plpgsql as $$
declare item record;
begin
  for item in select variant_id, quantity from order_items where order_id = p_order_id loop
    update product_variants set stock = stock + item.quantity where id = item.variant_id;
  end loop;
end $$;

-- ───────────────────────── Email queue ─────────────────────────
create table email_queue (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  subject text not null,
  html text not null,
  priority text not null default 'normal' check (priority in ('high', 'normal')),
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  retry_count int not null default 0,
  next_retry_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now()
);
create index email_queue_due on email_queue (status, next_retry_at);

-- ───────────────────────── RLS: lock everything to service_role ─────────────────────────
alter table users enable row level security;
alter table otp_codes enable row level security;
alter table addresses enable row level security;
alter table "session" enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table product_images enable row level security;
alter table product_variants enable row level security;
alter table wishlists enable row level security;
alter table reviews enable row level security;
alter table delivery_zones enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_events enable row level security;
alter table email_queue enable row level security;

-- ───────────────────────── Grants: server (service_role) access ─────────────────────────
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on functions to service_role;
