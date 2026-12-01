import Link from "next/link";

const number = new Intl.NumberFormat("en-US");
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const compactCurrency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
const decimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

type IconProps = {
  className?: string;
};

const iconBase = {
  xmlns: "http://www.w3.org/2000/svg",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true",
  focusable: "false",
} as const;

function DashboardIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </svg>
  );
}

function UsersIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <path d="M16 3.128a4 4 0 0 1 0 7.744" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <circle cx="9" cy="7" r="4" />
    </svg>
  );
}

function FolderIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

function ChartColumnIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path d="M18 17V9" />
      <path d="M13 17V5" />
      <path d="M8 17v-3" />
    </svg>
  );
}

function ChartLineIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path d="m19 9-5 5-4-4-3 3" />
    </svg>
  );
}

function SettingsIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function SearchIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="m21 21-4.34-4.34" />
      <circle cx="11" cy="11" r="8" />
    </svg>
  );
}

function BellIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="M10.268 21a2 2 0 0 0 3.464 0" />
      <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
    </svg>
  );
}

function TrendingUpIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="M16 7h6v6" />
      <path d="m22 7-8.5 8.5-5-5L2 17" />
    </svg>
  );
}

function AlertTriangleIcon({ className }: IconProps) {
  return (
    <svg {...iconBase} className={className} width="20" height="20">
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

const workspaceNavigation = [
  {
    label: "Overview",
    Icon: DashboardIcon,
    href: "/",
    current: true,
  },
  { label: "Customers", Icon: UsersIcon, href: null, current: false },
  { label: "Projects", Icon: FolderIcon, href: null, current: false },
  { label: "Reports", Icon: ChartColumnIcon, href: null, current: false },
] as const;

const accountNavigation = [
  { label: "Settings", Icon: SettingsIcon, href: null, current: false },
] as const;

const metrics = [
  {
    id: "mrr",
    label: "Monthly recurring revenue",
    value: currency.format(48240),
    delta: `+${decimal.format(12.4)}%`,
    detail: "vs. previous month",
    tone: "up",
    Icon: TrendingUpIcon,
  },
  {
    id: "customers",
    label: "Active customers",
    value: number.format(1284),
    delta: `+${decimal.format(8.1)}%`,
    detail: `${number.format(212)} net new`,
    tone: "up",
    Icon: UsersIcon,
  },
  {
    id: "retention",
    label: "Net revenue retention",
    value: `${decimal.format(112.4)}%`,
    delta: `+${decimal.format(3.2)} pts`,
    detail: "trailing 12 months",
    tone: "up",
    Icon: ChartLineIcon,
  },
  {
    id: "invoices",
    label: "Open invoices",
    value: number.format(23),
    delta: `${number.format(4)} overdue`,
    detail: `${currency.format(8940)} outstanding`,
    tone: "warning",
    Icon: AlertTriangleIcon,
  },
] as const;

const revenueMonths = [
  { short: "Jan", name: "January", value: 42.4 },
  { short: "Feb", name: "February", value: 45.8 },
  { short: "Mar", name: "March", value: 44.9 },
  { short: "Apr", name: "April", value: 51.2 },
  { short: "May", name: "May", value: 55.6 },
  { short: "Jun", name: "June", value: 58.3 },
  { short: "Jul", name: "July", value: 63.1 },
  { short: "Aug", name: "August", value: 61.8 },
  { short: "Sep", name: "September", value: 70.2 },
  { short: "Oct", name: "October", value: 76.8 },
  { short: "Nov", name: "November", value: 84.5 },
  { short: "Dec", name: "December", value: 92.1 },
] as const;

const revenueTotal = revenueMonths.reduce(
  (total, month) => total + month.value,
  0,
);
const revenueTotalLabel = compactCurrency.format(revenueTotal * 1000);
const december = revenueMonths[revenueMonths.length - 1];
const decemberLabel = compactCurrency.format(december.value * 1000);
const revenueMax = Math.max(...revenueMonths.map((month) => month.value));
const revenueDescription = `Monthly revenue in US dollars from January to December: ${revenueMonths
  .map((month) => `${month.name} ${currency.format(month.value * 1000)}`)
  .join("; ")}.`;

const usageUsed = 6840;
const usageLimit = 10000;
const usagePercent = Math.round((usageUsed / usageLimit) * 100);

const customerActivity = [
  {
    name: "Northstar Labs",
    domain: "northstarlabs.com",
    initials: "NL",
    status: "Active",
    tone: "success",
    mrr: 4800,
    lastActivity: "2 hours ago",
  },
  {
    name: "Cedar & Co.",
    domain: "cedarandco.com",
    initials: "CC",
    status: "Trial",
    tone: "info",
    mrr: 1250,
    lastActivity: "Yesterday",
  },
  {
    name: "Atlas Foundry",
    domain: "atlasfoundry.com",
    initials: "AF",
    status: "Past due",
    tone: "danger",
    mrr: 6400,
    lastActivity: "3 days ago",
  },
  {
    name: "Mira Health",
    domain: "mirahealth.com",
    initials: "MH",
    status: "Active",
    tone: "success",
    mrr: 8900,
    lastActivity: "4 hours ago",
  },
  {
    name: "Pineline Studio",
    domain: "pinelinestudio.com",
    initials: "PS",
    status: "Invited",
    tone: "neutral",
    mrr: 0,
    lastActivity: "Invite sent 2 days ago",
  },
] as const;

function NavigationList({
  items,
  labelId,
}: {
  items: typeof workspaceNavigation | typeof accountNavigation;
  labelId: string;
}) {
  return (
    <ul className="nav-list" aria-labelledby={labelId}>
      {items.map(({ label, Icon, href, current }) => (
        <li key={label}>
          {href ? (
            <Link
              href={href}
              className="nav-item nav-item--link"
              aria-current={current ? "page" : undefined}
            >
              <Icon className="icon" />
              <span className="nav-item__label">{label}</span>
            </Link>
          ) : (
            <span className="nav-item nav-item--placeholder">
              <Icon className="icon" />
              <span className="nav-item__label">{label}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Overview() {
  return (
    <div className="app-shell" data-kdl-component="application-shell">
      <aside
        className="sidebar"
        aria-label="Workspace"
        data-kdl-component="navigation"
      >
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            B<span className="brand-mark__dot" />
          </span>
          <span className="brand-wordmark" translate="no">
            Belladona
          </span>
        </div>

        <nav className="sidebar__nav" aria-label="Primary">
          <div className="nav-group">
            <p className="nav-group__label" id="nav-workspace">
              Workspace
            </p>
            <NavigationList
              items={workspaceNavigation}
              labelId="nav-workspace"
            />
          </div>
          <div className="nav-group">
            <p className="nav-group__label" id="nav-account">
              Account
            </p>
            <NavigationList items={accountNavigation} labelId="nav-account" />
          </div>
        </nav>

        <div className="sidebar__footer">
          <div className="workspace-card" data-kdl-component="card">
            <span className="workspace-card__mark" aria-hidden="true">
              FS
            </span>
            <span className="workspace-card__text">
              <span className="workspace-card__name">Fieldnote Studio</span>
              <span className="workspace-card__plan">Pro plan</span>
            </span>
          </div>
          <div className="user-card" data-kdl-component="card">
            <span className="user-avatar" aria-hidden="true">
              AT
            </span>
            <span className="user-card__text">
              <span className="user-card__name">Ana Torres</span>
              <span className="user-card__role">Owner</span>
            </span>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar" data-kdl-component="top-bar">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol className="breadcrumb__list">
              <li className="breadcrumb__item">
                <span>Workspace</span>
              </li>
              <li className="breadcrumb__item" aria-hidden="true">
                <span className="breadcrumb__separator">/</span>
              </li>
              <li className="breadcrumb__item">
                <span aria-current="page">Overview</span>
              </li>
            </ol>
          </nav>

          <div className="topbar__actions">
            <div className="search" role="search">
              <label className="visually-hidden" htmlFor="workspace-search">
                Search workspace
              </label>
              <SearchIcon className="icon search__icon" />
              <input
                id="workspace-search"
                type="search"
                placeholder="Search workspace…"
                autoComplete="off"
                readOnly
                spellCheck={false}
                aria-describedby="mock-note"
              />
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="View notifications"
              aria-describedby="mock-note"
              data-kdl-component="button"
            >
              <BellIcon className="icon" />
            </button>
            <span className="user-avatar" aria-hidden="true">
              AT
            </span>
            <span className="visually-hidden">Signed in as Ana Torres</span>
            <span className="badge badge--outline" data-kdl-component="badge">
              Static mock
            </span>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="main">
          <div className="overview">
            <header className="page-heading">
              <div className="page-heading__copy">
                <p className="eyebrow">Workspace / Overview</p>
                <h1>Overview</h1>
                <p>
                  Revenue, customer activity and plan usage for Fieldnote
                  Studio.
                </p>
              </div>
              <p className="range">Last 30 days</p>
            </header>

            <section className="metrics" aria-label="Key metrics">
              {metrics.map(
                ({ id, label, value, delta, detail, tone, Icon }) => (
                  <article
                    key={id}
                    className="card metric-card"
                    data-kdl-component="metric"
                    data-tone={tone === "warning" ? "warning" : undefined}
                    aria-labelledby={`${id}-title`}
                  >
                    <div className="metric-card__top">
                      <h2 id={`${id}-title`}>{label}</h2>
                      <span className="metric-card__icon" aria-hidden="true">
                        <Icon className="icon" />
                      </span>
                    </div>
                    <p className="metric-card__value">{value}</p>
                    <p className="metric-card__support">
                      <span className={`metric-delta metric-delta--${tone}`}>
                        {delta}
                      </span>
                      <span>{detail}</span>
                    </p>
                  </article>
                ),
              )}
            </section>

            <div className="overview-grid">
              <section
                className="card revenue-card"
                data-kdl-component="card"
                aria-labelledby="revenue-title"
              >
                <header className="card__header">
                  <div className="card__heading">
                    <h2 id="revenue-title">Revenue</h2>
                    <p>
                      Monthly revenue over the last 12 months, in US dollars.
                    </p>
                  </div>
                </header>

                <figure className="chart">
                  <figcaption className="chart__summary">
                    <span className="chart__total">{revenueTotalLabel}</span>
                    <span>total revenue</span>
                    <span className="chart__aside">
                      December {decemberLabel}
                    </span>
                  </figcaption>
                  <div
                    className="chart__visual"
                    role="img"
                    aria-label={revenueDescription}
                  >
                    <div className="chart__plot" aria-hidden="true">
                      {revenueMonths.map((month, index) => (
                        <span
                          key={month.short}
                          className="chart__bar"
                          data-current={
                            index === revenueMonths.length - 1
                              ? "true"
                              : undefined
                          }
                        >
                          <span
                            style={{
                              blockSize: `${Math.round(
                                (month.value / revenueMax) * 100,
                              )}%`,
                            }}
                          />
                        </span>
                      ))}
                    </div>
                    <div className="chart__labels" aria-hidden="true">
                      {revenueMonths.map((month, index) => (
                        <span
                          key={month.short}
                          data-current={
                            index === revenueMonths.length - 1
                              ? "true"
                              : undefined
                          }
                        >
                          {month.short}
                        </span>
                      ))}
                    </div>
                  </div>
                </figure>
              </section>

              <section
                className="card usage-card"
                data-kdl-component="card"
                aria-labelledby="usage-title"
              >
                <header className="card__header">
                  <div className="card__heading">
                    <h2 id="usage-title">Plan usage</h2>
                    <p>Event volume for the current billing period.</p>
                  </div>
                </header>

                <div className="usage-card__summary">
                  <div>
                    <p className="usage-card__value">{usagePercent}%</p>
                    <p className="usage-card__caption">
                      {number.format(usageUsed)} of {number.format(usageLimit)}{" "}
                      events
                    </p>
                  </div>
                  <span className="badge badge--neutral">
                    {number.format(usageLimit - usageUsed)} remaining
                  </span>
                </div>

                <div
                  className="progress"
                  role="progressbar"
                  aria-labelledby="usage-title"
                  aria-valuemin={0}
                  aria-valuemax={usageLimit}
                  aria-valuenow={usageUsed}
                  aria-valuetext={`${number.format(usageUsed)} of ${number.format(
                    usageLimit,
                  )} events used, ${usagePercent}%`}
                >
                  <span
                    className="progress__fill"
                    style={{ inlineSize: `${usagePercent}%` }}
                  />
                </div>

                <div className="usage-card__meta">
                  <span>Resets in 12 days</span>
                  <button
                    type="button"
                    className="button button--secondary"
                    aria-describedby="mock-note"
                    data-kdl-component="button"
                  >
                    View usage details
                    <span className="button__meta">Mock</span>
                  </button>
                </div>
              </section>
            </div>

            <section
              className="card table-card"
              data-kdl-component="card"
              aria-labelledby="activity-title"
            >
              <header className="card__header table-card__header">
                <div className="card__heading">
                  <h2 id="activity-title">Recent customer activity</h2>
                  <p>The latest account changes across the workspace.</p>
                </div>
                <span className="badge badge--neutral">5 accounts</span>
              </header>

              <p className="table-hint">
                Scroll horizontally to see MRR and last activity.
              </p>

              <div
                className="table-scroll"
                role="region"
                tabIndex={0}
                aria-label="Recent customer activity"
              >
                <table className="table" data-kdl-component="table">
                  <caption className="visually-hidden">
                    Recent customer activity for the last 30 days
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Customer</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="table__numeric">
                        MRR
                      </th>
                      <th scope="col">Last activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customerActivity.map((customer) => (
                      <tr key={customer.name}>
                        <th scope="row">
                          <span className="customer">
                            <span
                              className="customer__avatar"
                              aria-hidden="true"
                            >
                              {customer.initials}
                            </span>
                            <span className="customer__text">
                              <span className="customer__name">
                                {customer.name}
                              </span>
                              <span className="customer__domain">
                                {customer.domain}
                              </span>
                            </span>
                          </span>
                        </th>
                        <td>
                          <span
                            className={`badge badge--${customer.tone}`}
                            data-kdl-component="badge"
                          >
                            <span className="badge__dot" aria-hidden="true" />
                            {customer.status}
                          </span>
                        </td>
                        <td className="table__numeric">
                          {currency.format(customer.mrr)}
                        </td>
                        <td className="table__meta">{customer.lastActivity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <p className="mock-note" id="mock-note">
              <strong>Static design-system mock.</strong> Data and controls are
              illustrative; none of the interactions change anything.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
