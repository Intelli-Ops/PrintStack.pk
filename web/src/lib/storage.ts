import "server-only";
import { randomUUID } from "node:crypto";

/** Photos for categories and products, kept in the public Supabase Storage bucket. */
const BUCKET = "public-assets";
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // same limit as the bucket
export const IMAGE_PATH = /^catalogue\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/;

export function imageUrl(path: string): string {
  return `${process.env.SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;
}

/** Looks at the first bytes of the file, because a file name or type can be faked. */
function detectImage(b: Uint8Array): { ext: string; mime: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", mime: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}

function storageRequest(path: string, init: RequestInit): Promise<Response> {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!process.env.SUPABASE_URL || !key) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set to upload photos.");
  return fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET}${path}`, {
    ...init,
    headers: { ...init.headers, apikey: key, authorization: `Bearer ${key}` },
  });
}

export async function uploadImage(file: File): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "The photo is too big. The limit is 2 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImage(bytes);
  if (!type) return { ok: false, error: "Upload a JPG, PNG or WebP photo." };

  const path = `catalogue/${randomUUID()}.${type.ext}`;
  const res = await storageRequest(`/${path}`, {
    method: "POST",
    // The name is random and never reused, so browsers can keep the file for a year.
    headers: { "content-type": type.mime, "cache-control": "max-age=31536000" },
    body: bytes,
  });
  if (!res.ok) {
    console.error(`Photo upload failed (${res.status}): ${await res.text().catch(() => "")}`);
    return { ok: false, error: "The photo couldn't be uploaded. Please try again." };
  }
  return { ok: true, path };
}

/** Removes files nobody uses any more. A failure only leaves a stray file, so it never blocks the admin. */
export async function deleteImages(paths: string[]): Promise<void> {
  const prefixes = paths.filter((p) => IMAGE_PATH.test(p));
  if (!prefixes.length) return;
  try {
    const res = await storageRequest("", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prefixes }),
    });
    if (!res.ok) console.error(`Photo delete failed (${res.status})`);
  } catch (e) {
    console.error("Photo delete failed", e);
  }
}
