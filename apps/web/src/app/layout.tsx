import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { themeScript } from "@/features/overview";
import "./globals.css";

// Downloaded at build time and served by the app: no request to Google.
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});
const sourceSerif = Source_Serif_4({
  axes: ["opsz"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Galeeuz · Estudio jurídico", template: "%s · Galeeuz" },
  description: "Asistente, expedientes y edición jurídica.",
  applicationName: "Galeeuz",
};

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es-MX"
      data-theme="light"
      data-density="standard"
      // The script below sets the saved theme before React hydrates.
      suppressHydrationWarning
      className={inter.variable + " " + sourceSerif.variable}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  );
}
