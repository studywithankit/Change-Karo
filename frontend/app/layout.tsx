import type { Metadata } from "next";
import { ThemeSync } from "@/components/ThemeToggle";
import type { ReactNode } from "react";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { FileStoreProvider } from "@/components/FileStore";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://change-karo-u4y4.vercel.app"),
  title: {
    default: "ChangeKaro — Every PDF Tool You Need. Completely Free.",
    template: "%s | ChangeKaro",
  },
  description:
    "Convert, edit, organize, compress and manage PDF documents for free. No account, no subscriptions, no unnecessary complications.",
  openGraph: {
    title: "ChangeKaro — Every PDF Tool You Need. Completely Free.",
    description:
      "Merge, split, compress, convert, edit, watermark, and secure PDF documents online for free.",
    type: "website",
    locale: "en_IN",
    siteName: "ChangeKaro",
  },
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){var t;try{t=localStorage.getItem('changekaro-theme')}catch(e){}document.documentElement.classList.toggle('dark',t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))})();` }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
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
