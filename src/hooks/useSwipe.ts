import { TouchEvent, useRef } from 'react';

/** A swipe to the left goes on, to the right goes back. Goes with `touch-action: pan-y`. */
export function useSwipe(onPrevious?: () => void, onNext?: () => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => {
      from.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      if (!from.current) return;
      const dx = e.changedTouches[0].clientX - from.current.x;
      const dy = e.changedTouches[0].clientY - from.current.y;
      from.current = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < 2 * Math.abs(dy)) return;
      (dx < 0 ? onNext : onPrevious)?.();
    },
  };
}
