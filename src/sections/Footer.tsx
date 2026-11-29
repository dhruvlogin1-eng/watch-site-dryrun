import { scrollToSection } from '../scroll/scrollTo';

const NOTICE = 'Fictional brand - demo only, no real products or payments';

/** In-story links land where each section's content has settled. */
const LINKS: { label: string; id: string; offsetVh: number }[] = [
  { label: 'The movement', id: 's4-movement', offsetVh: 125 },
  { label: 'Configure', id: 's6-configurator', offsetVh: 150 },
  { label: 'Reserve', id: 's7-reserve', offsetVh: 0 },
];

/** Section 8. */
export function Footer() {
  return (
    <footer id="s8-footer" className="footer">
      <p className="display footer__brand">ORVANE</p>
      <nav aria-label="Footer">
        <ul className="footer__links">
          {LINKS.map((l) => (
            <li key={l.id}>
              <a
                className="label footer__link"
                href={`#${l.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(l.id, l.offsetVh);
                }}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p className="label footer__notice">{NOTICE}</p>
    </footer>
  );
}
