import type { Metadata } from "next";
import { DM_Sans, Space_Grotesk, Space_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "../oneup/tokens.css";
import "../oneup/base.css";
import "../oneup/small.css";
import "../oneup/messages.css";
import "../oneup/pages.css";
import "../oneup/graphs.css";
import "./globals.css";

// The design system's three typefaces, served from this site rather than Google,
// so visitors' browsers contact no one else.
const body = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-dm-sans",
});
const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
});
const mono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono",
});

export const metadata: Metadata = {
  title: "Polly",
  description:
    "Polly combines the runs of several AI agents and finds what you need to improve your workflows",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${body.variable} ${display.variable} ${mono.variable}`}
    >
      <body className="ou-root ou-space">{children}</body>
    </html>
  );
}
