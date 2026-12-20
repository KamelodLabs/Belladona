import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} className="main not-found">
      <div className="card not-found__card" data-kdl-component="card">
        <p className="eyebrow">404</p>
        <h1>Página no encontrada</h1>
        <p>No encontramos esta página.</p>
        <Link
          href="/"
          className="button button--primary"
          data-kdl-component="button"
        >
          Volver a Galeeuz
        </Link>
      </div>
    </main>
  );
}
