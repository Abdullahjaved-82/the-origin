import Link from "next/link";
import { AdminPageFrame, AdminHeading } from "../../AdminShell";
import { request } from "../../api";
import type { EditorData } from "@/lib/website";
import { WebsiteEditor } from "./WebsiteEditor";
import "./website.css";

export const metadata = {
  title: "Website settings | The Origin",
  robots: { index: false, follow: false },
};
async function Settings() {
  const response = await request<{ data: EditorData }>("/api/admin/website");
  return (
    <div className="mx-auto max-w-6xl">
      <AdminHeading
        kicker="Settings"
        title="Website settings"
        description="Edit one section at a time. Saved changes appear on the storefront."
      />
      {response.ok ? (
        <WebsiteEditor data={response.data.data} />
      ) : (
        <p className="mt-8" role="alert">
          {response.message}{" "}
          <Link href="/admin/settings/website" className="underline">
            Try again
          </Link>
        </p>
      )}
    </div>
  );
}
export default function Page() {
  return (
    <AdminPageFrame current="website">
      <Settings />
    </AdminPageFrame>
  );
}
