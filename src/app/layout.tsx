import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { TimerProvider } from "@/context/TimerContext";
import { WallHubProvider } from "@/context/WallHubContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "CasaHub",
  description: "Centro de control doméstico para cocina e iPad",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef3f9" },
    { media: "(prefers-color-scheme: dark)", color: "#060b19" },
  ],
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
            <WallHubProvider>
              <AppShell>{children}</AppShell>
            </WallHubProvider>
          </TimerProvider>
        </AppProvider>
      </body>
    </html>
  );
}
