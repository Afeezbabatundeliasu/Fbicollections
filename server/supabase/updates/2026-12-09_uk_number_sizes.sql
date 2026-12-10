-- Switch existing products from letter sizes (XS–XXL) to UK numbers.
-- OPTIONAL: run only if the products already in the store should use UK numbers.
-- Stock, prices, order history and variant ids are kept; only the size label
-- (and the size at the end of auto-made SKUs) changes. Safe to re-run.
--   XS→6  S→8  M→10  L→12  XL→14  XXL→16  3XL→18
with map(letter, num) as (
  values ('XS', '6'), ('S', '8'), ('M', '10'), ('L', '12'), ('XL', '14'), ('XXL', '16'), ('3XL', '18')
)
update product_variants v
set size = m.num,
    sku  = case when v.sku like '%-' || v.size then left(v.sku, length(v.sku) - length(v.size)) || m.num else v.sku end
from map m
where upper(v.size) = m.letter;

-- Check: should list only number sizes now
select size, count(*) from product_variants group by size order by size;
