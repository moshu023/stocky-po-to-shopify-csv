// Package stockypo converts legacy Shopify Stocky purchase order exports and
// distributor case-pack spreadsheets into clean, single-unit Shopify Inventory
// CSV records with baseline COGS protection and .99 retail margin guardrails.
//
// Interactive browser converter (100% client-side, free, no signup):
// https://steadysku.com/tools/stocky-po-to-shopify-csv/
//
// Automated Shopify supplier PDF, CSV, Excel & 3PL sync app:
// https://steadysku.com/ (https://apps.shopify.com/steadysku)
package stockypo

import (
	"fmt"
	"math"
)

// POLine represents a single line item from a Stocky Purchase Order export or
// a wholesale vendor packing/invoice sheet.
type POLine struct {
	SKU              string
	Barcode          string
	Title            string
	Location         string
	OrderedQty       int
	CasePackMultiple int
	InvoiceCaseCost  float64
	CurrentUnitCost  float64
	CurrentRetail    float64
}

// GuardOptions configures pre-import cost and margin guardrails before writing
// to Shopify Admin or generating POS shelf-label retag batches.
type GuardOptions struct {
	// ProtectPromoBaseline prevents temporary vendor promotional discounts from
	// overwriting a variant's true baseline InventoryItem.unitCost in Shopify.
	ProtectPromoBaseline bool

	// MinGrossMargin triggers a .99 retail price bump when the effective unit
	// cost compresses gross margin below this ratio (e.g. 0.52 for 52% margin).
	MinGrossMargin float64

	// RetagDateStamp appends "retag-YYYY-MM-DD" when retail price changes so
	// brick-and-mortar Shopify POS staff know which shelf barcodes to reprint.
	RetagDateStamp string
}

// ShopifyImportRow represents the normalized single-unit output ready for
// Shopify Inventory / Variant CSV import or Admin GraphQL 2025-10 sync.
type ShopifyImportRow struct {
	SKU               string
	Barcode           string
	Location          string
	UnpackedEachUnits int
	EffectiveUnitCost float64
	RecommendedRetail float64
	PromoCostGuarded  bool
	NeedsPOSShelfTag  bool
	RetagLabel        string
}

// ConvertLine unpacks distributor carton multiples into sellable single units,
// guards baseline COGS against temporary vendor promo invoices, and enforces
// minimum gross margin targets rounded to .99 retail endings.
func ConvertLine(line POLine, opts GuardOptions) ShopifyImportRow {
	pack := line.CasePackMultiple
	if pack < 1 {
		pack = 1
	}

	unpackedQty := line.OrderedQty * pack
	rawUnitCost := 0.0
	if line.InvoiceCaseCost > 0 {
		rawUnitCost = math.Round((line.InvoiceCaseCost/float64(pack))*100) / 100
	}

	effectiveCost := rawUnitCost
	promoGuarded := false
	if opts.ProtectPromoBaseline && line.CurrentUnitCost > 0 && rawUnitCost > 0 && rawUnitCost < line.CurrentUnitCost {
		effectiveCost = line.CurrentUnitCost
		promoGuarded = true
	}
	if effectiveCost == 0 && line.CurrentUnitCost > 0 {
		effectiveCost = line.CurrentUnitCost
	}

	retail := line.CurrentRetail
	needsTag := false
	retag := ""

	if opts.MinGrossMargin > 0 && opts.MinGrossMargin < 0.95 && effectiveCost > 0 {
		targetRaw := effectiveCost / (1.0 - opts.MinGrossMargin)
		floored := math.Floor(targetRaw)
		candidate := floored + 0.99
		if candidate < targetRaw {
			candidate = floored + 1.99
		}
		candidate = math.Round(candidate*100) / 100

		if retail == 0 || ((retail-effectiveCost)/retail) < opts.MinGrossMargin {
			if math.Abs(candidate-retail) >= 0.01 {
				retail = candidate
				needsTag = true
				if opts.RetagDateStamp != "" {
					retag = fmt.Sprintf("retag-%s", opts.RetagDateStamp)
				} else {
					retag = "retag-pos"
				}
			}
		}
	}

	return ShopifyImportRow{
		SKU:               line.SKU,
		Barcode:           line.Barcode,
		Location:          line.Location,
		UnpackedEachUnits: unpackedQty,
		EffectiveUnitCost: effectiveCost,
		RecommendedRetail: retail,
		PromoCostGuarded:  promoGuarded,
		NeedsPOSShelfTag:  needsTag,
		RetagLabel:        retag,
	}
}
