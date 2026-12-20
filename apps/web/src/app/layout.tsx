import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Galeeuz · Estudio jurídico", template: "%s · Galeeuz" },
  description: "Asistente, expedientes y edición jurídica.",
  applicationName: "Galeeuz",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#F1F3F4",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-MX" data-theme="light" data-density="standard">
      <body>
        <a className="skip-link" href="#main-content">
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  );
}
