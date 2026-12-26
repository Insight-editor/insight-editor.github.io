"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="shell flex min-h-svh flex-col items-start justify-center gap-6">
      <h1 className="section-title">Something didn’t load.</h1>
      <p className="lede">The connection may have dropped. Your work is safe.</p>
      <button type="button" onClick={reset} className="btn btn-solid">Try again</button>
    </main>
  );
}