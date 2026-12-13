import { AccountNav } from "@/components/store/AccountNav";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-x pt-6">
      <div className="grid items-start gap-6 lg:grid-cols-[240px_1fr] lg:gap-10">
        <AccountNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
