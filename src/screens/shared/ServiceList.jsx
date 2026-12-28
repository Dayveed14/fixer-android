import { Pill, Section } from "../../ui";
import { naira } from "../../lib/format";

const WAYS = [
  ["remote", "Remote"],
  ["visit", "Home/office visit"],
  ["pickup", "We collect it"],
];

/** The price list, grouped by category. Tapping a service calls `onChoose(service)`. */
export default function ServiceList({ services, onChoose }) {
  const categories = [...new Set(services.map((s) => s.category))];
  return categories.map((category) => (
    <Section key={category} title={category}>
      {services
        .filter((s) => s.category === category)
        .map((s) => (
          <button key={s.id} type="button" className="option-card service-card" onClick={() => onChoose(s)}>
            <span className="option-card__body">
              <strong>{s.name}</strong>
              {s.note && <span>{s.note}</span>}
              <span className="service-card__ways">
                {WAYS.filter(([key]) => s[key]).map(([key, label]) => (
                  <Pill key={key}>{label}</Pill>
                ))}
              </span>
            </span>
            <span className="option-card__price">{s.labour ? naira(s.labour) : "Quoted"}</span>
          </button>
        ))}
    </Section>
  ));
}
