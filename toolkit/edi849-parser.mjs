#!/usr/bin/env node
import fs from 'node:fs';

export const EDI_849_CODES = {
  R04: {
    title: 'Invalid or Unmatched Manufacturer Part Number',
    fix: 'Strip distributor branch/pack suffixes (-BX, -CS) and normalize via UPC/GTIN or MFR catalog.',
  },
  R01: {
    title: 'Expired SPA / Contract Effective Date Mismatch',
    fix: 'Verify ship date vs. SPA window; attach renewal SPA PDF and update ERP Enhanced Rebates dates.',
  },
  R12: {
    title: 'Unit of Measure (UOM) / Pack Multiplier Variance',
    fix: 'Reconcile billed UOM (BX/CS/FT/C) to manufacturer contract UOM (EA/M/10ft) before EDI 844 filing.',
  },
  R07: {
    title: 'Missing or Invalid End-Customer Identifier (N1*BY)',
    fix: 'Populate verified contractor DUNS or job-site authorization token in N1*BY segment.',
  },
  R15: {
    title: 'Cost Basis / Mid-Quarter Price Hike Mismatch',
    fix: 'Recompute spread against updated manufacturer list/multiplier effective date.',
  },
  R23: {
    title: 'Claim Filing Cutoff Window Exceeded (30/60/90d)',
    fix: 'Move to weekly automated claim sweeps sorted by manufacturer filing cutoff deadline.',
  },
};

export function parseEdi849(rawText) {
  const segments = rawText
    .replace(/\r?\n/g, '')
    .split('~')
    .map((s) => s.trim())
    .filter(Boolean);

  let claimBatch = null;
  let currentSpa = null;
  let currentSku = null;
  let currentUpc = null;
  const lines = [];

  for (const seg of segments) {
    const parts = seg.split('*');
    const tag = parts[0];
    if (tag === 'BRC') claimBatch = parts[3] || claimBatch;
    if (tag === 'CON') currentSpa = parts[2] || currentSpa;
    if (tag === 'LIN') {
      currentSku = parts[3] || currentSku;
      currentUpc = parts[5] || null;
    }
    if (tag === 'PAD') {
      const code = (parts[3] || 'OK').toUpperCase();
      const amount = Number(parts[4]) || 0;
      const info = EDI_849_CODES[code] || {
        title: 'Unlisted Manufacturer Rejection Code',
        fix: 'Inspect vendor remittance guide or run a full audit at https://search-which-b2b-ai.vercel.app/#sandbox',
      };
      lines.push({
        claimBatch,
        spaContract: currentSpa,
        sku: currentSku,
        upc: currentUpc,
        rejectionCode: code,
        amountUsd: amount,
        title: info.title,
        recommendedFix: info.fix,
      });
    }
  }

  const totalAtRiskUsd = lines.reduce((sum, l) => sum + l.amountUsd, 0);
  return {
    claimBatch,
    totalRejectedLines: lines.length,
    totalAtRiskUsd: Number(totalAtRiskUsd.toFixed(2)),
    lines,
  };
}

// CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.log('Usage: node toolkit/edi849-parser.mjs <path-to-edi-849-file>');
    console.log('Web UI + Free Batch Claim Auditor: https://search-which-b2b-ai.vercel.app/#sandbox');
    process.exit(0);
  }
  const raw = fs.readFileSync(fileArg, 'utf8');
  console.log(JSON.stringify(parseEdi849(raw), null, 2));
}
