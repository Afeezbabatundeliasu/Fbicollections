-- FBI delivery pricing (9 Dec 2026). Run after 0007_area_aliases.sql. Safe to re-run.
--   Lagos (doorstep): listed areas, anywhere else in Lagos ₦4,000
--   Outside Lagos (park): listed towns, otherwise South West ₦4,000 · South East & South South ₦4,000 · North + FCT ₦5,000
-- Customers type their address; the site matches the town (or an alias) to its price.
begin;

delete from shipping_zones;
insert into shipping_zones (name, states, standard_fee, express_fee, eta_min_days, eta_max_days, free_threshold, areas_only, delivery_type, sort) values
  ('Lagos', array['Lagos'], 4000, null, 1, 2, null, false, 'doorstep', 0),
  ('South West', array['Ogun','Oyo','Osun','Ondo','Ekiti'], 4000, null, 2, 4, null, false, 'park', 1),
  ('South East & South South', array['Abia','Anambra','Ebonyi','Enugu','Imo','Akwa Ibom','Bayelsa','Cross River','Delta','Edo','Rivers'], 4000, null, 2, 5, null, false, 'park', 2),
  ('North', array['FCT','Adamawa','Bauchi','Benue','Borno','Gombe','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Nasarawa','Niger','Plateau','Sokoto','Taraba','Yobe','Zamfara'], 5000, null, 3, 6, null, false, 'park', 3);

delete from shipping_areas;
insert into shipping_areas (state, name, fee, aliases, is_active) values
  -- Lagos (anywhere not listed: ₦4,000)
  ('Lagos','Surulere',3500,'{}',true), ('Lagos','Mushin',3500,'{}',true), ('Lagos','Ojo',3500,'{}',true),
  ('Lagos','Ikeja',3500,'{}',true), ('Lagos','Berger',4000,'{}',true), ('Lagos','Ogba',3500,'{}',true),
  ('Lagos','Agege',3500,'{}',true), ('Lagos','Ipaja',4000,'{}',true), ('Lagos','Apapa',3500,'{}',true),
  ('Lagos','Lekki',3500,'{}',true), ('Lagos','Ajah',4000,'{}',true), ('Lagos','Sangotedo',4000,'{Sangotode}',true),
  ('Lagos','Victoria Island',3500,'{VI,V.I,V I}',true), ('Lagos','Ikoyi',3500,'{}',true), ('Lagos','Magodo',4000,'{}',true),
  ('Lagos','Ikorodu',4000,'{}',true), ('Lagos','Ejigbo',4000,'{}',true), ('Lagos','Ijegun',4000,'{}',true),
  ('Lagos','Mende',4000,'{}',true), ('Lagos','Iba',4000,'{}',true), ('Lagos','Abule Oshun',4000,'{Abule Osun}',true),
  ('Lagos','Ilupeju',3500,'{}',true), ('Lagos','VGC',3500,'{Victoria Garden City}',true), ('Lagos','Ogudu',3500,'{}',true),
  ('Lagos','Amuwo Odofin',3500,'{Amuwo}',true),
  ('Lagos','ALT',4000,'{}',false),   -- confirm the full name with FBI, then switch on (same price as the Lagos flat rate anyway)
  -- Outside Lagos: major towns (rest of the state pays the region rate)
  ('Cross River','Calabar',4000,'{}',true),
  ('Kebbi','Birnin Kebbi',5000,'{Kebbi}',true),
  ('Edo','Benin',3000,'{Benin City}',true), ('Edo','Ekpoma',4000,'{}',true),
  ('Delta','Asaba',3500,'{}',true), ('Delta','Warri',3000,'{}',true), ('Delta','Agbor',3500,'{Agor}',true),
  ('Ondo','Akure',3000,'{}',true),
  ('FCT','Abuja',3000,'{Garki,Wuse,Maitama,Asokoro,Gwarinpa,Jabi,Utako,Wuye,Life Camp,Lugbe,Kubwa,Lokogoma,Apo,Gwagwalada}',true),
  ('Ogun','Abeokuta',3000,'{}',true),
  ('Abia','Aba',4000,'{}',true), ('Ebonyi','Abakaliki',4000,'{}',true), ('Akwa Ibom','Uyo',4000,'{}',true),
  ('Kogi','Lokoja',4000,'{Liokoja}',true), ('Plateau','Jos',4000,'{}',true), ('Bauchi','Bauchi',5000,'{Buchi}',true),
  ('Anambra','Onitsha',3500,'{}',true);

commit;

select z.name as zone, z.standard_fee as other_towns, count(a.id) filter (where a.is_active) as listed
from shipping_zones z left join shipping_areas a on a.state = any (z.states)
group by z.name, z.standard_fee, z.sort order by z.sort;
