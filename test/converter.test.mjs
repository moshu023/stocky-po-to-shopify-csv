import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { convertPOLine, parseSimpleCSV } from "../bin/stocky-po-to-shopify.mjs";

test("unpacks case packs, preserves leading zeros, guards promo cost, and flags .99 POS retags", () => {
  const csv = fs.readFileSync(new URL("../fixtures/sample-stocky-po.csv", import.meta.url), "utf8");
  const rows = parseSimpleCSV(csv);
  assert.equal(rows.length, 3);

  // Row 1: 4 cases * 12 = 48 units; $168 / 12 = $14.00 (> $13.00); 52% margin target -> $29.16 -> $29.99
  const r1 = convertPOLine(rows[0], { protectPromoCost: true, minMargin: 0.52, dateStamp: "2026-12-30" });
  assert.equal(r1.sku, "004821");
  assert.equal(r1.unpackedUnits, 48);
  assert.equal(r1.effectiveCost, 14.0);
  assert.equal(r1.recommendedRetail, 29.99);
  assert.equal(r1.retag, "retag-2026-12-30");

  // Row 2: Promo case cost $54 / 6 = $9.00 (< baseline $11.50) -> guarded at $11.50!
  const r2 = convertPOLine(rows[1], { protectPromoCost: true, minMargin: 0.52, dateStamp: "2026-12-30" });
  assert.equal(r2.unpackedUnits, 36);
  assert.equal(r2.promoGuarded, true);
  assert.equal(r2.effectiveCost, 11.5);
  assert.equal(r2.recommendedRetail, 24.99);
  assert.equal(r2.retag, "");
});
