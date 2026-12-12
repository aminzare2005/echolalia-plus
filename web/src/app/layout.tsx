import type { Metadata } from "next";
import "./globals.css";
import { PoetshitProvider } from "@/components/PoetshitProvider";
import { Header } from "@/components/Header";

export const metadata: Metadata = {
  title: "اکولالیا پلاس — مطالعه شعر",
  description: "مطالعه اشعار اکولالیا",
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
      </body>
    </html>
  );
}
