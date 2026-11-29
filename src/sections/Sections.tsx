import { useRef } from 'react';

import { chapterHeightVh, type ChapterId } from '../story/config';
import { useStory } from '../story/useStory';
import { Blueprint } from './Blueprint';
import { Configurator } from './Configurator';
import { CraftStrip } from './CraftStrip';
import { Footer } from './Footer';
import { Reserve } from './Reserve';
import { Stat } from './Stat';

const height = (id: ChapterId) => ({ height: `${chapterHeightVh(id)}vh` });

/**
 * The page. The story chapters are tall sections, each with a sticky
 * full-screen frame holding its text, which comes in only after the camera
 * has settled. The configurator closes the story; Reserve and the footer
 * follow.
 */
export function Sections() {
  const storyRef = useRef<HTMLDivElement>(null);
  useStory(storyRef);

  return (
    <main className="content">
      <div ref={storyRef} className="story">
        <section id="s1-darkness" className="story-section" style={height('s1-darkness')} aria-label="ORVANE Meridian">
          <div className="story-frame">
            <div className="hero" data-hero>
              <p className="label hero__label" data-intro="label">
                Meridian <span className="dot" aria-hidden="true" /> Automatic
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

        <section id="s2-case" className="story-section" style={height('s2-case')} aria-labelledby="s2-title">
          <div className="story-frame">
            <div className="copy copy--left" data-cue="s2">
              <p className="label"><span className="num">01</span> The case</p>
              <h2 id="s2-title" className="display headline">Forty millimetres, drawn in a single line.</h2>
            </div>
          </div>
        </section>

        <section id="ch-time" className="story-section" style={height('ch-time')} aria-labelledby="time-title">
          <div className="story-frame">
            <div className="copy copy--left" data-cue="time">
              <p className="label"><span className="num">02</span> The crown</p>
              <h2 id="time-title" className="display headline">Pull the crown, and twelve hours pass in a turn.</h2>
            </div>
          </div>
        </section>

        <section id="ch-blueprint" className="story-section" style={height('ch-blueprint')} aria-labelledby="blueprint-title">
          <div className="story-frame">
            <div className="copy copy--left copy--top" data-cue="blueprint">
              <p className="label"><span className="num">03</span> The drawing</p>
              <h2 id="blueprint-title" className="display headline">Every line measured before a single one was cut.</h2>
            </div>
            <Blueprint />
          </div>
        </section>

        <section id="s3-construction" className="story-section" style={height('s3-construction')} aria-labelledby="s3-title">
          <div className="story-frame">
            <div className="copy copy--left copy--low" data-cue="s3">
              <p className="label"><span className="num">04</span> Construction</p>
              <h2 id="s3-title" className="display headline">Nothing here that does not need to be.</h2>
              <Stat value={6} label="Parts" cue="s3" />
            </div>
          </div>
        </section>

        <section id="s4-movement" className="story-section" style={height('s4-movement')} aria-labelledby="s4-title">
          <div className="story-frame">
            <div className="copy copy--left" data-cue="s4">
              <p className="label"><span className="num">05</span> The movement</p>
              <h2 id="s4-title" className="display headline" tabIndex={-1} data-focus-target>Wound by every movement of your wrist.</h2>
              <Stat value={18000} label="Beats an hour" cue="s4" />
            </div>
          </div>
        </section>

        <section id="ch-caseback" className="story-section" style={height('ch-caseback')} aria-labelledby="caseback-title">
          <div className="story-frame">
            <div className="copy copy--left" data-cue="caseback">
              <p className="label"><span className="num">06</span> The back</p>
              <h2 id="caseback-title" className="display headline">Turn it over. Nothing is hidden.</h2>
              <Stat value={42} label="Hours of power reserve" cue="caseback" />
            </div>
          </div>
        </section>

        <section id="ch-craft" className="story-section" style={height('ch-craft')} aria-labelledby="craft-title">
          <div className="story-frame">
            <CraftStrip />
          </div>
        </section>

        <section id="s5-materials" className="story-section" style={height('s5-materials')} aria-labelledby="s5-title">
          <div className="story-frame">
            <div className="copy copy--right" data-cue="s5a">
              <p className="label"><span className="num">08</span> Materials</p>
              <h2 id="s5-title" className="display headline">Brushed steel, for every day.</h2>
            </div>
            <div className="copy copy--right" data-cue="s5b">
              <p className="label"><span className="num">08</span> Materials</p>
              <p className="display headline">Yellow gold, for the days that matter.</p>
            </div>
          </div>
        </section>

        <section id="s6-configurator" className="story-section" style={height('s6-configurator')} aria-label="Configure">
          <div className="story-frame">
            <Configurator />
          </div>
        </section>
      </div>

      <section id="s7-reserve" className="reserve-section" aria-label="Reserve">
        <Reserve />
      </section>
      <Footer />
    </main>
  );
}
