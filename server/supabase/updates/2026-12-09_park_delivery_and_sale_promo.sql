-- Run after 0006_park_delivery.sql (and after 2026-12-09_fbi_delivery_fees.sql). Safe to re-run.
begin;

-- 1. Outside Lagos = park delivery to every state + FCT.
--    FBI's listed cities keep their fee; any other town pays the ₦5,000 default (editable in Admin → Delivery).
update shipping_zones
   set states = array['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara'],
       standard_fee = 5000,
       areas_only = false,
       delivery_type = 'park',
       eta_min_days = 2,
       eta_max_days = 5
 where name = 'Outside Lagos';

update shipping_zones set delivery_type = 'doorstep' where name = 'Lagos';

-- 2. 10% first-order code off for now (kept as draft, switch back on in Admin → Discounts)
update discounts set status = 'draft' where code = 'WELCOME10';

-- 3. Promo code box hidden at checkout
update store_settings set show_promo_box = false where id = 1;

-- 4. Homepage promo section → the 50% sale, no code
update site_content
   set published = jsonb_set(published, '{promo}', '{"eyebrow":"End of Year Sale","title":"Up to 50% off","body":"On selected dresses, tops, bottoms and sets, while stocks last.","code":"","ctaLabel":"Shop the sale","ctaLink":"/shop?onSale=true"}'::jsonb),
       draft     = jsonb_set(draft,     '{promo}', '{"eyebrow":"End of Year Sale","title":"Up to 50% off","body":"On selected dresses, tops, bottoms and sets, while stocks last.","code":"","ctaLabel":"Shop the sale","ctaLink":"/shop?onSale=true"}'::jsonb)
 where key = 'homepage';

commit;

-- Check
select name, delivery_type, standard_fee, array_length(states, 1) as states from shipping_zones order by sort;
