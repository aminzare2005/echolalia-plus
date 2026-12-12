import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { PoetshitProvider } from "@/components/PoetshitProvider";
import { Header } from "@/components/Header";

const SITE_TITLE = "اکولالیا - آرشیو اشعار جهان";
const SITE_DESCRIPTION =
  "دسترسی ساده و مدرن به گزیده‌ای از اشعار ترجمه‌شده شاعران جهان برگرفته از آرشیو اکولالیا";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000"
  ),
  title: {
    default: SITE_TITLE,
    template: "%s - اکولالیا پلاس",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: "اکولالیا پلاس",
    locale: "fa_IR",
    type: "website",
    images: ["/images/echolalia-logo.png"],
  },
  twitter: {
    card: "summary",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/images/echolalia-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem("echolalia-plus:v1")||localStorage.getItem("poetshit:v1");if(s&&JSON.parse(s).theme==="dark"){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <PoetshitProvider>
          <Header />
          {children}
        </PoetshitProvider>
        <Analytics />
      </body>
    </html>
  );
}
