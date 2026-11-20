import type { Metadata, Viewport } from "next";
import { Geist, Instrument_Serif } from "next/font/google";
import "./globals.css";

// Geist carries the interface; Instrument Serif is the voice of the atlas:
// the wordmark, people's names, and headings.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
});

export const metadata: Metadata = {
  title: "Circle — CMU's shared social map",
  description:
    "A shared, interactive map of CMU profiles, communities, and mutually confirmed connections.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Let the app draw under device chrome; surfaces pad with env(safe-area-*).
  viewportFit: "cover",
  themeColor: "#f5f2ea",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${instrument.variable}`}>
      <body>{children}</body>
    </html>
  );
}
