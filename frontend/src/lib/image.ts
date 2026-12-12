"use client";
import { supabase } from "./supabase/client";

/** Downscale + re-encode to JPEG in the browser (also strips EXIF/location metadata). */
export async function compressImage(file: File, maxSide = 1600, quality = 0.86): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > 20 * 1024 * 1024) throw new Error("That image is larger than 20 MB.");
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not process image"))), "image/jpeg", quality));
}

/** Upload to the private bucket under the user's own folder. Returns the storage path. */
export async function uploadUserImage(file: File, folder: "items" | "colour"): Promise<string> {
  const sb = supabase();
  const { data } = await sb.auth.getUser();
  if (!data.user) throw new Error("Please log in again.");
  const blob = await compressImage(file);
  const path = `${data.user.id}/${folder}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from("wardrobe").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(error.message);
  return path;
}
