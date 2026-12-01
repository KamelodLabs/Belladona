import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} className="main not-found">
      <div className="card not-found__card" data-kdl-component="card">
        <p className="eyebrow">404</p>
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist or has moved.</p>
        <Link
          href="/"
          className="button button--primary"
          data-kdl-component="button"
        >
          Back to overview
        </Link>
      </div>
    </main>
  );
}
