import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StrideX Smart FES | Clinician & Onboarding Portal",
  description:
    "Remote Gait Diagnostics, Over-the-Air Biphasic FES Prescription Control & Rehabilitation Planning",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#eef2f6] text-slate-800 antialiased">
        {children}
      </body>
    </html>
  );
}
