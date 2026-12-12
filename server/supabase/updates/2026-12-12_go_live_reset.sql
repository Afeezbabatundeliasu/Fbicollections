-- ════════════════════════════════════════════════════════════════════════════
-- FBI Collections: go-live reset (clears the dummy activity, keeps the shop)
-- ════════════════════════════════════════════════════════════════════════════
-- Run ONCE in Supabase → SQL editor, after taking a backup.
-- It runs as one unit: if any line fails, nothing is deleted.
--
-- KEPT:  products, photos, sizes/colours, prices, categories, delivery prices
--        and areas, homepage content, settings, Integrations, discount codes,
--        ALL user accounts (customers + admin/staff) and their saved addresses.
--
-- CLEARED: orders + order lines + order history, returns, coupon redemptions,
--        stock-change history, reviews (and product star ratings), wishlists,
--        back-in-stock alerts, newsletter subscribers, visitor counts,
--        login codes, the email log, the ad-events log.
-- RESET TO 0: every product's "sold" count, every discount's "times used".
--
-- NOT CHANGED: stock. The last query lists every size that is sold out
-- (stock 0) so you can enter real stock in Admin → Inventory.
-- ════════════════════════════════════════════════════════════════════════════

begin;

-- One statement for all linked tables. No CASCADE on purpose: if any other
-- table pointed at these, Postgres would stop with an error instead of
-- quietly deleting it.
truncate table
  return_items,
  return_requests,
  order_events,
  discount_redemptions,
  stock_movements,
  order_items,
  orders,
  reviews,
  wishlists,
  stock_alerts,
  newsletter_subscribers,
  daily_sessions,
  email_queue,
  otp_codes,
  marketing_events_log
restart identity;

-- Counters that were built up by the dummy orders and reviews
update products set sold_count = 0, rating_avg = 0, rating_count = 0
  where sold_count <> 0 or rating_avg <> 0 or rating_count <> 0;

update discounts set used_count = 0 where used_count <> 0;

-- Integrations status lines (the events they describe were test events)
update marketing_integrations
  set last_event_at = null, last_event_name = null, last_error = null, last_error_at = null;

commit;

-- ── Check: these should all be 0 ─────────────────────────────────────────────
select
  (select count(*) from orders)                         as orders,
  (select count(*) from reviews)                        as reviews,
  (select count(*) from products where sold_count > 0)  as products_with_sales,
  (select count(*) from products)                       as products_kept,
  (select count(*) from users)                          as accounts_kept;

-- ── Sold-out sizes: enter real stock for these in Admin → Inventory ──────────
select
  p.name                                   as product,
  v.size,
  v.color,
  v.sku,
  case when p.is_active then 'Live'
       when p.archived_at is not null then 'Archived'
       else 'Draft' end                    as status
from product_variants v
join products p on p.id = v.product_id
where v.stock = 0
order by p.name, v.color, v.size;
