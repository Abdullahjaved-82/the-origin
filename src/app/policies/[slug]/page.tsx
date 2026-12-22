import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPolicy } from "@/lib/publicWebsite";
import { pageMetadata } from "@/lib/seo";
import { Header, Footer } from "@/components/WebsiteChrome";
import { Bag } from "@/components/Header";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const policy = await getPolicy((await params).slug);
  if (!policy) notFound();
  return pageMetadata({
    path: "/policies/" + policy.slug,
    title: policy.title,
    description: policy.body,
  });
}
async function Policy({ params }: Props) {
  const policy = await getPolicy((await params).slug);
  if (!policy) notFound();
  return (
    <>
      <Header bag={<Bag />} />
      <main className="mx-auto w-full max-w-3xl px-6 py-16 md:py-24 wrap-anywhere">
        <p className="uppercase text-xs tracking-widest text-brand-accent">The Origin</p>
        <h1 className="font-serif text-5xl my-5">{policy.title}</h1>
        <p className="text-sm text-text-secondary">
          Last updated{" "}
          <time dateTime={policy.updatedAt}>
            {new Date(policy.updatedAt).toLocaleDateString("en-GB", {
              dateStyle: "long",
              timeZone: "Asia/Karachi",
            })}
          </time>
        </p>
        <article className="whitespace-pre-wrap leading-8 mt-10">{policy.body}</article>
      </main>
      <Footer />
    </>
  );
}
export default function Page(props: Props) {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-10">
          Loading policy…
        </p>
      }
    >
      <Policy {...props} />
    </Suspense>
  );
}
