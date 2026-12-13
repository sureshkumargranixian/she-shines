import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-x grid min-h-[55vh] place-items-center py-16 text-center">
      <div>
        <p className="font-display text-7xl text-champagne">404</p>
        <h1 className="mt-3 font-display text-3xl">We couldn&apos;t find that page</h1>
        <p className="mt-2 text-ink-soft">It may have moved, or the product is no longer available.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/" className="btn-primary">Go home</Link>
          <Link href="/products" className="btn-outline">Browse products</Link>
        </div>
      </div>
    </div>
  );
}
