import { useEffect } from 'react';

import { runDemo } from './demo/runDemo';
import { DEMO } from './lib/debug';
import { Stage } from './scene/Stage';
import { Sections } from './sections/Sections';
import { useSmoothScroll } from './scroll/useSmoothScroll';
import { FilmGrain } from './ui/FilmGrain';
import { Loader } from './ui/Loader';

export function App() {
  useSmoothScroll();

  // Hands-free run for screen recording; normal visitors never pass ?demo.
  useEffect(() => {
    if (DEMO) runDemo();
  }, []);

  return (
    <>
      <Stage />
      <Sections />
      <Loader />
      <FilmGrain />
    </>
  );
}
