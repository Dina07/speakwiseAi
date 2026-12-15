import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpeakWise AI",
  description: "Speak Better. Communicate Smarter. Grow Confidently.",
};

export const viewport: Viewport = {
  themeColor: "#0f1420",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
