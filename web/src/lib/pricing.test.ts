/** Run with: npm test */
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculatePrice, defaultSelection, formatRs, fromPricePaisa, paisaToInput, parseRupees, quantityError, type PriceRules } from "./pricing";

// The two products from the SRS example order.
const pizzaBox: PriceRules = {
  basePricePaisa: 4500,
  minQuantity: 100,
  quantityStep: 50,
  options: [
    { id: "size", name: "Size", isRequired: true, values: [{ id: "12", label: "12 inch", extraPricePaisa: 0 }, { id: "10", label: "10 inch", extraPricePaisa: -500 }] },
    { id: "finish", name: "Finish", isRequired: false, values: [{ id: "gloss", label: "Gloss", extraPricePaisa: 300 }] },
  ],
  discounts: [{ minQuantity: 5000, discountBps: 1000 }, { minQuantity: 1001, discountBps: 500 }],
};
const card: PriceRules = {
  basePricePaisa: 500,
  minQuantity: 100,
  quantityStep: 100,
  options: [{ id: "sides", name: "Sides", isRequired: true, values: [{ id: "1", label: "1 side", extraPricePaisa: 0 }, { id: "2", label: "2 sides", extraPricePaisa: 100 }] }],
  discounts: [],
};
const total = (r: PriceRules, s: Record<string, string>, q: number) => {
  const quote = calculatePrice(r, s, q);
  assert.ok(quote.ok, quote.ok ? "" : quote.error);
  return quote.totalPaisa;
};

test("SRS example: 1,000 pizza boxes cost Rs 45,000", () => assert.equal(total(pizzaBox, { size: "12" }, 1000), 4_500_000));
test("SRS example: 500 two-sided cards cost Rs 3,000", () => assert.equal(total(card, { sides: "2" }, 500), 300_000));
test("optional extras are added per piece", () => assert.equal(total(pizzaBox, { size: "12", finish: "gloss" }, 100), 480_000));
test("cheaper values reduce the price", () => assert.equal(total(pizzaBox, { size: "10" }, 100), 400_000));

test("discount starts at its quantity, and the highest tier wins", () => {
  assert.equal(total(pizzaBox, { size: "12" }, 1050), 4500 * 1050 * 0.95);
  assert.equal(total(pizzaBox, { size: "12" }, 5000), 4500 * 5000 * 0.9);
});
test("discounts round to whole paisa", () => {
  const q = calculatePrice({ ...card, basePricePaisa: 333, minQuantity: 1, quantityStep: 1, discounts: [{ minQuantity: 1, discountBps: 250 }] }, { sides: "1" }, 7);
  assert.ok(q.ok && Number.isInteger(q.totalPaisa) && q.discountPaisa === 58);
});

test("quantity rules", () => {
  assert.equal(quantityError(100, 100, 50), null);
  assert.equal(quantityError(150, 100, 50), null);
  assert.match(quantityError(50, 100, 50)!, /minimum/);
  assert.match(quantityError(120, 100, 50)!, /steps of 50/);
  assert.match(quantityError(Number.NaN, 100, 50)!, /whole number/);
  assert.match(quantityError(100.5, 100, 50)!, /whole number/);
});
test("missing or unknown choices are rejected", () => {
  assert.equal(calculatePrice(card, {}, 100).ok, false);
  assert.equal(calculatePrice(card, { sides: "hacked" }, 100).ok, false);
});
test("defaults and 'from' price", () => {
  assert.deepEqual(defaultSelection(pizzaBox.options), { size: "12" });
  assert.equal(fromPricePaisa(pizzaBox), 4000);
  assert.equal(fromPricePaisa(card), 500);
});
test("money in and out", () => {
  for (const [text, paisa] of [["45", 4500], ["3.5", 350], ["3.50", 350], ["1,200", 120000], ["-2", -200], ["0", 0]] as const) assert.equal(parseRupees(text), paisa);
  for (const bad of ["", "abc", "1.234", "--1", "1e5"]) assert.equal(parseRupees(bad), null);
  assert.equal(formatRs(4_500_000), "Rs 45,000");
  assert.equal(formatRs(350), "Rs 3.50");
  assert.equal(formatRs(-200), "-Rs 2");
  assert.equal(paisaToInput(350), "3.50");
});
