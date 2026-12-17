"use client";

export default function StoreError() {
  return (
    <main className="py-20 px-4 text-center space-y-5">
      <h1 role="alert" className="font-serif text-3xl">We couldn’t load the collection.</h1>
      <button className="bg-brand-primary text-canvas px-6 py-3" onClick={() => window.location.reload()}>
        Try again
      </button>
    </main>
  );
}
