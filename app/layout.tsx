import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RestoreFast Punch List",
  description: "Construction punch list tracker demo",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} flex min-h-screen flex-col bg-background antialiased`}
      >
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8 pb-12">
          {children}
        </div>
        <footer className="border-t border-border py-5 text-center text-xs text-muted-foreground sm:text-sm">
          Built for RestoreFast · Punch List Tracker
        </footer>
      </body>
    </html>
  );
}
