import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { IconButton } from "./button";
import { AvatarGroup, initials } from "./marks";

export type Destination = { href: string; label: string; icon: LucideIcon };

export function Breadcrumb({
  items,
  heading,
}: {
  items: [string, string?][];
  /** The page has no other title: the last item is it. */
  heading?: boolean;
}) {
  const Current = heading ? "h1" : "b";
  return (
    <nav aria-label="Ruta" className="ui-crumbs">
      <ol>
        {items.map(([text, href], i) => (
          <li key={text}>
            {i > 0 && <ChevronRight aria-hidden="true" />}
            {i === items.length - 1 ? (
              <Current aria-current="page">{text}</Current>
            ) : (
              <a href={href}>{text}</a>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Stages come from the matter type. Without `onSelect` they are plain text. */
export function Stepper({
  stages,
  current,
  onSelect,
}: {
  stages: string[];
  current: string;
  onSelect?: (stage: string) => void;
}) {
  const at = stages.indexOf(current);
  return (
    <ol aria-label="Etapa" className="ui-stepper">
      <li className="ui-stepper-label" aria-hidden="true">
        Etapa
      </li>
      {stages.map((stage, i) => {
        const state = i < at ? "done" : i === at ? "current" : "future";
        const inside = (
          <>
            {state === "done" && <Check aria-hidden="true" />}
            {state === "current" && <span className="ui-stage-dot" />}
            {stage}
          </>
        );
        return (
          <li key={stage} aria-current={i === at ? "step" : undefined}>
            {i > 0 && <ChevronRight aria-hidden="true" />}
            {onSelect && i !== at ? (
              <button
                type="button"
                className="ui-stage"
                data-stage={state}
                onClick={() => onSelect(stage)}
              >
                {inside}
              </button>
            ) : (
              <span className="ui-stage" data-stage={state}>
                {inside}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function MatterHeader({
  title,
  tags,
  team,
  actions,
  meta,
  stepper,
  tabs,
}: {
  title: string;
  tags?: ReactNode;
  team: string[];
  actions?: ReactNode;
  meta: string[];
  stepper: ReactNode;
  tabs: ReactNode;
}) {
  return (
    <header className="ui-matter">
      <div className="ui-matter-title">
        <h1>{title}</h1>
        {tags}
        <span className="ui-matter-team">
          <AvatarGroup names={team} />
        </span>
        {actions}
      </div>
      <p className="ui-matter-meta">
        {meta.map((part, i) => (
          <Fragment key={part}>
            {i > 0 && <span aria-hidden="true">·</span>}
            <span>{part}</span>
          </Fragment>
        ))}
      </p>
      {stepper}
      {tabs}
    </header>
  );
}

export function NavItem({
  href,
  icon: Icon,
  current,
  count,
  state,
  children,
}: {
  href: string;
  icon: LucideIcon;
  current?: boolean;
  count?: number;
  state?: "hover" | "focus";
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className="ui-nav-item"
      aria-current={current ? "page" : undefined}
      data-state={state}
    >
      <Icon aria-hidden="true" />
      <span>{children}</span>
      {!!count && <b>{count}</b>}
    </a>
  );
}

export function CollapsedRail({
  firm,
  user,
  items,
  current,
  account,
}: {
  firm: string;
  user: string;
  items: Destination[];
  current: string;
  /** Replaces the plain initials of the person with a control. */
  account?: ReactNode;
}) {
  return (
    <div className="ui-rail">
      <span className="ui-rail-mark" role="img" aria-label={firm}>
        {initials(firm)}
      </span>
      <nav aria-label="Principal">
        {items.map(({ href, label, icon: Icon }) => (
          <a
            key={href}
            href={href}
            title={label}
            aria-label={label}
            aria-current={href === current ? "page" : undefined}
          >
            <Icon aria-hidden="true" />
          </a>
        ))}
      </nav>
      {account ?? (
        <span className="ui-rail-user" role="img" aria-label={user}>
          {initials(user)}
        </span>
      )}
    </div>
  );
}

export function TabBar({
  items,
  current,
}: {
  items: Destination[];
  current?: string;
}) {
  return (
    <nav aria-label="Principal" className="ui-tabbar">
      {items.map(({ href, label, icon: Icon }) => (
        <a
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
        >
          <Icon aria-hidden="true" />
          {label}
        </a>
      ))}
    </nav>
  );
}

export function MobileHeader({
  title,
  back,
  left,
  pending = 0,
  onInbox,
}: {
  /** A string becomes the heading; anything else brings its own. */
  title: ReactNode;
  back?: () => void;
  /** The button at the left of a section, where there is no way back. */
  left?: ReactNode;
  pending?: number;
  /** Left out for someone who has no inbox. */
  onInbox?: () => void;
}) {
  return (
    <header className="ui-mobile-header">
      {back ? (
        <IconButton label="Volver" icon={ChevronLeft} onClick={back} />
      ) : (
        (left ?? <span />)
      )}
      {typeof title === "string" ? <h1>{title}</h1> : title}
      {onInbox ? (
        <button
          type="button"
          aria-label={"Bandeja, " + pending + " pendientes"}
          onClick={onInbox}
        >
          <Bell aria-hidden="true" />
          {!!pending && <b>{pending}</b>}
        </button>
      ) : (
        <span />
      )}
    </header>
  );
}
