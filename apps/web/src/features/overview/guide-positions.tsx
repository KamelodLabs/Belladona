import { columnTitle, guidePositions } from "./review-columns";

/** The firm's fallback positions per rule, one card each. */
export function GuidePositions({ rules }: { rules: string[] }) {
  return (
    <div className="positionGrid">
      {rules.map((rule, i) => (
        <article key={i} className="positionCard stack">
          <h3>
            {i + 1}. {columnTitle(rule)}
          </h3>
          <dl>
            {guidePositions(rule)?.positions.map((x) => (
              <div key={x.label}>
                <dt>{x.label}</dt>
                <dd>{x.text}</dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
    </div>
  );
}
