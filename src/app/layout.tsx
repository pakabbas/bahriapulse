import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import AppFrame from "./app-frame";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const ui = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-ui",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BahriaPulse CRM — Bahria Town Social Operations",
  description: "Social listening and resident case management for Bahria Town",
};

export const viewport: Viewport = {
  themeColor: "#0c1614",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${ui.variable} h-full antialiased`}>
      <body className="min-h-full text-ink">
        <AppFrame>{children}</AppFrame>
      </body>
    </html>
  );
}
