import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { env, isDevOtpMode } from "@/lib/env";
import { sendSms } from "@/lib/messaging";
import { HttpError } from "./customer";

const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_PHONE_15M = 4;
const MAX_SENDS_PER_IP_HOUR = 20;
const RESEND_COOLDOWN_MS = 30 * 1000;

function hashCode(phone: string, code: string) {
  return createHmac("sha256", env.authSecret || "dev").update(`${phone}:${code}`).digest("hex");
}

export function devOtpFor(phone: string) {
  return phone.slice(-5);
}

export async function requestOtp(phone: string, ip: string) {
  const now = Date.now();
  const recent = await db.otpRequest.findMany({
    where: { phone, createdAt: { gte: new Date(now - 15 * 60 * 1000) } },
    orderBy: { createdAt: "desc" },
  });
  if (recent[0] && now - recent[0].createdAt.getTime() < RESEND_COOLDOWN_MS) {
    throw new HttpError(429, "Please wait a few seconds before requesting another code");
  }
  if (recent.length >= MAX_SENDS_PER_PHONE_15M) throw new HttpError(429, "Too many codes requested. Try again in 15 minutes.");
  const ipCount = await db.otpRequest.count({ where: { ip, createdAt: { gte: new Date(now - 60 * 60 * 1000) } } });
  if (ipCount >= MAX_SENDS_PER_IP_HOUR) throw new HttpError(429, "Too many attempts from this network. Try again later.");

  const dev = isDevOtpMode();
  const code = dev ? devOtpFor(phone) : String(randomInt(100000, 1000000));
  await db.otpRequest.create({ data: { phone, ip, codeHash: hashCode(phone, code), expiresAt: new Date(now + OTP_TTL_MS) } });

  if (!dev) {
    const sent = await sendSms(phone, `${code} is your SHE SHINES login code. It expires in 5 minutes. Do not share it with anyone.`, "otp", { otp: code });
    if (!sent) throw new HttpError(503, "We couldn't send the SMS right now. Please try again shortly.");
  }
  return { dev, length: code.length };
}

export async function verifyOtp(phone: string, code: string) {
  const otp = await db.otpRequest.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) throw new HttpError(400, "Your code has expired. Please request a new one.");
  if (otp.attempts >= MAX_ATTEMPTS) throw new HttpError(429, "Too many incorrect attempts. Please request a new code.");
  const expected = Buffer.from(otp.codeHash, "hex");
  const actual = Buffer.from(hashCode(phone, code.trim()), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await db.otpRequest.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    const left = MAX_ATTEMPTS - otp.attempts - 1;
    throw new HttpError(400, left > 0 ? `That code is incorrect. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many incorrect attempts. Please request a new code.");
  }
  await db.otpRequest.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
  return true;
}
