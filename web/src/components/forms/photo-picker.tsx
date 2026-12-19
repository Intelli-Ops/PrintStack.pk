"use client";

import { useRef, useState } from "react";
import { uploadCataloguePhoto } from "@/app/actions/catalogue";
import { buttonClass } from "../ui";

export type Photo = { path: string; url: string };

const MAX_SIDE = 1600;

/** Phone photos are huge. Shrink them in the browser so uploads are quick and pages stay fast. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Browsers that can't write WebP return a PNG instead, which is also accepted.
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.85));
  if (!blob) throw new Error("Could not read the photo");
  return blob;
}

/** Uploads straight away; the photo is attached to the category or product when the form is saved. */
export function PhotoPicker({
  photos,
  onChange,
  max = 1,
  onBusyChange,
}: {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  max?: number;
  onBusyChange?: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function add(files: File[]) {
    setBusy(true);
    onBusyChange?.(true);
    setError(files.length > max - photos.length ? `You can add up to ${max} photos. The extra ones were skipped.` : undefined);
    const added: Photo[] = [];
    for (const file of files.slice(0, max - photos.length)) {
      let body: Blob;
      try {
        body = await shrink(file);
      } catch {
        setError(`${file.name} isn't a photo we can read. Use JPG, PNG or WebP.`);
        continue;
      }
      try {
        const form = new FormData();
        form.set("photo", body, "photo");
        const res = await uploadCataloguePhoto(form);
        if (res.ok) added.push({ path: res.path, url: res.url });
        else setError(res.error);
      } catch {
        setError("The upload failed. Check your internet and try again.");
      }
    }
    if (added.length) onChange([...photos, ...added]);
    if (input.current) input.current.value = "";
    setBusy(false);
    onBusyChange?.(false);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {photos.map((p, i) => (
          <div key={p.path} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- small admin preview */}
            <img src={p.url} alt={`Photo ${i + 1}`} className="size-24 rounded-lg object-cover ring-1 ring-line" />
            <div className="mt-1 flex justify-between gap-2 text-xs font-semibold">
              {i > 0 ? (
                <button type="button" disabled={busy} className="text-brand-700" onClick={() => onChange([p, ...photos.filter((x) => x !== p)])}>
                  Make main
                </button>
              ) : (
                <span className="text-muted">{max > 1 ? "Main" : ""}</span>
              )}
              <button
                type="button"
                disabled={busy}
                className="text-red-700"
                aria-label={`Remove photo ${i + 1}`}
                onClick={() => onChange(photos.filter((x) => x !== p))}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        {photos.length < max && (
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className={buttonClass("secondary")}>
            {busy ? "Uploading…" : photos.length ? "Add another photo" : "Upload photo"}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={max > 1}
        aria-label="Choose photo"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => e.target.files?.length && add([...e.target.files])}
      />
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
