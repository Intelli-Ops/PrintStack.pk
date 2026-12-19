/**
 * Price calculation (SRS M2.3):
 *
 *   (base price + option extras) x quantity - quantity discount
 *
 * Plain functions with no database access, so the product page (browser) and the
 * server use exactly the same maths. Money is always whole paisa: Rs 3.50 = 350.
 */
export const MAX_QUANTITY = 1_000_000;

export type PriceOption = {
  id: string;
  name: string;
  isRequired: boolean;
  values: { id: string; label: string; extraPricePaisa: number }[];
};

export type PriceRules = {
  basePricePaisa: number;
  minQuantity: number;
  quantityStep: number;
  options: PriceOption[];
  discounts: { minQuantity: number; discountBps: number }[];
};

/** Chosen value id per option id. Optional options can be left out. */
export type Selection = Record<string, string | undefined>;

export type Quote =
  | { ok: false; error: string }
  | {
      ok: true;
      unitPricePaisa: number;
      subtotalPaisa: number;
      discountBps: number;
      discountPaisa: number;
      totalPaisa: number;
    };

/** "45" -> 4500, "3.50" -> 350, "1,200" -> 120000. Returns null if it isn't an amount. */
export function parseRupees(input: string): number | null {
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim().replace(/,/g, ""));
  if (!m) return null;
  const paisa = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
  return m[1] && paisa > 0 ? -paisa : paisa;
}

/** 350 -> "3.50", 4500 -> "45" (for form inputs). */
export function paisaToInput(paisa: number): string {
  return paisa % 100 === 0 ? String(paisa / 100) : (paisa / 100).toFixed(2);
}

/** 4500000 -> "Rs 45,000", 350 -> "Rs 3.50". */
export function formatRs(paisa: number): string {
  const digits = paisa % 100 === 0 ? 0 : 2;
  const amount = (Math.abs(paisa) / 100).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${paisa < 0 ? "-" : ""}Rs ${amount}`;
}

/** The choices a customer starts with: the first value of every required option. */
export function defaultSelection(options: PriceOption[]): Selection {
  return Object.fromEntries(options.filter((o) => o.isRequired).map((o) => [o.id, o.values[0]?.id]));
}

/** The cheapest possible price for one piece, shown as "from Rs X per piece". */
export function fromPricePaisa(p: {
  basePricePaisa: number;
  options: { isRequired: boolean; values: { extraPricePaisa: number }[] }[];
}): number {
  return p.options.reduce((sum, o) => {
    const extras = o.values.map((v) => v.extraPricePaisa);
    if (!o.isRequired) extras.push(0);
    return sum + (extras.length ? Math.min(...extras) : 0);
  }, p.basePricePaisa);
}

export function quantityError(quantity: number, minQuantity: number, step: number): string | null {
  const n = (v: number) => v.toLocaleString("en-US");
  if (!Number.isInteger(quantity)) return "Enter a whole number.";
  if (quantity < minQuantity) return `The minimum order is ${n(minQuantity)}.`;
  if (quantity > MAX_QUANTITY) return `The maximum order is ${n(MAX_QUANTITY)}.`;
  if ((quantity - minQuantity) % step !== 0) {
    return `Quantity goes up in steps of ${n(step)}: ${n(minQuantity)}, ${n(minQuantity + step)}, ${n(minQuantity + 2 * step)}…`;
  }
  return null;
}

export function calculatePrice(rules: PriceRules, selection: Selection, quantity: number): Quote {
  const qtyError = quantityError(quantity, rules.minQuantity, rules.quantityStep);
  if (qtyError) return { ok: false, error: qtyError };

  let unitPricePaisa = rules.basePricePaisa;
  for (const option of rules.options) {
    const chosen = selection[option.id];
    if (!chosen) {
      if (option.isRequired) return { ok: false, error: `Choose an option for ${option.name}.` };
      continue;
    }
    const value = option.values.find((v) => v.id === chosen);
    if (!value) return { ok: false, error: `That choice for ${option.name} is not available.` };
    unitPricePaisa += value.extraPricePaisa;
  }

  const subtotalPaisa = unitPricePaisa * quantity;
  const discountBps = rules.discounts
    .filter((d) => quantity >= d.minQuantity)
    .reduce((best, d) => (d.minQuantity > best.minQuantity ? d : best), { minQuantity: 0, discountBps: 0 }).discountBps;
  const discountPaisa = Math.round((subtotalPaisa * discountBps) / 10_000);
  return { ok: true, unitPricePaisa, subtotalPaisa, discountBps, discountPaisa, totalPaisa: subtotalPaisa - discountPaisa };
}
