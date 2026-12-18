import { Logo } from "@/components/Logo";
import { Tracking } from "./Tracking";

export const metadata = {
  title: "Your order | The Origin",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default function TrackPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-10 text-brand-primary sm:px-10">
      <Logo orientation="horizontal" size="lg" />
      <Tracking />
    </main>
  );
}
