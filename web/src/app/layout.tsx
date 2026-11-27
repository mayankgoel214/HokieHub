import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { AshlarDefs } from "@/components/ashlar-cover";
import { TabBar } from "@/components/tab-bar";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], axes: ["opsz"] });
const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "HokieHub",
  description: "Sublets, tickets, rides and stuff, only between verified Hokies.",
};

export const viewport: Viewport = {
  themeColor: "#f4f1ec",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${instrument.variable} antialiased`}>
      <body className="min-h-dvh">
        <AshlarDefs />
        <div className="mx-auto min-h-dvh max-w-[480px] pb-24">{children}</div>
        {/* The tab bar reads the URL to light its tab, so it streams in after the static shell. */}
        <Suspense fallback={null}>
          <TabBar />
        </Suspense>
      </body>
    </html>
  );
}
