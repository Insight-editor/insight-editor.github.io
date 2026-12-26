import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell flex min-h-svh flex-col items-start justify-center gap-6">
      <h1 className="section-title">This page doesn’t exist.</h1>
      <Link href="/" className="btn btn-solid">Back to the portfolio</Link>
    </main>
  );
}