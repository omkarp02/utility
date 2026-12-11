import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import "./globals.css";
import { THEME_COLORS, themeBootScript } from "@/lib/theme";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: { default: "Tab — split bills with friends", template: "%s · Tab" },
  description: "Snap the bill, pick who shared it, and Tab keeps a running total of who owes whom.",
  appleWebApp: { capable: true, title: "Tab", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script sets data-theme before React hydrates, hence suppressHydrationWarning.
    <html lang="en-IN" className={`${geist.variable} ${bricolage.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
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
