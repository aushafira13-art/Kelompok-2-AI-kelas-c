import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Savemoney — atur uang saku, aman sampai akhir bulan",
    template: "%s · Savemoney",
  },
  description:
    "Aplikasi manajemen keuangan untuk mahasiswa Indonesia: catat pengeluaran 3 ketukan, prediksi uang saku, split bill, HPP usaha kecil, dan belajar investasi dengan aman.",
  applicationName: "Savemoney",
  keywords: [
    "keuangan mahasiswa",
    "uang saku",
    "catat pengeluaran",
    "split bill",
    "HPP",
    "investasi",
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f8f6" },
    { media: "(prefers-color-scheme: dark)", color: "#080f0d" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem("savemoney-theme")||"system";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
