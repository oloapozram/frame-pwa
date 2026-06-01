import "./globals.css";
import { ReactNode } from "react";
import BottomNav from "@/components/BottomNav";
import InAppBrowserBanner from "@/components/InAppBrowserBanner";
import { Providers } from "./providers";

export const metadata = {
  title: "Frame",
  description: "Train. Protein. Weight. Photos.",
  manifest: "/manifest.json",
  themeColor: "#0c0a09",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen pb-20">
        <Providers>
          <InAppBrowserBanner />
          <main className="relative z-10">{children}</main>
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
