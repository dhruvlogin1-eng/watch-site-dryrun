import { Stage } from './scene/Stage';
import { Sections } from './sections/Sections';
import { useSmoothScroll } from './scroll/useSmoothScroll';
import { FilmGrain } from './ui/FilmGrain';

export function App() {
  useSmoothScroll();

  return (
    <>
      <Stage />
      <Sections />
      <FilmGrain />
    </>
  );
}
