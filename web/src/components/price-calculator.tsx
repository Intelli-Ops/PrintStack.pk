"use client";

import { useState } from "react";
import { calculatePrice, defaultSelection, formatRs, type PriceRules, type Selection } from "@/lib/pricing";
import { Button, cx, inputClass } from "./ui";

/** Option choices, quantity and the live price (M2.3). Uses the same maths as the server. */
export function PriceCalculator({ rules }: { rules: PriceRules }) {
  const [selection, setSelection] = useState<Selection>(() => defaultSelection(rules.options));
  const [quantity, setQuantity] = useState(String(rules.minQuantity));

  const amount = /^\d+$/.test(quantity.trim()) ? Number(quantity) : Number.NaN;
  const quote = calculatePrice(rules, selection, amount);

  /** One step up or down, landing on an allowed quantity even after an odd number was typed. */
  const step = (direction: 1 | -1) => {
    const steps = ((Number.isNaN(amount) ? rules.minQuantity : amount) - rules.minQuantity) / rules.quantityStep;
    const next = direction === 1 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1;
    setQuantity(String(rules.minQuantity + Math.max(0, next) * rules.quantityStep));
  };

  return (
    <div className="space-y-6">
      {rules.options.map((o) => (
        <fieldset key={o.id}>
          <legend className="mb-2 text-sm font-semibold text-ink">{o.name}</legend>
          <div className="flex flex-wrap gap-2">
            {[...(o.isRequired ? [] : [{ id: "", label: "None", extraPricePaisa: 0 }]), ...o.values].map((v) => {
              const checked = (selection[o.id] ?? "") === v.id;
              return (
                <label
                  key={v.id}
                  className={cx(
                    "relative cursor-pointer rounded-lg px-3.5 py-2 text-sm ring-inset has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500",
                    checked ? "bg-brand-50 font-semibold text-brand-800 ring-2 ring-brand-600" : "bg-white text-ink ring-1 ring-line hover:bg-canvas",
                  )}
                >
                  <input
                    type="radio"
                    name={o.id}
                    className="sr-only"
                    checked={checked}
                    onChange={() => setSelection({ ...selection, [o.id]: v.id || undefined })}
                  />
                  {v.label}
                  {v.extraPricePaisa !== 0 && (
                    <span className="ml-1.5 text-xs font-normal text-muted">
                      {v.extraPricePaisa > 0 && "+"}
                      {formatRs(v.extraPricePaisa)}
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <div>
        <label htmlFor="quantity" className="mb-2 block text-sm font-semibold text-ink">
          Quantity
        </label>
        <div className="flex max-w-60 gap-2">
          <Button type="button" variant="secondary" aria-label="Fewer" disabled={amount <= rules.minQuantity} onClick={() => step(-1)}>
            −
          </Button>
          <input
            id="quantity"
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            aria-invalid={!quote.ok}
            aria-describedby="quantity-hint"
            className={cx(inputClass(quote.ok ? undefined : quote.error), "text-center tabular-nums")}
          />
          <Button type="button" variant="secondary" aria-label="More" onClick={() => step(1)}>
            +
          </Button>
        </div>
        <p id="quantity-hint" role={quote.ok ? undefined : "alert"} className={cx("mt-2 text-xs", quote.ok ? "text-muted" : "text-red-700")}>
          {quote.ok ? `Minimum ${rules.minQuantity.toLocaleString("en-US")}` : quote.error}
        </p>
        {rules.discounts.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-emerald-700">
            {rules.discounts.map((d) => (
              <li key={d.minQuantity}>
                {d.minQuantity.toLocaleString("en-US")} or more: {d.discountBps / 100}% off
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="space-y-2 rounded-xl bg-canvas p-5 text-sm ring-1 ring-line" aria-live="polite">
        <Row label="Price per piece" value={quote.ok ? formatRs(quote.unitPricePaisa) : "–"} />
        {quote.ok && quote.discountPaisa > 0 && (
          <>
            <Row label="Subtotal" value={formatRs(quote.subtotalPaisa)} />
            <Row label={`Discount (${quote.discountBps / 100}%)`} value={formatRs(-quote.discountPaisa)} />
          </>
        )}
        <div className="flex items-baseline justify-between border-t border-line pt-3">
          <dt className="font-semibold text-ink">Total</dt>
          <dd className="text-2xl font-bold tabular-nums text-ink" data-testid="total">
            {quote.ok ? formatRs(quote.totalPaisa) : "–"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums text-ink">{value}</dd>
    </div>
  );
}
