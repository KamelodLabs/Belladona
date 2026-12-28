import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ComponentPropsWithRef } from "react";

/** Unstyled button for screens that still use the previous classes. */
export function Btn({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label?: string }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      {children}
    </button>
  );
}

type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "destroy" | "link";
  size?: "compact" | "large";
  icon?: LucideIcon;
  loading?: boolean;
};

export function Button({
  variant = "secondary",
  size,
  icon: Icon,
  loading = false,
  className = "",
  children,
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={`ui-btn ui-btn-${variant} ${size ? "ui-" + size : ""} ${className}`}
      aria-busy={loading || undefined}
      // A busy button stays focusable and ignores further clicks.
      onClick={loading ? (e) => e.preventDefault() : onClick}
    >
      {loading && Icon ? (
        <LoaderCircle className="ui-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon aria-hidden="true" />
      )}
      {loading && !Icon ? (
        <>
          <span className="ui-hidden-label">{children}</span>
          <LoaderCircle className="ui-spin ui-spin-over" aria-hidden="true" />
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function IconButton({
  label,
  icon: Icon,
  loading = false,
  size,
  className = "",
  onClick,
  ...props
}: Omit<ComponentPropsWithRef<"button">, "children"> & {
  label: string;
  icon: LucideIcon;
  loading?: boolean;
  size?: "compact";
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={`ui-icon-btn ${size ? "ui-" + size : ""} ${className}`}
      aria-busy={loading || undefined}
      onClick={loading ? (e) => e.preventDefault() : onClick}
    >
      {loading ? (
        <LoaderCircle className="ui-spin" aria-hidden="true" />
      ) : (
        <Icon aria-hidden="true" />
      )}
    </button>
  );
}

export function KeyHint({ children }: { children: string }) {
  return <kbd className="ui-key">{children}</kbd>;
}
