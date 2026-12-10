-- Products get a real Archived state, separate from Draft.
--   Active   = is_active
--   Draft    = not active, archived_at is null   (not finished yet)
--   Archived = not active, archived_at set       (retired; history kept; can be restored)
-- Safe to re-run.

alter table products add column if not exists archived_at timestamptz;

-- product_catalog selects p.*, which Postgres fixes when the view is created,
-- so the view is rebuilt (same definition as 0002) to include archived_at.
drop view if exists product_catalog;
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

create index if not exists products_archived on products (archived_at) where archived_at is not null;
