import type { Metadata } from "next";
import { ThemeSync } from "@/components/ThemeToggle";
import type { ReactNode } from "react";
import "./globals.css";
import "./student.css";
import {origin} from "@/lib/site";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { FileStoreProvider } from "@/components/FileStore";

export const metadata: Metadata = {
  metadataBase:new URL(origin),
  title:{default:"ChangeKaro",template:"%s | ChangeKaro"},
  verification:{google:process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,other:process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?{"msvalidate.01":process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION}:{}},
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <link rel="preload" href="/editor-fonts/inter/normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/>
        <script dangerouslySetInnerHTML={{ __html: `(function(){var t;try{t=localStorage.getItem('changekaro-theme')}catch(e){}document.documentElement.classList.toggle('dark',t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))})();` }} />
      </head>
      <body className="font-sans">
        <ThemeSync />
        <FileStoreProvider>
          <Navbar />
          <main className="min-h-screen">{children}</main>
          <Footer />
        </FileStoreProvider>
      </body>
    </html>
  );
}
