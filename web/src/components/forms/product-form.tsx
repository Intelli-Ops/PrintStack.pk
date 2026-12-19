"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ChangeEvent, type ReactNode } from "react";
import { saveProduct } from "@/app/actions/catalogue";
import type { MockupShape } from "@/db/schema";
import type { AdminCategoryNode, getAdminProduct } from "@/lib/catalogue-admin";
import { Alert, Button, ButtonLink, Card, Field, inputClass, TextArea } from "../ui";
import { PhotoPicker } from "./photo-picker";

type Product = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;
type Draft = Omit<Product, "id" | "slug" | "options"> & {
  options: { id?: string; name: string; isRequired: boolean; values: { id?: string; label: string; extraPrice: string }[] }[];
};

const SHAPES: Record<MockupShape, string> = {
  flat: "Flat (cards, flyers, labels, banners)",
  pizza_box: "Pizza box",
  folding_box: "Folding box",
  mailer_box: "Mailer box",
  paper_bag: "Paper bag",
  cup: "Cup",
};

const emptyDraft: Draft = {
  name: "",
  categoryId: "",
  description: "",
  mockupShape: "flat",
  basePrice: "",
  minQuantity: "100",
  quantityStep: "50",
  leadTimeDays: "",
  isHidden: false,
  images: [],
  options: [],
  discounts: [],
};

/** Returns a copy of the list with item `i` replaced, or removed when `item` is null. */
function change<T>(list: T[], i: number, item: T | null): T[] {
  return list.flatMap((x, n) => (n === i ? (item === null ? [] : [item]) : [x]));
}

export function ProductForm({ product, categories }: { product?: Product; categories: AdminCategoryNode[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(product ?? emptyDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string }>();
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();

  // After a save the server sends the product back with ids for new options; start again from that copy.
  const [loaded, setLoaded] = useState(product);
  if (product !== loaded) {
    setLoaded(product);
    if (product && message?.tone === "success") setDraft(product);
  }

  /** Changes the form and clears the error of the field that was edited (`at`), or of the whole list when rows were added or removed. */
  const set = (patch: Partial<Draft>, at = Object.keys(patch)[0]) => {
    setDraft((d) => ({ ...d, ...patch }));
    setErrors((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== at && !key.startsWith(`${at}.`))));
    setMessage(undefined);
  };
  const text = (key: "name" | "basePrice" | "minQuantity" | "quantityStep" | "leadTimeDays") => ({
    name: key,
    value: draft[key],
    error: errors[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => set({ [key]: e.target.value }),
  });

  function save() {
    startTransition(async () => {
      const res = await saveProduct({
        id: product?.id,
        name: draft.name,
        categoryId: draft.categoryId,
        description: draft.description,
        mockupShape: draft.mockupShape,
        basePrice: draft.basePrice,
        minQuantity: draft.minQuantity,
        quantityStep: draft.quantityStep,
        leadTimeDays: draft.leadTimeDays,
        isHidden: draft.isHidden,
        images: draft.images.map((p) => p.path),
        options: draft.options,
        discounts: draft.discounts,
      });
      setErrors(res.ok ? {} : (res.fields ?? {}));
      if (!res.ok) setMessage({ tone: "error", text: res.error });
      else if (product) setMessage({ tone: "success", text: "Product saved." });
      else router.push("/admin/products");
    });
  }

  return (
    <form
      noValidate
      className="max-w-3xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {/* Nothing can be edited while saving, so no change is lost when the saved copy comes back. */}
      <fieldset disabled={pending} className="min-w-0 space-y-6">
        <Section title="Product">
          <Field label="Name" placeholder="Pizza box" {...text("name")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Sub-category"
              name="categoryId"
              value={draft.categoryId}
              error={errors.categoryId}
              onChange={(categoryId) => set({ categoryId })}
            >
              <option value="">Choose…</option>
              {categories.map((c) => (
                <optgroup key={c.id} label={c.name}>
                  {c.children.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
            <Select
              label="3D preview shape"
              name="mockupShape"
              value={draft.mockupShape}
              onChange={(v) => set({ mockupShape: v as MockupShape })}
            >
              {Object.entries(SHAPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <TextArea
            label="Description"
            name="description"
            optional
            rows={4}
            value={draft.description}
            error={errors.description}
            onChange={(e) => set({ description: e.target.value })}
          />
          <div>
            <p className="mb-1.5 text-sm font-medium">Photos</p>
            <PhotoPicker photos={draft.images} onChange={(images) => set({ images })} max={8} onBusyChange={setUploading} />
          </div>
        </Section>

        <Section title="Price and quantity">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Base price per piece (Rs)" inputMode="decimal" placeholder="45" {...text("basePrice")} />
            <Field label="Working days to make" inputMode="numeric" placeholder="5" {...text("leadTimeDays")} />
            <Field label="Minimum quantity" inputMode="numeric" {...text("minQuantity")} />
            <Field
              label="Quantity goes up in steps of"
              inputMode="numeric"
              hint="Minimum 100 with steps of 50 allows 100, 150, 200…"
              {...text("quantityStep")}
            />
          </div>
        </Section>

        <Section
          title="Options"
          description="Choices like size or material. “Extra” is added to the price of every piece. Required options start on their first choice."
        >
          {draft.options.map((o, oi) => {
            const at = `options.${oi}`;
            const update = (patch: Partial<typeof o>, field?: string) =>
              set({ options: change(draft.options, oi, { ...o, ...patch }) }, field ? `${at}.${field}` : undefined);
            return (
              <div key={oi} role="group" aria-label={`Option ${oi + 1}`} className="space-y-3 rounded-xl bg-canvas p-4 ring-1 ring-line">
                <div className="flex flex-wrap items-start gap-3">
                  <Field
                    className="min-w-48 flex-1"
                    name={`${at}.name`}
                    label="Option name"
                    placeholder="Size"
                    value={o.name}
                    error={errors[`${at}.name`]}
                    onChange={(e) => update({ name: e.target.value }, "name")}
                  />
                  <label className="mt-6.5 flex items-center gap-2 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-brand-600"
                      checked={o.isRequired}
                      onChange={(e) => update({ isRequired: e.target.checked }, "isRequired")}
                    />
                    Required
                  </label>
                  <Button type="button" variant="danger" className="mt-6.5" onClick={() => set({ options: change(draft.options, oi, null) })}>
                    Remove option
                  </Button>
                </div>
                {o.values.map((v, vi) => {
                  const updateValue = (patch: Partial<typeof v>) =>
                    update({ values: change(o.values, vi, { ...v, ...patch }) }, `values.${vi}.${Object.keys(patch)[0]}`);
                  return (
                    <div key={vi} className="flex items-start gap-3">
                      <Field
                        className="flex-1"
                        name={`${at}.values.${vi}.label`}
                        label="Choice"
                        placeholder="12 inch"
                        value={v.label}
                        error={errors[`${at}.values.${vi}.label`]}
                        onChange={(e) => updateValue({ label: e.target.value })}
                      />
                      <Field
                        className="w-28"
                        name={`${at}.values.${vi}.extraPrice`}
                        label="Extra (Rs)"
                        value={v.extraPrice}
                        error={errors[`${at}.values.${vi}.extraPrice`]}
                        onChange={(e) => updateValue({ extraPrice: e.target.value })}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        className="mt-6.5"
                        aria-label={`Remove choice ${v.label || vi + 1}`}
                        disabled={o.values.length === 1}
                        onClick={() => update({ values: change(o.values, vi, null) })}
                      >
                        ✕
                      </Button>
                    </div>
                  );
                })}
                <Button type="button" variant="ghost" onClick={() => update({ values: [...o.values, { label: "", extraPrice: "0" }] })}>
                  + Add choice
                </Button>
              </div>
            );
          })}
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              set({ options: [...draft.options, { name: "", isRequired: true, values: [{ label: "", extraPrice: "0" }] }] })
            }
          >
            + Add option
          </Button>
        </Section>

        <Section title="Quantity discounts" description="Optional. For “5% off above 1,000 pieces”, enter 1001 and 5.">
          {draft.discounts.map((d, i) => {
            const update = (patch: Partial<typeof d>) =>
              set({ discounts: change(draft.discounts, i, { ...d, ...patch }) }, `discounts.${i}.${Object.keys(patch)[0]}`);
            return (
              <div key={i} className="flex items-start gap-3">
                <Field
                  className="flex-1"
                  name={`discounts.${i}.minQuantity`}
                  label="From quantity"
                  inputMode="numeric"
                  value={d.minQuantity}
                  error={errors[`discounts.${i}.minQuantity`]}
                  onChange={(e) => update({ minQuantity: e.target.value })}
                />
                <Field
                  className="flex-1"
                  name={`discounts.${i}.percent`}
                  label="Discount (%)"
                  inputMode="decimal"
                  value={d.percent}
                  error={errors[`discounts.${i}.percent`]}
                  onChange={(e) => update({ percent: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  className="mt-6.5"
                  aria-label={`Remove discount ${i + 1}`}
                  onClick={() => set({ discounts: change(draft.discounts, i, null) })}
                >
                  ✕
                </Button>
              </div>
            );
          })}
          <Button
            type="button"
            variant="secondary"
            onClick={() => set({ discounts: [...draft.discounts, { minQuantity: "", percent: "" }] })}
          >
            + Add discount
          </Button>
        </Section>
      </fieldset>

      <Card className="sticky bottom-4 space-y-4 shadow-lg">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <div className="flex flex-wrap items-center gap-4">
          <Button disabled={pending || uploading}>{pending ? "Saving…" : product ? "Save changes" : "Create product"}</Button>
          <ButtonLink href="/admin/products" variant="secondary">
            {product ? "Back to products" : "Cancel"}
          </ButtonLink>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-brand-600"
              disabled={pending}
              checked={!draft.isHidden}
              onChange={(e) => set({ isHidden: !e.target.checked })}
            />
            Show on the website
          </label>
        </div>
      </Card>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-base font-bold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {children}
    </Card>
  );
}

function Select({
  label,
  name,
  value,
  error,
  onChange,
  children,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={`f-${name}`}
        name={name}
        value={value}
        aria-invalid={!!error}
        className={inputClass(error)}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
      {error && <p className="mt-1.5 text-xs text-red-700">{error}</p>}
    </div>
  );
}
