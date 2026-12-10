import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Instrument_Serif } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const instrument = Instrument_Serif({ variable: "--font-instrument", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: "Tab — split bills with friends", template: "%s · Tab" },
  description: "Snap the bill, pick who shared it, and Tab keeps a running total of who owes whom.",
  appleWebApp: { capable: true, title: "Tab", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f4f0e8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${geist.variable} ${instrument.variable} antialiased`}>
      <body className="min-h-dvh">
        <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
      </body>
    </html>
  );
}

function PageSkeleton() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-10" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-4 w-24" />
      <div className="skeleton mt-6 h-12 w-56" />
      <div className="skeleton mt-10 h-16 w-full" />
      <div className="skeleton mt-3 h-16 w-full" />
      <div className="skeleton mt-3 h-16 w-full" />
    </div>
  );
}
