import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Overview · Belladona", template: "%s · Belladona" },
  description:
    "A static KDL-based SaaS workspace overview for the Belladona design-system mock.",
  applicationName: "Belladona",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#F1F3F4",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" data-density="standard">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
