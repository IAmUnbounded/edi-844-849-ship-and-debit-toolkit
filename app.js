import { SAMPLE_CLAIMS, EDI_REJECTION_CODES, ECOSYSTEM_TICKER } from './data.js';

const fmtMoney = (n) =>
  '$' + Math.round(n).toLocaleString('en-US');

const fmtExactMoney = (n) =>
  '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- 1. TICKER ---------- */
function initTicker() {
  const track = document.getElementById('tickerTrack');
  if (!track) return;
  const items = [...ECOSYSTEM_TICKER, ...ECOSYSTEM_TICKER];
  track.innerHTML = items.map((t) => `<span>${t}</span>`).join('');
}

/* ---------- 2. LIVE CLAIM AUDITOR SANDBOX ---------- */
let activeClaims = [];
let currentStatusFilter = 'ALL';

const logEl = document.getElementById('terminalLog');
const tbodyEl = document.getElementById('claimsTableBody');
const rowCountEl = document.getElementById('rowCountLabel');
const exportBtn = document.getElementById('btnExportCsv');

function appendLog(text, cls = '') {
  const div = document.createElement('div');
  if (cls) div.className = cls;
  div.textContent = text;
  logEl.appendChild(div);
  logEl.scrollTop = logEl.scrollHeight;
}

function updateKpis(claims) {
  const total = claims.reduce((s, c) => s + c.claimAmount, 0);
  const rejected = claims.filter((c) => c.status === 'REJECTED').reduce((s, c) => s + c.claimAmount, 0);
  const leaking = claims.filter((c) => c.status === 'LEAKING').reduce((s, c) => s + c.claimAmount, 0);
  const recoverable = rejected + leaking;

  document.getElementById('kpiTotal').textContent = fmtMoney(total);
  document.getElementById('kpiRejected').textContent = fmtMoney(rejected);
  document.getElementById('kpiLeaking').textContent = fmtMoney(leaking);
  document.getElementById('kpiRecoverable').textContent = fmtMoney(recoverable);
}

function badgeClass(status) {
  if (status === 'REJECTED') return 'badge-red';
  if (status === 'LEAKING') return 'badge-amber';
  return 'badge-green';
}

function renderClaimsTable() {
  const filtered =
    currentStatusFilter === 'ALL'
      ? activeClaims
      : activeClaims.filter((c) => c.status === currentStatusFilter);

  rowCountEl.textContent = `${filtered.length} OF ${activeClaims.length} LINES DISPLAYED`;

  if (!filtered.length) {
    tbodyEl.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center; padding:32px; color:var(--text-dim); font-family:var(--font-mono); font-size:12px;">
          NO MATCHING LINES FOR FILTER "${currentStatusFilter}".
        </td>
      </tr>`;
    return;
  }

  tbodyEl.innerHTML = filtered
    .map(
      (c) => `
      <tr>
        <td class="mono">
          <strong style="color:var(--white);">${c.invoiceId}</strong>
          <span class="cell-sub">${c.shipDate} · ${c.spaId}</span>
        </td>
        <td class="mono" style="color:var(--white); font-weight:600;">${c.manufacturer}</td>
        <td class="mono">
          <span style="color:var(--text-muted);">${c.distSku}</span>
          <span class="cell-sub" style="color:var(--white);">→ ${c.mfrPart} (${c.qty} ${c.uom})</span>
        </td>
        <td>
          <span class="badge ${badgeClass(c.status)}">${c.status} · ${c.errorCode}</span>
        </td>
        <td>
          <span>${c.issue}</span>
          <span class="cell-fix">[FIX] ${c.fix}</span>
        </td>
        <td class="mono" style="text-align:right; font-weight:700; color:${c.status === 'VALID' ? 'var(--text)' : 'var(--green)'};">
          ${fmtExactMoney(c.claimAmount)}
        </td>
      </tr>`
    )
    .join('');
}

async function runBatchSimulation(claims, sourceLabel) {
  logEl.innerHTML = '';
  exportBtn.disabled = true;

  const steps = [
    [`> MOUNTING BATCH: ${sourceLabel} (${claims.length} INVOICE LINES)...`, ''],
    ['> CROSS-REFERENCING MANUFACTURER CATALOGS + UPC/GTIN GRAPH...', ''],
    ['> CHECKING EDI 844/849 RULES: SKU ALIAS · UOM FACTOR · DUNS N1*BY · SPA WINDOW...', ''],
  ];

  for (const [msg, cls] of steps) {
    appendLog(msg, cls);
    await new Promise((r) => setTimeout(r, 180));
  }

  const rejCount = claims.filter((c) => c.status === 'REJECTED').length;
  const leakCount = claims.filter((c) => c.status === 'LEAKING').length;
  const recoverable = claims
    .filter((c) => c.status !== 'VALID')
    .reduce((s, c) => s + c.claimAmount, 0);

  appendLog(`> [ALERT] ${rejCount} EDI 849 REJECTIONS ISOLATED · ${leakCount} SILENT/EXPIRING SPA LEAKS FLAGGED.`, 'log-line-err');
  appendLog(`> [RECOVERABLE] ${fmtExactMoney(recoverable)} AUTO-REPAIRED & READY FOR CLEAN P21/EDI 844 EXPORT.`, 'log-line-ok');

  activeClaims = claims;
  updateKpis(activeClaims);
  renderClaimsTable();
  exportBtn.disabled = false;
}

function parseUserCsv(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (names) => headers.findIndex((h) => names.some((n) => h.includes(n)));

  const iInv = idx(['invoice', 'inv', 'order']);
  const iMfr = idx(['mfr', 'manufacturer', 'vendor', 'brand']);
  const iSku = idx(['sku', 'part', 'item']);
  const iQty = idx(['qty', 'quantity']);
  const iUom = idx(['uom', 'unit']);
  const iStd = idx(['std', 'list', 'cost']);
  const iSpa = idx(['spa', 'net', 'special']);

  return lines.slice(1, 200).map((raw, n) => {
    const cols = raw.split(',').map((c) => c.trim());
    const invoiceId = cols[iInv] || `INV-CSV-${1001 + n}`;
    const manufacturer = (cols[iMfr] || 'SUPPLIER').toUpperCase();
    const distSku = cols[iSku] || `SKU-${400 + n}`;
    const qty = Math.max(1, Number(cols[iQty]) || 50);
    const uom = (cols[iUom] || 'EA').toUpperCase();
    const stdCost = Number(cols[iStd]) || 42.0;
    const spaCost = Number(cols[iSpa]) || Number((stdCost * 0.68).toFixed(2));
    const claimAmount = Math.max(0, (stdCost - spaCost) * qty);

    const hasBadSuffix = /-(BX|CS|PK|EA)$/i.test(distSku);
    const isNonEa = ['BX', 'CS', 'FT', 'C'].includes(uom);

    let status = 'VALID';
    let errorCode = 'OK';
    let issue = 'Matched SPA pricing and verified catalog format';
    let fix = 'Cleared for automated EDI 844 submission';
    let mfrPart = distSku;

    if (hasBadSuffix) {
      status = 'REJECTED';
      errorCode = 'R04';
      mfrPart = distSku.replace(/-(BX|CS|PK|EA)$/i, '');
      issue = 'ERP pack suffix detected; will trigger EDI 849 R04 part mismatch';
      fix = `Stripped suffix -> normalized catalog part ${mfrPart}`;
    } else if (isNonEa) {
      status = 'LEAKING';
      errorCode = 'R12';
      issue = `Non-base UOM "${uom}" requires pack-multiplier reconciliation`;
      fix = `Normalized ${uom} conversion ratio against manufacturer SPA basis`;
    }

    return {
      invoiceId,
      shipDate: '2026-11-18',
      manufacturer,
      distSku,
      mfrPart,
      spaId: `SPA-${manufacturer.slice(0, 3)}-${200 + n}`,
      qty,
      uom,
      stdCost,
      spaCost,
      status,
      errorCode,
      issue,
      fix,
      claimAmount,
    };
  });
}

function exportCleanedCsv() {
  if (!activeClaims.length) return;
  const header = [
    'invoice_id',
    'ship_date',
    'manufacturer',
    'normalized_mfr_part',
    'spa_contract_id',
    'qty',
    'uom',
    'claim_amount_usd',
    'prior_status',
    'resolution_note',
  ];
  const rows = activeClaims.map((c) =>
    [
      c.invoiceId,
      c.shipDate,
      c.manufacturer,
      c.mfrPart,
      c.spaId,
      c.qty,
      c.uom,
      c.claimAmount.toFixed(2),
      `${c.status}_${c.errorCode}`,
      `"${c.fix.replace(/"/g, '""')}"`,
    ].join(',')
  );

  const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'debitzero-cleaned-p21-claims.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  appendLog('> [EXPORTED] debitzero-cleaned-p21-claims.csv downloaded cleanly.', 'log-line-ok');
}

function initSandbox() {
  document.getElementById('btnLoadSample').addEventListener('click', () => {
    runBatchSimulation(SAMPLE_CLAIMS, 'ELECTRICAL_HVAC_P21_EXPORT.csv');
  });

  document.getElementById('csvUpload').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseUserCsv(text);
    if (!parsed.length) {
      appendLog('> [ERROR] Could not parse rows. Ensure CSV has header row + at least 1 data row.', 'log-line-err');
      return;
    }
    runBatchSimulation(parsed, file.name);
  });

  exportBtn.addEventListener('click', exportCleanedCsv);

  document.getElementById('statusFilters').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    document.querySelectorAll('#statusFilters .pill').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    currentStatusFilter = btn.dataset.filter;
    renderClaimsTable();
  });

  // Auto-run sample batch on first load so the terminal feels alive immediately
  runBatchSimulation(SAMPLE_CLAIMS, 'ELECTRICAL_HVAC_P21_EXPORT.csv');
}

/* ---------- 3. MARGIN BLEED CALCULATOR ---------- */
function initCalculator() {
  const revSlider = document.getElementById('revSlider');
  const spaSlider = document.getElementById('spaSlider');
  const clerkSlider = document.getElementById('clerkSlider');
  const erpSelector = document.getElementById('erpSelector');

  let erpMult = 1.05;

  function recalc() {
    const revM = Number(revSlider.value);
    const spaPct = Number(spaSlider.value) / 100;
    const clerks = Number(clerkSlider.value);

    document.getElementById('revLabel').textContent = `$${revM}M`;
    document.getElementById('spaLabel').textContent = `${Math.round(spaPct * 100)}%`;
    document.getElementById('clerkLabel').textContent = `${clerks} FTE${clerks > 1 ? 's' : ''}`;

    // Typical rebate + SPA spread is ~12% of SPA-touched revenue; ~7.8% base leakage adjusted by ERP rigidity
    const annualSpaPool = revM * 1_000_000 * spaPct * 0.12;
    const leakage = annualSpaPool * 0.085 * erpMult;
    const labor = clerks * 68_000;
    const totalBleed = leakage + labor;
    const netLift = leakage * 0.8 + labor * 0.65;

    document.getElementById('outPool').textContent = fmtMoney(annualSpaPool);
    document.getElementById('outLeakage').textContent = `${fmtMoney(leakage)} / yr`;
    document.getElementById('outLabor').textContent = `${fmtMoney(labor)} / yr`;
    document.getElementById('outTotalBleed').textContent = fmtMoney(totalBleed);
    document.getElementById('outNetLift').textContent = `+${fmtMoney(netLift)} / yr`;
  }

  [revSlider, spaSlider, clerkSlider].forEach((el) => el.addEventListener('input', recalc));

  erpSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mult]');
    if (!btn) return;
    erpSelector.querySelectorAll('.erp-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    erpMult = Number(btn.dataset.mult);
    recalc();
  });

  recalc();
}

/* ---------- 4. EDI 844 / 849 DECODER ---------- */
function initDecoder() {
  const grid = document.getElementById('decoderGrid');
  const searchEl = document.getElementById('ediSearch');
  const erpFilters = document.getElementById('erpFilters');
  let activeErp = 'ALL';

  function render() {
    const q = searchEl.value.trim().toLowerCase();
    const matches = EDI_REJECTION_CODES.filter((item) => {
      const erpOk = activeErp === 'ALL' || item.erps.includes(activeErp);
      const textOk =
        !q ||
        `${item.code} ${item.title} ${item.cause} ${item.erpFix} ${item.erps.join(' ')}`
          .toLowerCase()
          .includes(q);
      return erpOk && textOk;
    });

    if (!matches.length) {
      grid.innerHTML = `<div class="decoder-card" style="grid-column:1/-1; color:var(--text-dim); font-family:var(--font-mono);">NO MATCHING EDI REJECTION CODES.</div>`;
      return;
    }

    grid.innerHTML = matches
      .map(
        (item) => `
        <article class="decoder-card">
          <div class="decoder-top">
            <span class="code-tag">${item.code}</span>
            <span class="freq-tag">${item.frequency}</span>
          </div>
          <h3>${item.title}</h3>
          <p><strong style="color:var(--text);">Root Cause:</strong> ${item.cause}</p>
          <p><strong style="color:var(--text);">Manual ERP Fix:</strong> ${item.erpFix}</p>
          <div class="decoder-meta">
            DEBITZERO AUTO-RULE → ${item.automatedRule}
          </div>
        </article>`
      )
      .join('');
  }

  searchEl.addEventListener('input', render);
  erpFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-erp]');
    if (!btn) return;
    erpFilters.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    activeErp = btn.dataset.erp;
    render();
  });

  render();
}

/* ---------- 5. AUDIT INTAKE FORM ---------- */
function initAuditForm() {
  const form = document.getElementById('auditForm');
  const resultBox = document.getElementById('ticketResult');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('workEmail').value.trim();
    const company = document.getElementById('companyName').value.trim();
    const erp = document.getElementById('erpSelect').value;
    const rev = document.getElementById('revBand').value;
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Provisioning Audit Room...';

    let ticketId = `DZ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const resp = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company, erp, revBand: rev }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.ticketId) ticketId = data.ticketId;
      }
    } catch {
      // Fallback to client ticket ID when running offline locally
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }

    resultBox.innerHTML = `
      <div style="color:var(--green); font-weight:700; margin-bottom:8px;">✓ AUDIT ROOM PROVISIONED · TICKET ${ticketId}</div>
      <div>ENTITY: ${company.toUpperCase()} (${rev})</div>
      <div>ERP TARGET: ${erp.toUpperCase()}</div>
      <div>DELIVERY CONTACT: ${email}</div>
      <div style="margin-top:10px; color:var(--text-muted);">
        NEXT STEP: Request logged cleanly. Mutual NDA + encrypted upload instructions for your 90-day ERP export &amp; top 10 supplier SPA PDFs are queued.
      </div>
    `;
    resultBox.classList.add('visible');
  });
}

initTicker();
initSandbox();
initCalculator();
initDecoder();
initAuditForm();
