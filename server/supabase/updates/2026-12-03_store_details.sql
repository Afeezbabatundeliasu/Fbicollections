-- Real store details from the FBI flyer (3 Dec 2026). Safe to re-run.
-- Support email is left as-is until the company confirms it.
update store_settings set
  support_phone    = '+234 803 424 4107',
  business_address = 'Breadfruit Plaza, BF 22/24, 10 Davies Balogun, Lagos Island, Lagos',
  pickup_location  = 'FBI Collections, Breadfruit Plaza, BF 22/24, 10 Davies Balogun, Lagos Island'
where id = 1;
