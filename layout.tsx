import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Privately — PDF tools that stay on your device", template: "%s · Privately" },
  description: "Merge, split, organize, convert, compress, watermark, protect, and unlock PDFs entirely in your browser. No uploads, accounts, or file tracking.",
};

export const viewport: Viewport = {
  themeColor: "#f4f5ef",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
