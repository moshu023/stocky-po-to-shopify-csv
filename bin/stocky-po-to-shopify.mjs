#!/usr/bin/env node
import fs from "node:fs";

export function convertPOLine(line, opts = {}) {
  const pack = Math.max(1, Number(line.casePack || 1));
  const ordered = Math.max(0, Number(line.orderedQty || 0));
  const unpackedUnits = ordered * pack;

  const invoiceCost = Number(line.invoiceCost || 0);
  const currentCost = Number(line.currentUnitCost || 0);
  const currentRetail = Number(line.currentRetail || 0);

  const rawUnitCost = invoiceCost > 0 ? Math.round((invoiceCost / pack) * 100) / 100 : 0;
  let effectiveCost = rawUnitCost || currentCost;
  let promoGuarded = false;

  if (opts.protectPromoCost && currentCost > 0 && rawUnitCost > 0 && rawUnitCost < currentCost) {
    effectiveCost = currentCost;
    promoGuarded = true;
  }

  let recommendedRetail = currentRetail;
  let retag = "";
  const minMargin = Number(opts.minMargin || 0);

  if (minMargin > 0 && minMargin < 0.95 && effectiveCost > 0) {
    const currentMargin = currentRetail > 0 ? (currentRetail - effectiveCost) / currentRetail : -1;
    if (currentRetail === 0 || currentMargin < minMargin) {
      const targetRaw = effectiveCost / (1 - minMargin);
      let candidate = Math.floor(targetRaw) + 0.99;
      if (candidate < targetRaw) candidate = Math.floor(targetRaw) + 1.99;
      candidate = Math.round(candidate * 100) / 100;
      if (Math.abs(candidate - currentRetail) >= 0.01) {
        recommendedRetail = candidate;
        const stamp = opts.dateStamp || new Date().toISOString().slice(0, 10);
        retag = `retag-${stamp}`;
      }
    }
  }

  return {
    sku: String(line.sku || "").trim(),
    barcode: String(line.barcode || "").trim(),
    location: String(line.location || "Main Warehouse").trim(),
    unpackedUnits,
    effectiveCost,
    recommendedRetail,
    promoGuarded,
    retag,
  };
}

export function parseSimpleCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((row) => {
    const cols = row.split(",").map((c) => c.trim());
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = cols[i] ?? "";
    });
    return {
      sku: obj["sku"] || obj["variant sku"] || "",
      barcode: obj["barcode"] || obj["upc"] || "",
      location: obj["location"] || "Main Warehouse",
      orderedQty: Number(obj["qty"] || obj["ordered"] || obj["quantity"] || 0),
      casePack: Number(obj["case_pack"] || obj["pack_size"] || 1),
      invoiceCost: Number(obj["cost"] || obj["case_cost"] || obj["cost price"] || 0),
      currentUnitCost: Number(obj["baseline_cost"] || obj["current_cost"] || 0),
      currentRetail: Number(obj["retail_price"] || obj["price"] || 0),
    };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Usage: stocky-po-to-shopify <stocky-po.csv> [--protect-promo] [--min-margin=0.52]");
    process.exit(1);
  }
  const protectPromoCost = process.argv.includes("--protect-promo");
  const marginArg = process.argv.find((a) => a.startsWith("--min-margin="));
  const minMargin = marginArg ? Number(marginArg.split("=")[1]) : 0.5;

  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = parseSimpleCSV(raw);
  const out = ["SKU,Barcode,Location,Incoming Each Qty,Unit Cost,Retail Price,POS Retag"];
  for (const row of parsed) {
    const res = convertPOLine(row, { protectPromoCost, minMargin, dateStamp: "2026-12-30" });
    out.push(
      `${res.sku},${res.barcode},${res.location},${res.unpackedUnits},${res.effectiveCost.toFixed(2)},${res.recommendedRetail.toFixed(2)},${res.retag}`
    );
  }
  console.log(out.join("\n"));
}
