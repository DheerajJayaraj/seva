import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Seva | Modular Entrepreneurial Ecosystem",
  description:
    "Build business frameworks, connect people and discover entrepreneurial opportunities.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
