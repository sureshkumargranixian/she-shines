import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/store/LoginForm";
import { isDevOtpMode } from "@/lib/env";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="container-x grid min-h-[70vh] place-items-center py-10">
      <div className="w-full max-w-md rounded-[28px] border border-line bg-white p-6 shadow-soft sm:p-9">
        <Suspense>
          <LoginForm devMode={isDevOtpMode()} />
        </Suspense>
      </div>
    </div>
  );
}
