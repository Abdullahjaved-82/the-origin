import { CartProvider } from "@/context/CartContext";
import { getProducts } from "@/lib/products";

export async function Storefront({ children }: { children: React.ReactNode }) {
  const products = await getProducts();
  return (
    <CartProvider products={products}>
      <div className="min-h-screen flex flex-col bg-canvas text-text-primary selection:bg-brand-accent/20 selection:text-brand-primary">
        {children}
      </div>
    </CartProvider>
  );
}
