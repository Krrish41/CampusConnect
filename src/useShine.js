import { useEffect } from 'react';
import { shareIn } from './motion.js';

const MOST_ON_PHONES = 12; // pieces of foil. With more, slow phones stutter, and only the CSS shimmer is left

export const wantsStillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Moves the light over all foil inside `ref` with the pointer or the tilt of a phone. `onLight` also gets the
// position, from -1 to 1. The slow shimmer without any input is a CSS animation, which runs while the class
// `in-view` is set.
export function useShine(ref, onLight) {
  useEffect(() => {
    const scope = ref.current;
    if (!scope || wantsStillness()) return;
    const light = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let frame = 0;
    let last = 0;
    let isInView = false;
    const isPhone = matchMedia('(max-width: 700px)').matches;

    const draw = (time) => {
      const share = shareIn(time - last, 0.12);
      last = time;
      light.x += (target.x - light.x) * share;
      light.y += (target.y - light.y) * share;
      const shines = scope.querySelectorAll('.shine');
      if (!isPhone || shines.length <= MOST_ON_PHONES) {
        for (const shine of shines) shine.style.translate = `${(light.x * 22).toFixed(1)}% ${(light.y * 10).toFixed(1)}%`;
      }
      onLight?.(light, scope);
      const isResting = Math.abs(target.x - light.x) + Math.abs(target.y - light.y) < 0.004;
      frame = isResting ? 0 : requestAnimationFrame(draw);
    };
    const start = () => {
      if (!isInView || frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      isInView = entry.isIntersecting;
      scope.classList.toggle('in-view', isInView);
      if (isInView) return start();
      cancelAnimationFrame(frame);
      frame = 0;
    });
    watcher.observe(scope);

    const point = (e) => {
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
      start();
    };
    const tilt = (e) => {
      if (e.gamma === null) return;
      target.x = Math.max(-1, Math.min(1, e.gamma / 30));
      target.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
      start();
    };
    window.addEventListener('pointermove', point, { passive: true });
    window.addEventListener('deviceorientation', tilt);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      window.removeEventListener('pointermove', point);
      window.removeEventListener('deviceorientation', tilt);
    };
  }, [ref, onLight]);
}
