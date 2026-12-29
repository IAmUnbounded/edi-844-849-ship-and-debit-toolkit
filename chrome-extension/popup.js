const CODES = {
  R04: {
    title: 'Invalid / Unmatched Manufacturer Part Number',
    fix: 'Strip ERP suffixes (-BX, -CS) and map exact MFR catalog SKU or UPC/GTIN in Prophet 21 Item Maintenance / Eclipse Buy Line.',
  },
  R01: {
    title: 'Expired SPA / Contract Effective Date Mismatch',
    fix: 'Check ship date vs. SPA window. Pull renewal PDF from purchasing inbox and update P21 Enhanced Rebates / SX.e PDREC cutoff.',
  },
  R12: {
    title: 'UOM / Pack Multiplier Variance',
    fix: 'Align Pricing UOM and Base UOM conversion ratios (e.g. BX/CS/FT -> EA/M) before generating EDI 844.',
  },
  R07: {
    title: 'Missing or Invalid End-Customer DUNS (N1*BY)',
    fix: 'Populate verified contractor DUNS / job-site ID on customer ship-to master and map N1*BY cleanly.',
  },
  R15: {
    title: 'Cost Basis / Mid-Quarter Price Hike Mismatch',
    fix: 'Sync supplier cost sheet effective date and decouple claim basis from weighted-average inventory cost.',
  },
  R23: {
    title: 'Claim Filing Cutoff Window Exceeded (30/60/90d)',
    fix: 'Move from monthly manual Excel batching to weekly cutoff-sorted claim sweeps with POD/BOL evidence attached.',
  },
};

const input = document.getElementById('codeInput');
const out = document.getElementById('out');

function runDecode() {
  const val = input.value.trim().toUpperCase();
  if (!val) return;
  const found = Object.keys(CODES).filter((k) => val.includes(k));
  if (!found.length) {
    out.innerHTML = `<span class="err">NO STANDARD CODE FOUND</span><br/>Supported quick codes: R01, R04, R07, R12, R15, R23. Or paste a full EDI 849 file into DEBITZERO web parser.`;
    return;
  }
  out.innerHTML = found
    .map(
      (k) =>
        `<div style="margin-bottom:8px;"><span class="err">${k}</span> — ${CODES[k].title}<br/><span class="ok">FIX:</span> ${CODES[k].fix}</div>`
    )
    .join('');
}

document.getElementById('decodeBtn').addEventListener('click', runDecode);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runDecode();
});
