import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "EcoBite — Every Meal Saved. Every Carbon Footprint Reduced.",
  description:
    "AI-Powered Surplus Food Rescue hyperlocal marketplace in Bengaluru connecting food vendors with nearby consumers via pickup-only QR verification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#F8F9FA] text-gray-900 antialiased">
        <AppProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="bg-[#1B4332] text-emerald-100 py-8 mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-bold text-white text-base">
                  EcoBite — Bengaluru Surplus Food Rescue
                </p>
                <p className="text-emerald-200/80 text-xs mt-0.5">
                  Every Meal Saved. Every Carbon Footprint Reduced.
                </p>
              </div>
              <div className="text-xs text-emerald-200/80 text-center sm:text-right">
                <p>Carbon Impact Accounting: IPCC / WRAP Category Emission Factors</p>
                <p className="mt-0.5">Pickup-Only Zero-Packaging QR Verification</p>
              </div>
            </div>
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
