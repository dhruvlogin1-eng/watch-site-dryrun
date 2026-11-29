const FOOTER_NOTICE = 'Fictional brand - demo only, no real products or payments';

/** Sections 1 to 8, in the order CLAUDE.md defines. Empty shells for now. */
export function Sections() {
  return (
    <main className="content">
      <section id="s1-darkness" className="section" aria-label="ORVANE Meridian">
        <h1 className="display brand">ORVANE</h1>
      </section>
      <section id="s2-side" className="section" aria-label="The case" />
      <section id="s3-exploded" className="section" aria-label="Exploded view" />
      <section id="s4-movement" className="section" aria-label="The movement" />
      <section id="s5-materials" className="section" aria-label="Materials" />
      <section id="s6-configurator" className="section" aria-label="Configure" />
      <section id="s7-reserve" className="section" aria-label="Reserve" />
      <footer id="s8-footer" className="section footer">
        <p className="label footer__notice">{FOOTER_NOTICE}</p>
      </footer>
    </main>
  );
}
