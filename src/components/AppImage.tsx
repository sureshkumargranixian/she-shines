import Image, { type ImageProps } from "next/image";
import { withBase } from "@/lib/base-path";

/** next/image that adds the site's base path to our own image URLs (Next.js doesn't do this for image src). */
export default function AppImage({ src, alt, ...rest }: ImageProps) {
  return <Image src={typeof src === "string" ? withBase(src) : src} alt={alt} {...rest} />;
}
export type { ImageProps };
