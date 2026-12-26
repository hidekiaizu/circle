import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: "Circle",
  description: "A shared map of who knows whom. Only invited members can see it.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Draw under the phone's own chrome; surfaces pad with env(safe-area-*).
  viewportFit: "cover",
  themeColor: "#e4edf2", // --color-map
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={figtree.variable}>
      <body>{children}</body>
    </html>
  );
}
