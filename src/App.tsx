import { Stage } from './scene/Stage';
import { Sections } from './sections/Sections';
import { useSmoothScroll } from './scroll/useSmoothScroll';
import { FilmGrain } from './ui/FilmGrain';
import { Loader } from './ui/Loader';

export function App() {
  useSmoothScroll();

  return (
    <>
      <Stage />
      <Sections />
      <Loader />
      <FilmGrain />
    </>
  );
}
