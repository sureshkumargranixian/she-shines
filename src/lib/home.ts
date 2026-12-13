import { db } from "@/lib/db";
import type { HomeLayout } from "./home-sections";
export * from "./home-sections";

export async function getHomeLayout(which: "published" | "draft" = "published"): Promise<HomeLayout> {
  const doc = await db.contentDocument.findUnique({ where: { key: "home" } });
  const value = (which === "draft" ? doc?.draft : doc?.published) as HomeLayout | undefined;
  return value && Array.isArray(value.sections) ? value : { sections: [] };
}
