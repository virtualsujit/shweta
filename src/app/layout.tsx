import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Our Fast-Track to Forever",
  description: "A Valentine's journey from 2025 to forever",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
