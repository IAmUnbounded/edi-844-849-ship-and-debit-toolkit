export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const email = String(body.email || '').trim();
    const company = String(body.company || '').trim();
    const erp = String(body.erp || '').trim();
    const revBand = String(body.revBand || '').trim();

    if (!email || !company) {
      return res.status(400).json({ ok: false, error: 'Missing required fields' });
    }

    const ticketId = `DZ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const leadRecord = {
      event: 'DEBITZERO_INBOUND_AUDIT_LEAD',
      ticketId,
      timestamp: new Date().toISOString(),
      email,
      company,
      erp,
      revBand,
      source: req.headers.referer || 'direct',
    };

    // Persists directly in Vercel Production Runtime Logs (inspectable via `vercel logs`)
    console.log(JSON.stringify(leadRecord));

    // Optional instant forwarding if user sets LEAD_WEBHOOK_URL in Vercel env vars
    if (process.env.LEAD_WEBHOOK_URL) {
      await fetch(process.env.LEAD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leadRecord),
      }).catch(() => {});
    }

    return res.status(200).json({ ok: true, ticketId });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to process audit request' });
  }
}
