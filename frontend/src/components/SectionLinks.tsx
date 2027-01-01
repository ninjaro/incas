import { Link } from "react-router-dom";

export function Coordinates() {
  return <p className="hero-coords"><span>50°46′ N</span> · <span>6°05′ E</span> · Aachen</p>;
}

export function SectionLinks({ label, items, current }: {
  label: string;
  items: { path: string; title: string }[];
  current: string;
}) {
  return <nav id={current.split("#")[1]} className="events-tabs section-links" aria-label={label}>
    {items.map(item => <Link key={item.path} className="events-tab" to={item.path}
      aria-current={current === item.path ? "page" : undefined}>{item.title}</Link>)}
  </nav>;
}
