-- Confirmed company details from FBI (6 Dec 2026). Safe to re-run.
update store_settings set
  store_name       = 'FBI Collections',
  support_email    = 'fbicollectionsltd@gmail.com',
  support_phone    = '+234 812 359 9686',
  business_address = 'Breadfruit Plaza, 10 Davies Street, Balogun, Lagos Island, Lagos',
  pickup_location  = 'FBI Collections, Breadfruit Plaza, 10 Davies Street, Balogun, Lagos Island'
where id = 1;
