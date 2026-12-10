-- Other names customers type for the same place ("VI" = Victoria Island, "Benin City" = Benin).
-- The typed address is matched against the area name and these. Safe to re-run.
alter table shipping_areas add column if not exists aliases text[] not null default '{}';
