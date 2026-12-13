import type { Metadata } from "next";
import { DM_Sans, Gaegu, Geist, Geist_Mono, IBM_Plex_Sans, Outfit } from "next/font/google";
import "./globals.css";
import { PRODUCT_NAME } from "@/lib/brand";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });
const dmSans = DM_Sans({ variable: "--font-dmsans", subsets: ["latin"] });
// Hand-drawn look for the run view and the client form only.
const gaegu = Gaegu({ variable: "--font-gaegu", subsets: ["latin"], weight: ["400"] });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], weight: ["300", "400"] });

export const metadata: Metadata = {
  title: { default: `${PRODUCT_NAME} sandbox`, template: "%s" },
  robots: { index: false, follow: false },
  icons: { icon: "/brand/mark.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${plex.variable} ${dmSans.variable} ${gaegu.variable} ${outfit.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
