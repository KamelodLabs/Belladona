import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} className="main not-found">
      <div className="card not-found__card" data-kdl-component="card">
        <p className="eyebrow">404</p>
        <h1>Página no encontrada</h1>
        <p>La página que buscas no existe o cambió de dirección.</p>
        <Link
          href="/"
          className="button button--primary"
          data-kdl-component="button"
        >
          Volver a la mesa de trabajo
        </Link>
      </div>
    </main>
  );
}
