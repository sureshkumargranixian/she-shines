import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { AwsClient } from "aws4fetch";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/auth/customer";

const MAX_BYTES = 8 * 1024 * 1024;

/** Detects real image type from magic bytes (never trust the file name / MIME). */
export function sniffImage(buf: Buffer): "jpeg" | "png" | "webp" | "gif" | "avif" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "webp";
  if (buf.subarray(0, 3).toString() === "GIF") return "gif";
  if (buf.subarray(4, 12).toString() === "ftypavif") return "avif";
  return null;
}

/**
 * Validates and re-encodes an uploaded image to WebP (strips metadata and any
 * embedded payloads), then stores it locally or on S3/R2.
 */
export async function saveImage(file: File, folder = "misc", maxWidth = 1600) {
  if (file.size > MAX_BYTES) throw new HttpError(413, "Image is larger than 8 MB");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!sniffImage(buf)) throw new HttpError(415, "Only JPG, PNG, WebP, GIF or AVIF images are allowed");
  let out: Buffer;
  try {
    out = await sharp(buf, { limitInputPixels: 50_000_000 }).rotate().resize({ width: maxWidth, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw new HttpError(415, "This image could not be read");
  }
  const safeFolder = folder.replace(/[^a-z0-9-]/gi, "") || "misc";
  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.webp`;
  const key = `${safeFolder}/${name}`;

  if (env.storageDriver === "s3") {
    const client = new AwsClient({ accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!, region: process.env.S3_REGION || "auto", service: "s3" });
    const res = await client.fetch(`${process.env.S3_ENDPOINT}/${process.env.S3_BUCKET}/${key}`, {
      method: "PUT",
      body: new Uint8Array(out),
      headers: { "content-type": "image/webp", "cache-control": "public, max-age=31536000, immutable" },
    });
    if (!res.ok) throw new HttpError(502, "Upload to storage failed");
    return `${process.env.S3_PUBLIC_URL}/${key}`;
  }
  const dir = path.resolve(env.uploadDir, safeFolder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), out);
  return `/media/${key}`;
}
