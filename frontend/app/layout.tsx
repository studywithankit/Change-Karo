import type { Metadata } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { FileStoreProvider } from "@/components/FileStore";

export const metadata: Metadata = {
  title: "ChangeKaro — Every PDF Tool You Need. Completely Free.",
  description:
    "Convert, edit, organize, compress and manage PDF documents for free. No account, no subscriptions, no unnecessary complications.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans">
        <Script id="changekaro-theme" strategy="beforeInteractive">
          {`(function(){try{var t=localStorage.getItem('changekaro-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}})();`}
        </Script>
        <FileStoreProvider>
          <Navbar />
          <main className="min-h-screen">{children}</main>
          <Footer />
        </FileStoreProvider>
      </body>
    </html>
  );
}
