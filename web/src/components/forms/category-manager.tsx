"use client";

import { useEffect, useRef, useState, useTransition, type ComponentProps } from "react";
import { deleteCategory, moveCategory, saveCategory, setCategoryHidden, type Result } from "@/app/actions/catalogue";
import type { AdminCategory, AdminCategoryNode } from "@/lib/catalogue-admin";
import { Alert, Badge, Button, Card, cx, Field } from "../ui";
import { PhotoPicker, type Photo } from "./photo-picker";

type Editing = { category?: AdminCategory; parent?: AdminCategory };

export function CategoryManager({ tree }: { tree: AdminCategoryNode[] }) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<Result>) =>
    startTransition(async () => {
      setError(undefined);
      const res = await action();
      if (!res.ok) setError(res.error);
    });

  const row = (c: AdminCategory, i: number, siblings: AdminCategory[], info: string) => (
    <div className={cx("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3", c.parentId && "sm:pl-10")}>
      {c.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- small admin preview
        <img src={c.image.url} alt="" className="size-10 rounded-md object-cover ring-1 ring-line" />
      ) : (
        <span className="size-10 rounded-md bg-canvas ring-1 ring-line" />
      )}
      <div className="min-w-40 flex-1">
        <p className={cx("text-sm text-ink", c.parentId ? "font-medium" : "font-bold")}>
          {c.name} {c.isHidden && <Badge>Hidden</Badge>}
        </p>
        <p className="text-xs text-muted">{info}</p>
      </div>
      <div className="flex items-center gap-1 text-xs font-semibold">
        <RowButton label={`Move ${c.name} up`} disabled={pending || i === 0} onClick={() => run(() => moveCategory(c.id, "up"))}>
          ↑
        </RowButton>
        <RowButton
          label={`Move ${c.name} down`}
          disabled={pending || i === siblings.length - 1}
          onClick={() => run(() => moveCategory(c.id, "down"))}
        >
          ↓
        </RowButton>
        <RowButton label={`Edit ${c.name}`} disabled={pending} onClick={() => setEditing({ category: c })}>
          Edit
        </RowButton>
        <RowButton
          label={`${c.isHidden ? "Show" : "Hide"} ${c.name}`}
          disabled={pending}
          onClick={() => run(() => setCategoryHidden(c.id, !c.isHidden))}
        >
          {c.isHidden ? "Show" : "Hide"}
        </RowButton>
        <RowButton
          label={`Delete ${c.name}`}
          danger
          disabled={pending}
          onClick={() => confirm(`Delete "${c.name}"? This can't be undone.`) && run(() => deleteCategory(c.id))}
        >
          Delete
        </RowButton>
      </div>
    </div>
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Button onClick={() => setEditing({})}>Add category</Button>
        {pending && <span className="text-sm text-muted">Saving…</span>}
      </div>
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="space-y-4">
        {tree.length === 0 && (
          <Card className="text-center text-sm text-muted">No categories yet. Add your first one, like “Food packaging”.</Card>
        )}
        {tree.map((c, i) => (
          <Card key={c.id} className="divide-y divide-line p-0! sm:p-0!">
            {row(c, i, tree, c.children.length === 1 ? "1 sub-category" : `${c.children.length} sub-categories`)}
            {c.children.map((s, si) => (
              <div key={s.id}>{row(s, si, c.children, s.productCount === 1 ? "1 product" : `${s.productCount} products`)}</div>
            ))}
            <div className="px-4 py-3 sm:pl-10">
              <button
                type="button"
                className="text-sm font-semibold text-brand-700 hover:text-brand-900"
                onClick={() => setEditing({ parent: c })}
              >
                + Add sub-category<span className="sr-only"> to {c.name}</span>
              </button>
            </div>
          </Card>
        ))}
      </div>
      {editing && <CategoryDialog {...editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function RowButton({ label, danger, ...props }: ComponentProps<"button"> & { label: string; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cx(
        "rounded-md px-2 py-1.5 hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-35",
        danger ? "text-red-700" : "text-brand-700",
      )}
      {...props}
    />
  );
}

function CategoryDialog({ category, parent, onClose }: Editing & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(category?.name ?? "");
  const [photos, setPhotos] = useState<Photo[]>(category?.image ? [category.image] : []);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{ error: string; fields?: Record<string, string> }>();
  const [pending, startTransition] = useTransition();
  useEffect(() => dialog.current?.showModal(), []);

  function save() {
    startTransition(async () => {
      const res = await saveCategory({
        id: category?.id,
        parentId: category?.parentId ?? parent?.id ?? null,
        name,
        imagePath: photos[0]?.path ?? null,
      });
      if (res.ok) onClose();
      else setResult(res);
    });
  }

  const title = category ? `Edit ${category.name}` : parent ? `Add sub-category to ${parent.name}` : "Add category";
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={title}
      className="m-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl backdrop:bg-ink/40"
    >
      <form
        className="space-y-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h2 className="text-lg font-bold">{title}</h2>
        {result && !result.fields?.name && <Alert>{result.error}</Alert>}
        <Field
          label="Name"
          name="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setResult(undefined);
          }}
          error={result?.fields?.name}
          placeholder={parent ? "Pizza boxes" : "Food packaging"}
          autoFocus
        />
        <div>
          <p className="mb-1.5 text-sm font-medium">Photo</p>
          <PhotoPicker photos={photos} onChange={setPhotos} onBusyChange={setUploading} />
        </div>
        <div className="flex gap-3">
          <Button disabled={pending || uploading}>{pending ? "Saving…" : "Save"}</Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </dialog>
  );
}
