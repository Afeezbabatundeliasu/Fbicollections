-- FBI Collections — starter data. Safe to run once after 0001_init.sql.
-- Product photos are added from Admin → Products (uploads go to Cloudinary);
-- until then the storefront shows a branded 4:5 placeholder.

-- Stops with a clear message if this database is already past 0002 (which replaces delivery_zones).
do $$ begin
  if to_regclass('public.delivery_zones') is null then
    raise exception 'seed.sql is only for a brand-new database (run right after 0001). This database is already set up — skip seed.sql and seed_0002.sql.';
  end if;
end $$;

insert into categories (name, slug, description, sort) values
  ('Women', 'women', 'Dresses, two-pieces and tailoring for her.', 1),
  ('Men', 'men', 'Senators, kaftans, shirts and trousers.', 2),
  ('Accessories', 'accessories', 'Caps, bags and finishing touches.', 3),
  ('New In', 'new-in', 'This season''s latest drops.', 0);

-- 36 states + FCT. Lagos is free from ₦50,000.
insert into delivery_zones (state, fee, eta_min_days, eta_max_days, free_threshold) values
  ('Lagos', 3500, 1, 2, 50000),
  ('Ogun', 4500, 2, 3, null), ('Oyo', 5000, 2, 4, null), ('Osun', 5000, 2, 4, null),
  ('Ondo', 5000, 2, 4, null), ('Ekiti', 5000, 2, 4, null),
  ('FCT', 5000, 2, 3, 80000),
  ('Edo', 5500, 2, 4, null), ('Delta', 5500, 2, 4, null), ('Rivers', 5500, 2, 4, null),
  ('Anambra', 5500, 3, 5, null), ('Enugu', 5500, 3, 5, null), ('Imo', 5500, 3, 5, null),
  ('Abia', 5500, 3, 5, null), ('Ebonyi', 6000, 3, 5, null), ('Cross River', 6000, 3, 5, null),
  ('Akwa Ibom', 6000, 3, 5, null), ('Bayelsa', 6000, 3, 5, null),
  ('Kwara', 5500, 3, 5, null), ('Kogi', 6000, 3, 5, null), ('Niger', 6000, 3, 5, null),
  ('Nasarawa', 6000, 3, 5, null), ('Benue', 6000, 3, 5, null), ('Plateau', 6500, 3, 6, null),
  ('Kaduna', 6500, 3, 6, null), ('Kano', 6500, 3, 6, null), ('Katsina', 7000, 4, 7, null),
  ('Jigawa', 7000, 4, 7, null), ('Bauchi', 7000, 4, 7, null), ('Gombe', 7000, 4, 7, null),
  ('Adamawa', 7500, 4, 7, null), ('Taraba', 7500, 4, 7, null), ('Borno', 7500, 5, 8, null),
  ('Yobe', 7500, 5, 8, null), ('Kebbi', 7500, 5, 8, null), ('Sokoto', 7500, 5, 8, null),
  ('Zamfara', 7500, 5, 8, null);

with p as (
  insert into products (name, slug, description, details, category_id, gender, price, compare_at_price, is_featured, tags)
  values
    ('Linen Wrap Dress', 'linen-wrap-dress', 'A breathable midi wrap in washed linen with a self-tie waist and fluttered sleeves. Made for Lagos heat and long Sunday lunches.',
      array['100% washed linen', 'Self-tie waist, adjustable fit', 'Midi length, 118cm from shoulder', 'Machine wash cold, line dry'],
      (select id from categories where slug = 'women'), 'women', 38500, null, true, array['dress', 'linen', 'summer']),
    ('Adire Two-Piece Set', 'adire-two-piece-set', 'Hand-dyed adire cropped top and wide-leg trousers, dyed in Abeokuta. Every piece carries slight variations in the pattern.',
      array['100% cotton, hand-dyed adire', 'Elastic back waistband', 'Side pockets', 'Hand wash separately'],
      (select id from categories where slug = 'women'), 'women', 52000, 60000, true, array['adire', 'set', 'two-piece']),
    ('Satin Bias Slip Skirt', 'satin-bias-slip-skirt', 'A fluid bias-cut midi skirt in heavy satin that moves with you. Dress it up with heels or down with a crisp tee.',
      array['Heavy satin (polyester)', 'Hidden side zip', 'Bias cut, midi length', 'Dry clean recommended'],
      (select id from categories where slug = 'women'), 'women', 24500, null, false, array['skirt', 'satin']),
    ('Tailored Pleat Trousers', 'tailored-pleat-trousers', 'High-rise trousers with double front pleats and a sharp crease. Our best-selling workwear piece.',
      array['Wool-blend suiting', 'Double pleat, high rise', 'Belt loops and side pockets', 'Dry clean'],
      (select id from categories where slug = 'women'), 'women', 34000, null, false, array['trousers', 'workwear']),
    ('Classic Senator Set', 'classic-senator-set', 'A clean-lined senator in soft cashmere-feel fabric with a mandarin collar and matching trousers. Tailored for Fridays and family events.',
      array['Poly-viscose cashmere-feel fabric', 'Mandarin collar, concealed placket', 'Matching straight-leg trousers', 'Dry clean'],
      (select id from categories where slug = 'men'), 'men', 68000, null, true, array['senator', 'set', 'native']),
    ('Embroidered Kaftan', 'embroidered-kaftan', 'Floor-skimming kaftan with tonal neckline embroidery. Relaxed through the body, finished with side slits.',
      array['Cotton blend', 'Tonal hand-finished embroidery', 'Side slits', 'Hand wash cold'],
      (select id from categories where slug = 'men'), 'men', 75000, 85000, true, array['kaftan', 'native']),
    ('Oxford Button-Down Shirt', 'oxford-button-down-shirt', 'The everyday oxford, cut slightly relaxed with a soft button-down collar.',
      array['100% cotton oxford', 'Button-down collar', 'Curved hem', 'Machine wash'],
      (select id from categories where slug = 'men'), 'men', 22000, null, false, array['shirt', 'cotton']),
    ('Relaxed Linen Shirt', 'relaxed-linen-shirt', 'An airy camp-collar linen shirt for warm evenings. Wear it open over a tee or buttoned up.',
      array['100% linen', 'Camp collar', 'Boxy, relaxed fit', 'Machine wash cold'],
      (select id from categories where slug = 'men'), 'men', 26500, null, false, array['shirt', 'linen']),
    ('Straight Chino Trousers', 'straight-chino-trousers', 'Mid-rise chinos with a straight leg and a touch of stretch.',
      array['98% cotton, 2% elastane', 'Zip fly, button fastening', 'Straight leg', 'Machine wash'],
      (select id from categories where slug = 'men'), 'men', 19500, null, false, array['trousers', 'chino']),
    ('Monogram Cap', 'monogram-cap', 'Six-panel cap with an embroidered FBI monogram and adjustable brass buckle.',
      array['100% cotton twill', 'Embroidered monogram', 'Adjustable brass buckle', 'One size'],
      (select id from categories where slug = 'accessories'), 'unisex', 15000, null, false, array['cap']),
    ('Leather Weekender Tote', 'leather-weekender-tote', 'A structured tote in full-grain leather with a zip pocket and laptop sleeve. Ages beautifully.',
      array['Full-grain leather', 'Fits a 15" laptop', 'Interior zip pocket', 'Handmade in Lagos'],
      (select id from categories where slug = 'accessories'), 'unisex', 80000, null, true, array['bag', 'leather']),
    ('Aso-Oke Clutch', 'aso-oke-clutch', 'An evening clutch wrapped in hand-woven aso-oke with a gold-tone clasp and detachable chain.',
      array['Hand-woven aso-oke', 'Gold-tone clasp', 'Detachable chain strap', 'Spot clean'],
      (select id from categories where slug = 'accessories'), 'women', 28000, null, false, array['bag', 'aso-oke'])
  returning id, slug
)
insert into product_variants (product_id, size, color, color_hex, sku, stock)
select p.id, v.size, v.color, v.hex, upper(replace(p.slug, '-', '')) || '-' || v.size || '-' || left(upper(v.color), 3), v.stock
from p
join (values
  ('linen-wrap-dress', 'XS', 'Sand', '#D8C3A0', 4), ('linen-wrap-dress', 'S', 'Sand', '#D8C3A0', 9), ('linen-wrap-dress', 'M', 'Sand', '#D8C3A0', 2),
  ('linen-wrap-dress', 'L', 'Sand', '#D8C3A0', 0), ('linen-wrap-dress', 'S', 'Black', '#16130F', 6), ('linen-wrap-dress', 'M', 'Black', '#16130F', 7),
  ('adire-two-piece-set', 'S', 'Indigo', '#2C3A63', 3), ('adire-two-piece-set', 'M', 'Indigo', '#2C3A63', 5), ('adire-two-piece-set', 'L', 'Indigo', '#2C3A63', 1),
  ('satin-bias-slip-skirt', 'S', 'Champagne', '#E6D5B0', 8), ('satin-bias-slip-skirt', 'M', 'Champagne', '#E6D5B0', 8), ('satin-bias-slip-skirt', 'M', 'Emerald', '#1F5C45', 5),
  ('tailored-pleat-trousers', '8', 'Ivory', '#F4EFE6', 4), ('tailored-pleat-trousers', '10', 'Ivory', '#F4EFE6', 6), ('tailored-pleat-trousers', '12', 'Charcoal', '#3A342C', 6),
  ('classic-senator-set', 'M', 'Navy', '#1E2A44', 5), ('classic-senator-set', 'L', 'Navy', '#1E2A44', 7), ('classic-senator-set', 'XL', 'Navy', '#1E2A44', 3),
  ('classic-senator-set', 'L', 'Wine', '#5A1F2A', 4), ('classic-senator-set', 'XL', 'Wine', '#5A1F2A', 0),
  ('embroidered-kaftan', 'M', 'White', '#FFFFFF', 3), ('embroidered-kaftan', 'L', 'White', '#FFFFFF', 4), ('embroidered-kaftan', 'XL', 'Black', '#16130F', 2),
  ('oxford-button-down-shirt', 'S', 'Blue', '#9DB4D3', 10), ('oxford-button-down-shirt', 'M', 'Blue', '#9DB4D3', 12), ('oxford-button-down-shirt', 'L', 'White', '#FFFFFF', 9),
  ('relaxed-linen-shirt', 'M', 'Olive', '#6B6A3A', 6), ('relaxed-linen-shirt', 'L', 'Olive', '#6B6A3A', 4), ('relaxed-linen-shirt', 'XL', 'Sand', '#D8C3A0', 5),
  ('straight-chino-trousers', '30', 'Khaki', '#B8A47E', 7), ('straight-chino-trousers', '32', 'Khaki', '#B8A47E', 9), ('straight-chino-trousers', '34', 'Navy', '#1E2A44', 6),
  ('monogram-cap', 'One size', 'Black', '#16130F', 20), ('monogram-cap', 'One size', 'Cream', '#F3EBDA', 14),
  ('leather-weekender-tote', 'One size', 'Tan', '#A8743F', 5), ('leather-weekender-tote', 'One size', 'Black', '#16130F', 3),
  ('aso-oke-clutch', 'One size', 'Gold', '#BC9E62', 6), ('aso-oke-clutch', 'One size', 'Burgundy', '#5A1F2A', 0)
) as v(slug, size, color, hex, stock) on v.slug = p.slug;
