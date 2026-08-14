import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

const geist = Geist({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ThreadVault",
  description: "Your smart digital wardrobe",
  applicationName: "ThreadVault",
  appleWebApp: {
    capable: true,
    title: "ThreadVault",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#4b5320",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${geist.className} bg-paper min-h-screen`}>
        <ServiceWorkerRegister />
        <Nav />
        <main className="max-w-5xl mx-auto px-4 pt-6 pb-28 md:pt-20 md:pb-8">
          {children}
        </main>
      </body>
    </html>
  );
}
