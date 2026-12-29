# DEBITZERO — Open-Source EDI 844 / 849 Ship-and-Debit & Prophet 21 Rebate Toolkit

> **Live Free Web Claim Auditor & EDI 849 Decoder:** [https://search-which-b2b-ai.vercel.app](https://search-which-b2b-ai.vercel.app)  
> **Free 3-Tab Excel SPA & Ship-and-Debit Tracker (`.xlsx`):** [Download Here](https://search-which-b2b-ai.vercel.app/downloads/debitzero-spa-rebate-tracker.xlsx)

Mid-market wholesale distributors ($20M–$500M in electrical, HVAC, plumbing, and industrial supply) lose **5% to 12% of valid Special Pricing Agreement (SPA) & vendor rebate credits** to EDI 844/849 rejections (`R04`, `R01`, `R12`, `R07`, `R15`, `R23`), mismatched SKUs, and broken spreadsheets.

This open-source toolkit gives distribution IT Directors, Controllers, and ERP Admins **zero-dependency utilities** to expose leakage immediately:

## What’s Included
1. **Zero-Dependency ANSI X12 EDI 849 Parser (`toolkit/edi849-parser.mjs`)** — Parses raw `ISA/CON/LIN/PAD` rejection files into JSON with exact dollar totals at risk and ERP fixes.
2. **Model Context Protocol (MCP) Server (`toolkit/mcp-server.mjs`)** — Plug straight into Claude Desktop or Cursor to decode EDI 849 rejections directly inside your AI workflow.
3. **Epicor Prophet 21 (P21) Diagnostic SQL (`toolkit/sql/prophet21-spa-leakage-audit.sql`)** — Read-only SQL queries to catch negative-margin unfiled shipments and `R04` SKU/UOM mismatches.
4. **Chrome Extension (`chrome-extension/`)** — Manifest V3 browser popup to decode EDI 849 rejection codes inside NetSuite, P21 Web, or manufacturer portals.
5. **Free Multi-Sheet Excel Tracker (`downloads/debitzero-spa-rebate-tracker.xlsx`)** — SPA registry, live spread formulas, and EDI 849 cheat sheet.

## Quick Start

```bash
# Decode a raw EDI 849 rejection file via CLI
node toolkit/edi849-parser.mjs ./sample-849.edi

# Or run the local web sandbox + EDI 849 browser parser
npm run dev
```

## Common EDI 849 Rejection Codes Covered
| Code | Meaning | Share of Rejections |
| :--- | :--- | :--- |
| **R04** | Invalid / Unmatched Manufacturer Part Number | 31% |
| **R01** | Expired SPA / Contract Effective Date Mismatch | 22% |
| **R12** | Unit of Measure (UOM) / Pack Multiplier Variance | 17% |
| **R07** | Missing End-Customer DUNS (`N1*BY`) | 12% |
| **R15** | Cost Basis / Mid-Quarter Price Hike Mismatch | 10% |
| **R23** | Claim Filing Cutoff Window Exceeded (30/60/90d) | 8% |

## Need Managed Recovery? (Zero Software Rollout)
DEBITZERO runs a **free 5-day forensic audit** on your last 90 days of ERP shipment exports + top 10 supplier SPA PDFs under mutual NDA. If we find less than $50,000 in recoverable leakage, you owe $0.

→ **[Start Free Audit at DEBITZERO](https://search-which-b2b-ai.vercel.app/#audit)**
