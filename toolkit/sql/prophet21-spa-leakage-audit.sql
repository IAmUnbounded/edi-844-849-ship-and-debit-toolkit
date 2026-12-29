-- ============================================================================
-- DEBITZERO — Epicor Prophet 21 (P21) Ship-and-Debit & SPA Leakage Audit Pack
-- Free interactive CSV auditor: https://search-which-b2b-ai.vercel.app/#sandbox
-- Read-only diagnostic queries. Test on staging/reporting replica first.
-- ============================================================================

-- 1. Negative-margin shipments in last 90 days with NO linked vendor rebate
SELECT TOP 500
    il.invoice_no,
    ih.invoice_date,
    im.item_id              AS dist_sku,
    ims.supplier_part_no    AS mfr_part_no,
    il.qty_shipped,
    il.unit_of_measure      AS billed_uom,
    il.unit_price           AS sell_price,
    il.commission_cost      AS std_cost,
    (il.commission_cost - il.unit_price) * il.qty_shipped AS potential_unclaimed_spread
FROM invoice_line il
JOIN invoice_hdr ih  ON il.invoice_no = ih.invoice_no
JOIN inv_mast im     ON il.inv_mast_uid = im.inv_mast_uid
LEFT JOIN inv_mast_supplier ims
       ON im.inv_mast_uid = ims.inv_mast_uid
      AND ims.primary_supplier_flag = 'Y'
WHERE ih.invoice_date >= DATEADD(day, -90, GETDATE())
  AND il.unit_price < il.commission_cost
  AND (il.rebate_cost IS NULL OR il.rebate_cost = 0)
ORDER BY potential_unclaimed_spread DESC;

-- 2. SKU suffix / missing supplier part audit (Primary driver of EDI 849 R04)
SELECT
    im.item_id,
    ims.supplier_part_no,
    im.default_selling_unit,
    im.default_purchasing_unit
FROM inv_mast im
LEFT JOIN inv_mast_supplier ims
       ON im.inv_mast_uid = ims.inv_mast_uid
      AND ims.primary_supplier_flag = 'Y'
WHERE im.delete_flag = 'N'
  AND (
    ims.supplier_part_no IS NULL
    OR LTRIM(RTRIM(ims.supplier_part_no)) = ''
    OR im.item_id LIKE '%-BX'
    OR im.item_id LIKE '%-CS'
    OR im.default_selling_unit <> im.default_purchasing_unit
  );
