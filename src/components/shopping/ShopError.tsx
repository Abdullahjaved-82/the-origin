"use client";
import Link from "next/link";
import { Header, Bag } from "../Header";
import { CategoryFooter } from "../CategoryFooter";
import "./card.css";
import "./shop.css";

export default function ShopError() {
  return (
    <>
      <Header bag={<Bag />} />
      <main className="shopping shop-message">
        <h1 role="alert">We couldn’t load this page.</h1>
        <p>The shop is temporarily unavailable. Please try again.</p>
        <button className="shop-action" onClick={() => window.location.reload()}>
          Try again
        </button>
        <Link href="/">Return home</Link>
      </main>
      <CategoryFooter />
    </>
  );
}
