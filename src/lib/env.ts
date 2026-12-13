export const env = {
  appUrl: process.env.APP_URL || "http://localhost:3000",
  isProductionEnv: process.env.APP_ENV === "production",
  authSecret: process.env.AUTH_SECRET || "",
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  smsProvider: process.env.SMS_PROVIDER || "",
  uploadDir: process.env.UPLOAD_DIR || "./storage/uploads",
  storageDriver: process.env.STORAGE_DRIVER || "local",
};

/**
 * DEVELOPMENT OTP MODE
 * When enabled, the OTP for any number is the last five digits of that number.
 * It is only ever active when AUTH_DEV_OTP="true" AND APP_ENV is not "production".
 * Setting APP_ENV="production" hard-disables it regardless of other settings.
 */
export function isDevOtpMode() {
  return process.env.AUTH_DEV_OTP === "true" && process.env.APP_ENV !== "production";
}

export function razorpayConfigured() {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

export function getAuthSecret() {
  const s = env.authSecret;
  if (!s || s.length < 32) {
    if (env.isProductionEnv) throw new Error("AUTH_SECRET must be set (32+ chars) in production");
  }
  return new TextEncoder().encode(s || "insecure-dev-secret-please-set-AUTH_SECRET-now");
}
