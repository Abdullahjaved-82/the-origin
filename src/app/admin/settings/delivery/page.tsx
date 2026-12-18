import { AdminHeading, AdminPageFrame } from "../../AdminShell";
import { request } from "../../api";
import type { DeliverySettings } from "@/lib/orders";
import { DeliveryForm } from "./DeliveryForm";

export const metadata = {
  title: "Delivery settings | The Origin",
  robots: { index: false, follow: false },
};

async function Settings() {
  const result = await request<{ data: DeliverySettings | null }>("/api/admin/settings/delivery");
  return (
    <div className="mx-auto max-w-3xl">
      <AdminHeading
        kicker="Settings"
        title="Delivery"
        description="Set nationwide delivery charges and choose whether to accept Cash on Delivery orders."
      />
      {result.ok ? (
        <DeliveryForm settings={result.data.data} />
      ) : (
        <p className="mt-6" role="alert">
          {result.message}
        </p>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <AdminPageFrame current="delivery">
      <Settings />
    </AdminPageFrame>
  );
}
