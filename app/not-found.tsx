import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas p-6 text-center text-ink">
      <div className="space-y-3">
        <p className="text-5xl font-extrabold text-primary">404</p>
        <p className="text-lg font-bold">الصفحة غير موجودة · Page not found</p>
        <div className="flex justify-center gap-3">
          <Link className="rounded-xl bg-primary px-4 py-2 font-semibold text-white" href="/ar/">
            الرئيسية
          </Link>
          <Link className="rounded-xl border border-line px-4 py-2 font-semibold" href="/en/">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
