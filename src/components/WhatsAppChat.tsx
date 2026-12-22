"use client";

import { useSyncExternalStore } from "react";
import { normalizeContactPhone } from "@/lib/contactPhone";
import "./whatsapp-chat.css";

const greeting = "Assalamualaikum! I would like to know more about The Origin products.";
const subscribe = () => () => {};
const browserOrigin = () => window.location.origin;
const serverOrigin = () => "";

export function WhatsAppChat({
  phone,
  product,
}: {
  phone: string;
  product?: { name: string; slug: string };
}) {
  const origin = useSyncExternalStore(subscribe, browserOrigin, serverOrigin);
  const number = normalizeContactPhone(phone);
  if (!number || (product && !origin)) return null;

  const message = product
    ? `Assalamualaikum! I would like to know more about ${product.name} from The Origin. ${new URL("/products/" + encodeURIComponent(product.slug), origin).href}`
    : greeting;

  return (
    <a
      className="whatsapp-chat"
      href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with The Origin on WhatsApp"
    >
      <svg aria-hidden="true" width="29" height="29" viewBox="0 0 16 16" fill="currentColor">
        <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.93 7.93 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93a7.898 7.898 0 0 0-2.327-5.607zM7.994 14.521a6.573 6.573 0 0 1-3.355-.919l-.24-.144-2.494.655.667-2.433-.157-.251a6.586 6.586 0 0 1-1.01-3.503 6.599 6.599 0 0 1 6.593-6.584 6.56 6.56 0 0 1 4.66 1.93 6.561 6.561 0 0 1 1.929 4.661c-.004 3.636-2.961 6.588-6.593 6.588zm3.617-4.934c-.197-.099-1.17-.578-1.352-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.589-.524-.984-1.174-1.102-1.371-.114-.197-.011-.304.088-.403.087-.087.197-.231.296-.345.1-.114.133-.198.198-.33.064-.134.034-.248-.015-.346-.05-.1-.445-1.076-.612-1.471-.16-.388-.323-.334-.445-.34-.114-.008-.247-.008-.38-.008a.729.729 0 0 0-.528.247c-.182.198-.692.677-.692 1.654s.711 1.916.81 2.049c.099.133 1.397 2.135 3.388 2.998.472.205.84.327 1.129.418.475.152.908.13 1.25.08.381-.057 1.171-.479 1.338-.942.164-.464.164-.86.114-.943-.05-.084-.182-.133-.38-.232z" />
      </svg>
      <span className="whatsapp-chat-tooltip" aria-hidden="true">Chat with us</span>
    </a>
  );
}
