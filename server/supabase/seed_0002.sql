-- FBI Collections — seed for 0002 (women-only catalogue).
-- ⚠ Replaces ALL categories and products with the women's catalogue below.
--   Past orders keep their item snapshots (name, size, price), so they're safe.
--   Run once, right after 0002_admin_and_women_catalogue.sql.

delete from products;
delete from categories;

-- ───────────────────────── Category tree ─────────────────────────
insert into categories (name, slug, description, sort) values
  ('Dresses', 'dresses', 'Party, bandage, corporate and casual dresses.', 1),
  ('Tops', 'tops', 'Shirts, tank tops and everyday basics.', 2),
  ('Bottoms', 'bottoms', 'Jeans, jorts, palazzos and tailored trousers.', 3),
  ('Sets', 'sets', '2-piece sets and travel-ready co-ords.', 4);

insert into categories (name, slug, parent_id, sort)
select v.name, v.slug, p.id, v.sort
from (values
  ('Party dresses', 'party-dresses', 'dresses', 1),
  ('Bandage dresses', 'bandage-dresses', 'dresses', 2),
  ('Corporate dresses', 'corporate-dresses', 'dresses', 3),
  ('Casual dresses', 'casual-dresses', 'dresses', 4),
  ('Shirts', 'shirts', 'tops', 1),
  ('Tank tops', 'tank-tops', 'tops', 2),
  ('Basic tops', 'basic-tops', 'tops', 3),
  ('Jeans trousers', 'jeans-trousers', 'bottoms', 1),
  ('Jorts', 'jorts', 'bottoms', 2),
  ('Palazzo pants', 'palazzo-pants', 'bottoms', 3),
  ('Plain trousers', 'plain-trousers', 'bottoms', 4),
  ('2-piece sets', 'two-piece-sets', 'sets', 1),
  ('Travel sets', 'travel-sets', 'sets', 2)
) as v(name, slug, parent, sort)
join categories p on p.slug = v.parent;

-- ───────────────────────── Products ─────────────────────────
insert into products (name, slug, description, details, category_id, price, compare_at_price, cost_price, is_featured, tags, occasions, collections)
select v.name, v.slug, v.description, v.details, c.id, v.price, v.compare_at, v.cost, v.featured, v.tags, v.occasions, v.collections
from (values
  ('Lagos Night Sequin Mini', 'lagos-night-sequin-mini', 'An all-over sequin mini with a square neckline and thin adjustable straps. Fully lined so it moves without scratching.',
    array['Sequin on mesh, fully lined', 'Adjustable straps', 'Concealed back zip', 'Spot clean only'], 'party-dresses', 62000, null::int, 31000, true,
    array['sequin', 'mini'], array['Party & owambe'], array['The Lagos Edit']),
  ('Owambe Ruched Bandage Dress', 'owambe-ruched-bandage-dress', 'A body-sculpting bandage dress with ruching at the waist and a midi hem. Holds you in all night.',
    array['Thick stretch bandage knit', 'Ruched waist', 'Midi length', 'Hand wash cold'], 'bandage-dresses', 48000, null::int, 22000, true,
    array['bandage', 'midi'], array['Party & owambe'], array['The Lagos Edit']),
  ('Ikoyi Tailored Sheath Dress', 'ikoyi-tailored-sheath-dress', 'A sharp sheath dress with a boat neck and back vent, cut for long days in the office and dinner after.',
    array['Stretch crepe suiting', 'Boat neckline, back vent', 'Knee length', 'Dry clean'], 'corporate-dresses', 42000, null::int, 19000, false,
    array['workwear', 'sheath'], array['Office / corporate'], array[]::text[]),
  ('Adaeze Linen Wrap Dress', 'adaeze-linen-wrap-dress', 'A breezy wrap dress in 100% Nigerian-woven linen with a self-tie waist, flutter sleeves and a midi hem. Lined bodice, no-gape front.',
    array['100% linen', 'Self-tie waist', 'Midi length, 118cm', 'Machine wash cold'], 'casual-dresses', 38500, 48000, 16200, true,
    array['linen', 'wrap', 'midi'], array['Casual & weekend', 'Office / corporate'], array['Linen season']),
  ('Eko Ribbed Knit Midi Dress', 'eko-ribbed-knit-midi-dress', 'A soft ribbed knit midi that skims the body, with a scoop neck and side slit.',
    array['Viscose-blend rib knit', 'Scoop neck, side slit', 'Midi length', 'Machine wash gentle'], 'casual-dresses', 45000, null::int, 20000, false,
    array['knit', 'midi'], array['Casual & weekend'], array[]::text[]),
  ('Lekki Oversized Poplin Shirt', 'lekki-oversized-poplin-shirt', 'A crisp oversized shirt in cotton poplin with dropped shoulders. Wear it buttoned, knotted or open over a tank.',
    array['100% cotton poplin', 'Dropped shoulders', 'Curved hem', 'Machine wash'], 'shirts', 24000, null::int, 9500, false,
    array['shirt', 'cotton'], array['Office / corporate', 'Casual & weekend'], array['Linen season']),
  ('Enugu Puff-Sleeve Blouse', 'enugu-puff-sleeve-blouse', 'A sweet puff-sleeve blouse with a sweetheart neckline and covered buttons.',
    array['Cotton voile', 'Elasticated cuffs', 'Covered buttons', 'Hand wash'], 'shirts', 26000, null::int, 10500, false,
    array['blouse'], array['Office / corporate'], array[]::text[]),
  ('Yaba Ribbed Tank Top', 'yaba-ribbed-tank-top', 'The everyday rib tank with a high neck. Layer it or wear it alone.',
    array['Cotton-stretch rib', 'High neck', 'Slim fit', 'Machine wash'], 'tank-tops', 12500, null::int, 4000, false,
    array['tank', 'basics'], array['Casual & weekend'], array[]::text[]),
  ('Surulere Everyday Tee', 'surulere-everyday-tee', 'A boxy heavyweight tee with a ribbed crew neck that keeps its shape wash after wash.',
    array['240gsm cotton jersey', 'Boxy fit', 'Ribbed crew neck', 'Machine wash'], 'basic-tops', 11000, 14000, 3800, false,
    array['tee', 'basics'], array['Casual & weekend', 'Travel'], array[]::text[]),
  ('Ajah Wide-Leg Jeans', 'ajah-wide-leg-jeans', 'High-rise wide-leg jeans in rigid denim with a full-length hem.',
    array['100% cotton denim', 'High rise, wide leg', '5 pockets', 'Machine wash cold, inside out'], 'jeans-trousers', 32000, null::int, 13000, true,
    array['denim', 'wide-leg'], array['Casual & weekend', 'Travel'], array[]::text[]),
  ('Bar Beach Denim Jorts', 'bar-beach-denim-jorts', 'Relaxed knee-length denim shorts with a raw hem. Made for hot afternoons.',
    array['Cotton denim', 'Knee length, raw hem', 'Mid rise', 'Machine wash cold'], 'jorts', 19500, null::int, 7500, false,
    array['denim', 'shorts'], array['Casual & weekend'], array[]::text[]),
  ('Ikoyi Pleated Palazzo Pants', 'ikoyi-pleated-palazzo-pants', 'Flowing pleated palazzos with an elastic back waist. Cool, comfortable and polished.',
    array['Crepe', 'Elastic back waist', 'Side pockets', 'Machine wash gentle'], 'palazzo-pants', 28000, null::int, 11000, false,
    array['palazzo', 'pleated'], array['Office / corporate', 'Travel'], array['Linen season']),
  ('Marina Straight Plain Trousers', 'marina-straight-plain-trousers', 'Straight-leg tailored trousers with a pressed crease and hook-and-bar fastening.',
    array['Stretch suiting', 'Straight leg, pressed crease', 'Belt loops', 'Dry clean'], 'plain-trousers', 27500, null::int, 11000, false,
    array['tailored', 'trousers'], array['Office / corporate'], array[]::text[]),
  ('Calabar Crochet Co-ord Set', 'calabar-crochet-co-ord-set', 'A hand-crocheted cropped top and matching midi skirt. Lined where it matters.',
    array['Cotton crochet, part lined', 'Top + midi skirt', 'Elastic waist skirt', 'Hand wash cold'], 'two-piece-sets', 56000, null::int, 25000, true,
    array['crochet', 'co-ord'], array['Party & owambe', 'Casual & weekend'], array['The Lagos Edit']),
  ('Lekki Lounge 2-Piece Set', 'lekki-lounge-2-piece-set', 'A relaxed shirt and wide trouser set in soft modal. Dressed up or down.',
    array['Modal blend', 'Camp-collar shirt + drawstring trousers', 'Machine wash'], 'two-piece-sets', 41000, 52000, 17000, false,
    array['lounge', 'set'], array['Casual & weekend', 'Travel'], array[]::text[]),
  ('Abuja Linen Travel Set', 'abuja-linen-travel-set', 'A crease-friendly linen blazer and trouser set that packs flat and lands looking sharp.',
    array['Linen-viscose blend', 'Unlined blazer + elastic-back trousers', 'Machine wash cold'], 'travel-sets', 64000, null::int, 28000, false,
    array['linen', 'travel'], array['Travel', 'Office / corporate'], array['Linen season'])
) as v(name, slug, description, details, category, price, compare_at, cost, featured, tags, occasions, collections)
join categories c on c.slug = v.category;

-- Variants: UK sizes 6–16 in 2–3 colours each, with realistic, uneven stock (a few sold out).
insert into product_variants (product_id, size, color, color_hex, sku, stock)
select p.id, s.size, col.color, col.hex,
  'FBI-' || upper(left(replace(p.slug, '-', ''), 6)) || '-' || upper(left(col.color, 3)) || '-' || s.size,
  case when abs(hashtext(p.slug || s.size || col.color)) % 9 = 0 then 0 else abs(hashtext(p.slug || col.color || s.size)) % 14 + 1 end
from products p
join (values
  ('lagos-night-sequin-mini', 'Black', '#16130F'), ('lagos-night-sequin-mini', 'Champagne', '#E6D5B0'),
  ('owambe-ruched-bandage-dress', 'Wine', '#5A1F2A'), ('owambe-ruched-bandage-dress', 'Emerald', '#1F5C45'), ('owambe-ruched-bandage-dress', 'Black', '#16130F'),
  ('ikoyi-tailored-sheath-dress', 'Navy', '#1E2A44'), ('ikoyi-tailored-sheath-dress', 'Black', '#16130F'),
  ('adaeze-linen-wrap-dress', 'Sand', '#D8C3A0'), ('adaeze-linen-wrap-dress', 'Black', '#16130F'), ('adaeze-linen-wrap-dress', 'Olive', '#6B6A3A'),
  ('eko-ribbed-knit-midi-dress', 'Camel', '#B8865A'), ('eko-ribbed-knit-midi-dress', 'Black', '#16130F'),
  ('lekki-oversized-poplin-shirt', 'White', '#FFFFFF'), ('lekki-oversized-poplin-shirt', 'Sky', '#9DB4D3'),
  ('enugu-puff-sleeve-blouse', 'Ivory', '#F4EFE6'), ('enugu-puff-sleeve-blouse', 'Blush', '#E8C4B8'),
  ('yaba-ribbed-tank-top', 'Black', '#16130F'), ('yaba-ribbed-tank-top', 'White', '#FFFFFF'), ('yaba-ribbed-tank-top', 'Mocha', '#7A5A44'),
  ('surulere-everyday-tee', 'White', '#FFFFFF'), ('surulere-everyday-tee', 'Black', '#16130F'),
  ('ajah-wide-leg-jeans', 'Mid blue', '#5B7BA6'), ('ajah-wide-leg-jeans', 'Black', '#16130F'),
  ('bar-beach-denim-jorts', 'Light blue', '#9DB4D3'), ('bar-beach-denim-jorts', 'Black', '#16130F'),
  ('ikoyi-pleated-palazzo-pants', 'Black', '#16130F'), ('ikoyi-pleated-palazzo-pants', 'Taupe', '#A39382'),
  ('marina-straight-plain-trousers', 'Black', '#16130F'), ('marina-straight-plain-trousers', 'Stone', '#CFC6B6'),
  ('calabar-crochet-co-ord-set', 'Cream', '#F3EBDA'), ('calabar-crochet-co-ord-set', 'Terracotta', '#B5643C'),
  ('lekki-lounge-2-piece-set', 'Sage', '#9AAE94'), ('lekki-lounge-2-piece-set', 'Sand', '#D8C3A0'),
  ('abuja-linen-travel-set', 'Sand', '#D8C3A0'), ('abuja-linen-travel-set', 'Black', '#16130F')
) as col(slug, color, hex) on col.slug = p.slug
cross join (values ('6'), ('8'), ('10'), ('12'), ('14'), ('16')) as s(size);

-- ───────────────────────── Discounts (codes used in the design) ─────────────────────────
insert into discounts (code, description, type, value, min_order, first_order_only, exclude_sale_items, ends_at, per_customer_limit)
values ('WELCOME10', '10% off first order', 'percent', 10, 0, true, true, '2026-12-31 23:59:59+01', 1)
on conflict (code) do nothing;
-- (No free-delivery codes: FBI doesn't offer free delivery.)

-- ───────────────────────── Homepage content (Content & banners) ─────────────────────────
insert into site_content (key, draft, published, published_at) values ('homepage', '{
  "announcement": { "enabled": true, "message": "End of Year Sale · up to 50% off" },
  "hero": {
    "eyebrow": "New season · Harmattan 2026",
    "headline": "Wear confidence, every day.",
    "subtext": "Tailored essentials and statement pieces from ₦11,000 — made for Lagos heat, owambe nights and everything in between.",
    "primaryLabel": "Shop dresses", "primaryLink": "/shop?category=dresses",
    "secondaryLabel": "Shop new in", "secondaryLink": "/shop?category=new-in",
    "imageUrl": null, "showFrom": null, "until": null
  },
  "promo": { "eyebrow": "New here?", "title": "Get 10% off your first order", "body": "Use code WELCOME10 at checkout. Full-price items only, until 31 Dec 2026.", "code": "WELCOME10" },
  "lookbook": { "eyebrow": "Lookbook", "title": "The Lagos Edit", "body": "Twelve pieces styled three ways — from Monday meetings in VI to Saturday owambe in Surulere.", "imageUrl": null, "collection": "The Lagos Edit" },
  "testimonials": [
    { "quote": "Quality I''d expect from twice the price. My dress arrived in Port Harcourt in two days, beautifully packed.", "name": "Ngozi A.", "city": "Port Harcourt" },
    { "quote": "The wide-leg trousers are my new office uniform. Ordered at 9am, delivered in Yaba by evening.", "name": "Funmi O.", "city": "Lagos" },
    { "quote": "Returns were painless — swapped an M for an L at the Lekki store in five minutes.", "name": "Ibrahim S.", "city": "Abuja" }
  ],
  "ugc": [],
  "newsletter": { "title": "Be first to the next drop", "body": "Join 38,000 members for early access to new collections, restocks and members-only sales." },
  "sections": [
    { "key": "hero", "label": "Hero banner", "visible": true },
    { "key": "trust", "label": "Trust strip", "visible": true },
    { "key": "categories", "label": "Featured categories", "visible": true },
    { "key": "new_arrivals", "label": "New arrivals", "visible": true },
    { "key": "promo", "label": "Promo — WELCOME10", "visible": true },
    { "key": "best_sellers", "label": "Best sellers", "visible": true },
    { "key": "lookbook", "label": "Lookbook — The Lagos Edit", "visible": true },
    { "key": "testimonials", "label": "Testimonials", "visible": true },
    { "key": "instagram", "label": "Instagram feed", "visible": false },
    { "key": "newsletter", "label": "Newsletter", "visible": true }
  ]
}'::jsonb, '{}'::jsonb, null)
on conflict (key) do nothing;
update site_content set published = draft, published_at = now() where key = 'homepage' and published = '{}'::jsonb;
