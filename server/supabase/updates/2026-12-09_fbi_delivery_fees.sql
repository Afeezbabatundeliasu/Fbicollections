-- FBI's real delivery fees (sent 9 Dec 2026) + no free delivery (incl. the top banner). Run after 0004_delivery_areas.sql.
-- Replaces the sample zones. Safe to re-run.

begin;

-- 1. No free delivery anywhere: no free threshold, free-delivery codes moved to draft (off).
update discounts set status = 'draft', zone_id = null where type = 'free_delivery';

-- 2. Zones. Lagos: listed areas, or "Other area in Lagos" at ₦4,000.
--    Outside Lagos: only the cities FBI listed (areas_only), so no guessed prices.
--    Express is off until FBI confirms an express fee.
delete from shipping_zones;
insert into shipping_zones (name, states, standard_fee, express_fee, eta_min_days, eta_max_days, free_threshold, areas_only, sort) values
  ('Lagos', array['Lagos'], 4000, null, 1, 2, null, false, 0),
  ('Outside Lagos', array['Abia','Akwa Ibom','Anambra','Bauchi','Cross River','Delta','Ebonyi','Edo','FCT','Kebbi','Kogi','Ogun','Ondo','Plateau'], 4000, null, 2, 5, null, true, 1);

-- 3. Areas
delete from shipping_areas;
insert into shipping_areas (state, name, fee, is_active, sort) values
  -- Lagos
  ('Lagos','Surulere',3500,true,0), ('Lagos','Mushin',3500,true,0), ('Lagos','Ojo',3500,true,0),
  ('Lagos','Ikeja',3500,true,0), ('Lagos','Berger',4000,true,0), ('Lagos','Ogba',3500,true,0),
  ('Lagos','Agege',3500,true,0), ('Lagos','Ipaja',4000,true,0), ('Lagos','Apapa',3500,true,0),
  ('Lagos','Lekki',3500,true,0), ('Lagos','Ajah',4000,true,0), ('Lagos','Sangotedo',4000,true,0),
  ('Lagos','Victoria Island',3500,true,0), ('Lagos','Ikoyi',3500,true,0), ('Lagos','Magodo',4000,true,0),
  ('Lagos','Ikorodu',4000,true,0), ('Lagos','Ejigbo',4000,true,0), ('Lagos','Ijegun',4000,true,0),
  ('Lagos','Mende',4000,true,0), ('Lagos','Iba',4000,true,0), ('Lagos','Abule Oshun',4000,true,0),
  ('Lagos','Ilupeju',3500,true,0), ('Lagos','VGC',3500,true,0), ('Lagos','Ogudu',3500,true,0),
  ('Lagos','Amuwo Odofin',3500,true,0),
  -- Names to confirm with FBI before switching on (Admin → Delivery)
  ('Lagos','ALT',4000,false,0), ('Lagos','Agor',3500,false,0),
  -- Outside Lagos
  ('Cross River','Calabar',4000,true,0), ('Kebbi','Kebbi',5000,true,0),
  ('Edo','Benin',3000,true,0), ('Edo','Ekpoma',4000,true,0),
  ('Delta','Asaba',3500,true,0), ('Delta','Warri',3000,true,0),
  ('Ondo','Akure',3000,true,0), ('FCT','Abuja',3000,true,0), ('Ogun','Abeokuta',3000,true,0),
  ('Abia','Aba',4000,true,0), ('Ebonyi','Abakaliki',4000,true,0), ('Akwa Ibom','Uyo',4000,true,0),
  ('Kogi','Lokoja',4000,true,0), ('Plateau','Jos',4000,true,0), ('Bauchi','Bauchi',5000,true,0),
  ('Anambra','Onitsha',3500,true,0);

-- 4. Top banner (Admin → Content & banners): was "Free delivery in Lagos on orders over ₦50,000".
--    Updated in both the published version and the draft so a later publish doesn't bring it back.
update site_content
   set published = jsonb_set(published, '{announcement,message}', '"End of Year Sale · up to 50% off"'),
       draft     = jsonb_set(draft,     '{announcement,message}', '"End of Year Sale · up to 50% off"')
 where key = 'homepage'
   and (published #>> '{announcement,message}' ilike '%free delivery%' or draft #>> '{announcement,message}' ilike '%free delivery%');

commit;

-- Check
select z.name as zone, a.state, a.name as area, a.fee, a.is_active
from shipping_areas a join shipping_zones z on a.state = any (z.states)
order by z.sort, a.state, a.name;
