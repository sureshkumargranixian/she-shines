import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import { CUSTOMER_COOKIE, verifyToken } from "./jwt";

export const getCustomer = cache(async () => {
  const store = await cookies();
  const payload = await verifyToken(store.get(CUSTOMER_COOKIE)?.value);
  if (!payload || payload.typ !== "customer") return null;
  const customer = await db.customer.findUnique({ where: { id: payload.sub } });
  if (!customer || customer.status !== "ACTIVE") return null;
  return customer;
});

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireCustomer() {
  const c = await getCustomer();
  if (!c) throw new HttpError(401, "Please log in to continue");
  return c;
}
