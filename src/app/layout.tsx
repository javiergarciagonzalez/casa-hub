import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { TimerProvider } from "@/context/TimerContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "CasaHub",
  description: "Centro de control doméstico para cocina e iPad",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "CasaHub",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        <AppProvider>
          <TimerProvider>
            <AppShell>{children}</AppShell>
          </TimerProvider>
        </AppProvider>
      </body>
    </html>
  );
}
