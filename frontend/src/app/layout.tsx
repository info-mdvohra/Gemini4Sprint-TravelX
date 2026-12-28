import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Travel-AgentX · Info Services Autonomous Travel & Treasury",
  description:
    "8-stage autonomous corporate travel, visa compliance, transit-safe booking, Forex treasury, and midnight disruption recovery platform.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="antialiased selection:bg-indigo-500/40 font-sans">
        {children}
      </body>
    </html>
  );
}
