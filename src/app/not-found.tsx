import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="text-sm font-medium text-ink-500">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">That page doesn&apos;t exist</h1>
      <p className="mt-2 text-sm text-ink-500">The link may be old, or the record may have been deleted.</p>
      <Link
        href="/"
        className="mt-6 inline-flex rounded-md bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink-700"
      >
        Back to the dashboard
      </Link>
    </div>
  );
}
