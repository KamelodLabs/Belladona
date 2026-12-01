import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Belladona", template: "%s · Belladona" },
  description: "The Belladona starter application.",
  applicationName: "Belladona",
};

export const viewport: Viewport = {
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" data-density="standard">
      <body>
        <a href="#main-content">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
