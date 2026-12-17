import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kakeibo | わたしの家計簿",
  description: "毎日の収入と支出を記録して、月ごとの収支と支出の内訳を確認できます。",
  icons: { icon: "/favicon.svg" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ja"><body>{children}</body></html>;
}
