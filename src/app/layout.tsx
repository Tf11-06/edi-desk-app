import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

// One family for everything, as an annual report would set it; figures use its tabular numerals.
const schibsted = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"], weight: "variable" });

export const metadata: Metadata = {
  title: { default: "EDI Desk", template: "%s · EDI Desk" },
  description: "Turn EDI PDFs from your retail partners into spreadsheet rows that add up.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={schibsted.variable}>
      <body>{children}</body>
    </html>
  );
}
