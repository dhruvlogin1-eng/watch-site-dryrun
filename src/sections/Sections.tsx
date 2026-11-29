import { useRef } from 'react';

import { SECTION_VH } from '../story/config';
import { useStory } from '../story/useStory';
import { Configurator } from './Configurator';

const FOOTER_NOTICE = 'Fictional brand - demo only, no real products or payments';

/**
 * The page. Sections 1-6 are the scroll story: each is a tall section with a
 * sticky full-screen frame holding its text, which fades in only after the
 * camera has settled. Section 6 is the configurator; 7 and 8 follow.
 */
export function Sections() {
  const storyRef = useRef<HTMLDivElement>(null);
  useStory(storyRef);

  return (
    <main className="content">
      <div ref={storyRef} className="story">
        <section id="s1-darkness" className="story-section" style={{ height: `${SECTION_VH[0]}vh` }} aria-label="ORVANE Meridian">
          <div className="story-frame">
            <div className="hero" data-hero>
              <p className="label hero__label" data-intro="label">
                Meridian <span className="dot" aria-hidden="true" /> Hand-wound
              </p>
              <h1 className="display brand" data-intro="brand">
                ORVANE
              </h1>
            </div>
            <p className="label scroll-cue" data-intro="cue" aria-hidden="true">
              Scroll
            </p>
          </div>
        </section>

        <section id="s2-case" className="story-section" style={{ height: `${SECTION_VH[1]}vh` }} aria-labelledby="s2-title">
          <div className="story-frame">
            <div className="copy copy--left" data-cue="s2">
              <p className="label"><span className="num">01</span> The case</p>
              <h2 id="s2-title" className="display headline">Forty millimetres, drawn in a single line.</h2>
            </div>
          </div>
        </section>

        <section id="s3-construction" className="story-section" style={{ height: `${SECTION_VH[2]}vh` }} aria-labelledby="s3-title">
          <div className="story-frame">
            <div className="copy copy--left copy--low" data-cue="s3">
              <p className="label"><span className="num">02</span> Construction</p>
              <h2 id="s3-title" className="display headline">Six parts, and nothing that does not need to be there.</h2>
            </div>
          </div>
        </section>

        <section id="s4-movement" className="story-section" style={{ height: `${SECTION_VH[3]}vh` }} aria-labelledby="s4-title">
          <div className="story-frame">
            <div className="copy copy--left" data-cue="s4">
              <p className="label"><span className="num">03</span> The movement</p>
              <h2 id="s4-title" className="display headline">Eighteen thousand beats an hour, wound by hand.</h2>
            </div>
          </div>
        </section>

        <section id="s5-materials" className="story-section" style={{ height: `${SECTION_VH[4]}vh` }} aria-labelledby="s5-title">
          <div className="story-frame">
            <div className="copy copy--right" data-cue="s5a">
              <p className="label"><span className="num">04</span> Materials</p>
              <h2 id="s5-title" className="display headline">Brushed steel, for every day.</h2>
            </div>
            <div className="copy copy--right" data-cue="s5b">
              <p className="label"><span className="num">04</span> Materials</p>
              <p className="display headline">Yellow gold, for the days that matter.</p>
            </div>
          </div>
        </section>
        <section id="s6-configurator" className="story-section" style={{ height: `${SECTION_VH[5]}vh` }} aria-label="Configure">
          <div className="story-frame">
            <Configurator />
          </div>
        </section>
      </div>

      <section id="s7-reserve" className="section" aria-label="Reserve" />
      <footer id="s8-footer" className="section footer">
        <p className="label footer__notice">{FOOTER_NOTICE}</p>
      </footer>
    </main>
  );
}
