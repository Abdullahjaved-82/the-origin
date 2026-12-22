import type { Metadata } from "next";
import { Suspense } from "react";
import { StoreAnalytics } from "@/components/StoreAnalytics";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { siteDescription, siteTitle, siteUrl } from "@/lib/seo";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteTitle,
  description: siteDescription,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-PK" data-scroll-behavior="smooth" suppressHydrationWarning className={`${cormorant.variable} ${inter.variable}`}>
      <body className="antialiased bg-canvas text-brand-primary min-h-screen">
        {process.env.NEXT_PUBLIC_GA_ID && <Suspense fallback={null}><StoreAnalytics /></Suspense>}
        {children}
      </body>
    </html>
  );
}
