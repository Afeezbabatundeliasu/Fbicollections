-- Park (waybill) delivery for states outside Lagos, and a switch for the promo code box.
-- Safe to re-run.

-- doorstep = rider brings it to the street address (address required)
-- park     = sent to the motor park in the customer's town; they collect with their phone number (address optional)
alter table shipping_zones add column if not exists delivery_type text not null default 'doorstep';
do $$ begin
  alter table shipping_zones add constraint shipping_zones_delivery_type check (delivery_type in ('doorstep', 'park'));
exception when duplicate_object then null; end $$;

-- Hide the "Promo code" box at checkout while no codes are running
alter table store_settings add column if not exists show_promo_box boolean not null default false;
