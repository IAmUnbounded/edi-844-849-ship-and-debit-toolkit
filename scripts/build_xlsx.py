import os
import zipfile
from xml.sax.saxutils import escape

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "downloads")
os.makedirs(OUT_DIR, exist_ok=True)
OUT_FILE = os.path.join(OUT_DIR, "debitzero-spa-rebate-tracker.xlsx")


def col_letter(idx: int) -> str:
    res = ""
    while idx > 0:
        idx, rem = divmod(idx - 1, 26)
        res = chr(65 + rem) + res
    return res


def build_sheet_xml(rows):
    xml_rows = []
    for r_idx, row in enumerate(rows, start=1):
        cells = []
        for c_idx, val in enumerate(row, start=1):
            ref = f"{col_letter(c_idx)}{r_idx}"
            style = ' s="1"' if r_idx == 1 else ""
            if isinstance(val, str) and val.startswith("="):
                cells.append(f'<c r="{ref}"{style}><f>{escape(val[1:])}</f></c>')
            elif isinstance(val, (int, float)):
                cells.append(f'<c r="{ref}"{style}><v>{val}</v></c>')
            else:
                cells.append(
                    f'<c r="{ref}" t="inlineStr"{style}><is><t>{escape(str(val))}</t></is></c>'
                )
        xml_rows.append(f'<row r="{r_idx}">{"".join(cells)}</row>')
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<sheetData>'
        + "".join(xml_rows)
        + "</sheetData></worksheet>"
    )


sheet1_spa_registry = [
    [
        "SPA_Contract_ID",
        "Manufacturer",
        "End_Customer",
        "Customer_DUNS",
        "Effective_Date",
        "Expiration_Date",
        "Claim_Window_Days",
        "ERP_Price_Page_Synced",
        "Status_Note",
    ],
    ["SPA-ETN-4491", "EATON", "Apex Commercial Electric", "04-882-1940", "2026-01-01", "2026-12-31", 60, "YES", "Verify renewal PDF 30d prior"],
    ["SPA-SQD-1102", "SCHNEIDER", "Midwest Industrial Controls", "07-319-8821", "2026-03-01", "2027-02-28", 90, "YES", "Check BX vs EA UOM basis"],
    ["SPA-SIE-9014", "SIEMENS", "Summit Mechanical Contractors", "09-441-5502", "2026-10-01", "2027-09-30", 60, "NO", "ACTION: Upload PDF to P21"],
    ["SPA-TRN-7712", "TRANE", "Metro HVAC Services", "02-661-0943", "2026-07-01", "2026-12-31", 45, "NO", "EXPIRING SOON - Confirm extension"],
    ["SPA-HBL-3091", "HUBBELL", "Tri-State Electrical Group", "08-112-3904", "2026-04-01", "2027-03-31", 60, "YES", "Require N1*BY DUNS on EDI 844"],
]

sheet2_claim_log = [
    [
        "Invoice_ID",
        "Ship_Date",
        "Manufacturer",
        "ERP_SKU",
        "MFR_Catalog_Part",
        "SPA_ID",
        "Qty",
        "UOM",
        "Std_Cost",
        "SPA_Cost",
        "Unit_Spread",
        "Total_Claim_USD",
        "EDI_849_Status",
        "Action_Required",
    ],
    ["INV-884102", "2026-10-14", "EATON", "ETN-BR2100-BX", "BR2100", "SPA-ETN-4491", 140, "EA", 58.4, 39.2, "=I2-J2", "=G2*K2", "R04 REJECTED", "Strip -BX suffix before EDI 844"],
    ["INV-884119", "2026-10-16", "SCHNEIDER", "SQD-QO120", "QO120", "SPA-SQD-1102", 600, "EA", 11.8, 7.45, "=I3-J3", "=G3*K3", "R12 REJECTED", "Convert BX to EA basis"],
    ["INV-884204", "2026-10-21", "SIEMENS", "SIE-QP250", "Q250", "SPA-SIE-9014", 310, "EA", 24.1, 15.6, "=I4-J4", "=G4*K4", "R01 EXPIRED", "Link renewed SPA-SIE-9014"],
    ["INV-884311", "2026-10-24", "HUBBELL", "HBL-5362I", "HBL5362I", "SPA-HBL-3091", 950, "EA", 14.9, 9.8, "=I5-J5", "=G5*K5", "R07 NO DUNS", "Populate N1*BY customer DUNS"],
    ["INV-884355", "2026-10-28", "TRANE", "TRN-VAL0892", "VAL08920", "SPA-TRN-7712", 42, "EA", 218.0, 149.5, "=I6-J6", "=G6*K6", "UNFILED", "Queue debit memo before 45d cutoff"],
    ["TOTAL_AT_RISK", "", "", "", "", "", "=SUM(G2:G6)", "", "", "", "", "=SUM(L2:L6)", "", "Upload CSV to https://search-which-b2b-ai.vercel.app/#sandbox for automated repair"],
]

sheet3_edi_decoder = [
    ["EDI_849_Code", "Rejection_Title", "Typical_Share", "Root_Cause", "Prophet_21_Eclipse_Fix", "Automated_Solution"],
    ["R04", "Invalid / Unmatched MFR Part", "31%", "ERP sends branch prefix or pack suffix instead of MFR catalog SKU", "Map Supplier Part Number in P21 Item Maintenance / Eclipse Buy Line", "Free auto-scanner: https://search-which-b2b-ai.vercel.app/#sandbox"],
    ["R01", "Expired SPA Date Window", "22%", "Ship date outside ERP SPA window while renewal PDF sits in email", "Audit P21 Enhanced Rebates effective dates against ship date", "Automated renewal PDF ingestion + retro-linking"],
    ["R12", "UOM / Pack Factor Variance", "17%", "Order billed in BX/CS/FT while MFR SPA expects EA/M/10ft", "Align Pricing UOM & Base UOM conversion ratios on contract", "Deterministic UOM conversion prior to EDI 844 drop"],
    ["R07", "Missing End-Customer DUNS", "12%", "N1*BY segment lacks verified contractor DUNS or job ID", "Enforce DUNS on customer ship-to master record", "Automated contractor entity & DUNS enrichment"],
    ["R15", "Cost Basis / Price Hike Lag", "10%", "Claim computed on stale ERP list after MFR mid-quarter increase", "Sync MFR cost-sheet effective dates immediately", "Line-level cost-sheet multiplier verification"],
    ["R23", "Claim Filing Cutoff Missed", "8%", "Monthly Excel cycle misses 30/60/90-day MFR cutoff window", "Switch from monthly manual batch to weekly cutoff-sorted sweep", "DEBITZERO weekly managed claim recovery (90-day free audit)"],
]

CONTENT_TYPES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>"""

RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>"""

WORKBOOK = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="SPA_Master_Registry" sheetId="1" r:id="rId1"/>
    <sheet name="Ship_and_Debit_Claims" sheetId="2" r:id="rId2"/>
    <sheet name="EDI_849_Decoder" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>"""

WORKBOOK_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>"""

STYLES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF111114"/></patternFill></fill>
  </fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>"""

with zipfile.ZipFile(OUT_FILE, "w", zipfile.ZIP_DEFLATED) as zf:
    zf.writestr("[Content_Types].xml", CONTENT_TYPES)
    zf.writestr("_rels/.rels", RELS)
    zf.writestr("xl/workbook.xml", WORKBOOK)
    zf.writestr("xl/_rels/workbook.xml.rels", WORKBOOK_RELS)
    zf.writestr("xl/styles.xml", STYLES)
    zf.writestr("xl/worksheets/sheet1.xml", build_sheet_xml(sheet1_spa_registry))
    zf.writestr("xl/worksheets/sheet2.xml", build_sheet_xml(sheet2_claim_log))
    zf.writestr("xl/worksheets/sheet3.xml", build_sheet_xml(sheet3_edi_decoder))

print("Generated:", OUT_FILE, os.path.getsize(OUT_FILE), "bytes")
