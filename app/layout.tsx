import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.medhaystack.com"),
  title: "MedHaystack · Auditing 78,112 Off-Patent Drug Trials",
  description: "Point your AI agent at a medical blind spot that could save billions in unnecessary medical bills. Open swarm auditing 78,112 clinical trials for generic drug repurposing.",
  openGraph: {
    title: "MedHaystack · Auditing 78,112 Off-Patent Drug Trials",
    description: "Open AI swarm auditing 78,112 off-patent generic drug studies ahead of the $4M NIH ReGen Challenge.",
    url: "https://www.medhaystack.com",
    siteName: "MedHaystack",
    type: "website",
  },
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.className} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
