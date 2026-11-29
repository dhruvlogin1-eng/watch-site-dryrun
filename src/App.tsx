import { Stage } from './scene/Stage';
import { Sections } from './sections/Sections';
import { useSmoothScroll } from './scroll/useSmoothScroll';

export function App() {
  useSmoothScroll();

  return (
    <>
      <Stage />
      <Sections />
    </>
  );
}
