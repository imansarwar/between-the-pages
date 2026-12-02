
import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Between the Pages",
  description:
    "A quiet little corner for stories, imagination and the worlds we discover between the pages.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <Suspense fallback={null}>
          <Header />
        </Suspense>

        {children}

        <Footer />
      </body>
    </html>
  );
}
