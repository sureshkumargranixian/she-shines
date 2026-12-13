/**
 * Outbound messaging: SMS (MSG91 / Twilio), email (Resend).
 * Every attempt is logged in MessageLog. When a provider is not configured,
 * the message is logged as "skipped" — nothing is pretended to be sent.
 */
import { db } from "@/lib/db";
import { env } from "@/lib/env";

async function log(channel: string, to: string, template: string, status: string, error?: string) {
  try {
    await db.messageLog.create({ data: { channel, to, template, status, error: error?.slice(0, 500) } });
  } catch {}
}

export async function sendSms(phone: string, text: string, template: string, vars: Record<string, string> = {}) {
  const provider = env.smsProvider;
  try {
    if (provider === "msg91") {
      const res = await fetch("https://control.msg91.com/api/v5/flow", {
        method: "POST",
        headers: { authkey: process.env.MSG91_AUTH_KEY || "", "content-type": "application/json" },
        body: JSON.stringify({
          template_id: template === "otp" ? process.env.MSG91_TEMPLATE_ID : process.env[`MSG91_TEMPLATE_${template.toUpperCase()}`],
          short_url: "0",
          recipients: [{ mobiles: `91${phone}`, ...vars }],
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`MSG91 ${res.status}: ${await res.text()}`);
    } else if (provider === "twilio") {
      const sid = process.env.TWILIO_ACCOUNT_SID || "";
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          authorization: "Basic " + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64"),
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: `+91${phone}`, From: process.env.TWILIO_FROM || "", Body: text }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Twilio ${res.status}: ${await res.text()}`);
    } else {
      await log("sms", phone, template, "skipped", "No SMS provider configured");
      return false;
    }
    await log("sms", phone, template, "sent");
    return true;
  } catch (e) {
    await log("sms", phone, template, "failed", String(e));
    return false;
  }
}

export async function sendEmail(to: string, subject: string, html: string, template: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) {
    await log("email", to || "-", template, "skipped", "Email provider not configured");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, html }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}`);
    await log("email", to, template, "sent");
    return true;
  } catch (e) {
    await log("email", to, template, "failed", String(e));
    return false;
  }
}

export async function notifyAdmin(type: string, title: string, body?: string, link?: string) {
  try {
    await db.notification.create({ data: { type, title, body, link } });
  } catch {}
}
