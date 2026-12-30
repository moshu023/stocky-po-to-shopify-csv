# Shopify Stocky PO & Vendor Sheet to Inventory CSV Converter

[![Go Reference](https://pkg.go.dev/badge/github.com/moshu023/stocky-po-to-shopify-csv.svg)](https://pkg.go.dev/github.com/moshu023/stocky-po-to-shopify-csv)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](https://opensource.org/licenses/MIT)

Zero-dependency Node.js CLI and Go package for multi-vendor Shopify and Shopify POS merchants migrating off discontinued **Shopify Stocky** (`2026 sunset`). Converts Stocky purchase order exports and wholesale distributor carton sheets into clean, single-unit Shopify Inventory CSVs with baseline `Cost per item` protection and `.99` retail margin guardrails.

Maintained by the engineering team behind **[SteadySKU: Supplier & 3PL Sync](https://steadysku.com/)** ([Shopify App Store](https://apps.shopify.com/steadysku)).

---

## Run Instantly in Browser (100% Client-Side, Free, No Signup)

If you want to drag-and-drop a Stocky PO `.csv` or vendor `.xlsx` workbook without installing anything locally:

- **[Shopify Stocky PO & Supplier Sheet to Inventory CSV Converter](https://steadysku.com/tools/stocky-po-to-shopify-csv/)**: Unpacks case-pack multiples (`Case of 6 / 12 / 24`), preserves leading-zero SKUs and 12-digit UPC barcodes, blocks temporary vendor promo invoices from corrupting baseline COGS, and tags `.99` retail price bumps with `retag-YYYY-MM-DD` for POS shelf labels.
- **[Shopify Supplier CSV & Excel Pre-Flight Trap Checker](https://steadysku.com/tools/csv-checker/)**: Audits up to 50,000 rows locally for `>20%` zero-out cliffs, duplicate warehouse SKUs, and Excel `E+11` barcode corruption.
- **[Shopify 3PL Committed vs. On-Hand Stock Simulator](https://steadysku.com/tools/3pl-committed-stock-calculator/)**: Calculates exact oversell risk when hourly 3PL feeds overwrite unfulfilled Shopify `Committed` orders.

---

## What Breaks When Multi-Vendor Stores Leave Stocky?

1. **Carton vs. Single-Unit Inversions**: Distributors invoice in cases (`4 cases x 12 units @ $168.00/case`), while Shopify Admin expects sellable single units (`48 units @ $14.00/each`). Importing raw vendor rows under-counts stock 12x and inflates COGS 12x.
2. **Promotional Cost Baseline Corruption**: When a vendor runs a temporary 15% show discount, naive CSV tools overwrite `InventoryItem.unitCost` permanently, distorting gross margin reports and future reorder pricing.
3. **Silent Margin Compression Without POS Shelf Retags**: When wholesale unit cost rises 12%, brick-and-mortar Shopify POS teams miss repricing physical shelf barcode stickers unless affected variants are flagged in one batch (`retag-YYYY-MM-DD`).

For a full migration breakdown comparing native Shopify Admin Purchase Orders, heavy ERPs, and automated vendor inbox workflows, read **[2026 Shopify Stocky Alternative for Multi-Vendor & POS Stores](https://steadysku.com/compare/stocky-alternative/)**.

---

## Quick Start (Node.js CLI)

Requires Node.js 18+ (zero external npm packages):

```bash
git clone https://github.com/moshu023/stocky-po-to-shopify-csv.git
cd stocky-po-to-shopify-csv
npm test
node ./bin/stocky-po-to-shopify.mjs ./fixtures/sample-stocky-po.csv --protect-promo --min-margin=0.52
```

## Quick Start (Go Package)

```bash
go get github.com/moshu023/stocky-po-to-shopify-csv@v1.0.0
```

```go
row := stockypo.ConvertLine(stockypo.POLine{
    SKU:              "004821",
    Barcode:          "089012345678",
    Location:         "Austin Flagship",
    OrderedQty:       4,
    CasePackMultiple: 12,
    InvoiceCaseCost:  168.00,
    CurrentUnitCost:  13.00,
    CurrentRetail:    28.99,
}, stockypo.GuardOptions{
    ProtectPromoBaseline: true,
    MinGrossMargin:       0.52,
    RetagDateStamp:       "2026-12-30",
})
// row.UnpackedEachUnits => 48, row.EffectiveUnitCost => 14.00, row.RecommendedRetail => 29.99, row.RetagLabel => "retag-2026-12-30"
```

---

## Related Engineering Guides

- [How to Sync Supplier PDF Price Lists & Email Stock to Shopify (Post-Stocky)](https://steadysku.com/guides/sync-supplier-pdf-price-lists-email-inventory-shopify/)
- [Prevent Broken Supplier CSVs From Zeroing Out Your Shopify Store](https://steadysku.com/guides/prevent-shopify-inventory-zero-out-supplier-csv/)
- [Fix Shopify CSV Stripped Leading Zeros & Excel Scientific Notation](https://steadysku.com/guides/fix-shopify-csv-leading-zeros-scientific-notation/)
- [Shopify Committed vs. Available Inventory: Stop 3PL Syncs From Overselling](https://steadysku.com/guides/shopify-committed-vs-available-3pl-overselling-fix/)

## License

MIT
