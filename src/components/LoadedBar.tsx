import { useLayoutEffect, useRef, useState } from 'react';
import { platesPerSide } from '@/lib/workoutPlan';
import { Buddy } from './Buddy';
import { Bumper } from './Bumper';
import { HANDS, loadBar } from './loadBar';

/** Width and height per plate: real proportions, but wide enough for the number. */
const PLATES: Record<number, [number, number]> = {
  25: [36, 168], 20: [36, 168], 15: [34, 146], 10: [32, 120], 5: [28, 92], 2.5: [30, 76], 1.25: [34, 64],
};
const MIDDLE = 88;
const FIRST_PLATE = 112;

function drawPlates(weight: number) {
  let end = FIRST_PLATE;
  const plates = platesPerSide(weight)?.map((kg) => {
    const [width, height] = PLATES[kg];
    const x = end;
    end += width + 4;
    return { kg, x, width, height };
  });
  // Bumper stands on the floor, if the plates leave room.
  return plates && { plates, end, roomForBumper: end <= 314 };
}

/** Three fingers over the edge of what it holds, drawn around (0, 0). The white edge keeps black apart from black. */
function Hand() {
  return (
    <>
      <path className="fill-ink stroke-white" strokeWidth="4" paintOrder="stroke" d="M-13-3a8 8 0 0 1 8-8H5a8 8 0 0 1 8 8V7.5a4.33 4.33 0 0 1-8.67 0a4.33 4.33 0 0 1-8.66 0a4.33 4.33 0 0 1-8.67 0z" />
      <path className="fill-none stroke-white" strokeWidth="1.5" strokeLinecap="round" d="M-4.33-1V9M4.33-1V9" />
    </>
  );
}

/**
 * One end of the bar as it was loaded, from edge to edge of the page. Pale is
 * recorded, solid is a new best. Nothing when the weight can't be loaded exactly.
 * `withBuddy`: the buddy puts the plates on and holds the bar, and Bumper joins it on the floor if there is room.
 * `still`: the plates are on, and nothing moves.
 */
export function LoadedBar({ weight, isBest, withBuddy, still }: { weight: number; isBest: boolean; withBuddy: boolean; still?: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const loading = withBuddy && !still && 'animate' in Element.prototype && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [loaded, setLoaded] = useState(false);
  // Before the first paint, or the plates would be there for a moment.
  useLayoutEffect(() => {
    const drawn = drawPlates(weight);
    if (!loading || !drawn) return;
    setLoaded(false);
    return loadBar(svg.current!, drawn.plates, drawn.roomForBumper, () => setLoaded(true));
  }, [loading, weight]);

  const drawn = drawPlates(weight);
  if (!drawn) return null;
  const { plates, end, roomForBumper } = drawn;
  const sleeveEnd = Math.max(330, end + 22);
  return (
    <svg
      ref={svg}
      role="img"
      aria-label={`Plates on each side: ${plates.map(({ kg }) => kg).join(', ')} kg`}
      viewBox={`0 0 ${Math.max(393, sleeveEnd + 8)} 176`}
      className={`-mx-5 my-3 block w-[calc(100%+40px)] max-w-none ${still ? 'buddy-still' : ''} ${loading ? 'overflow-visible [clip-path:inset(-130px_0_0)]' : ''}`}
    >
      <g className="bar">
        <g className="fill-faint">
          <rect y={MIDDLE - 5} width="100" height="10" />
          <rect x="94" y={MIDDLE - 19} width="14" height="38" rx="4" />
          <rect x="104" y={MIDDLE - 9} width={sleeveEnd - 104} height="18" rx="4" />
        </g>
        {plates.map(({ kg, x, width, height }, i) => (
          <g key={i} className="bar-plate">
            <rect x={x} y={MIDDLE - height / 2} width={width} height={height} rx="8" className={isBest ? 'fill-clay' : 'fill-clay-pale'} />
            <text
              x={x + width / 2}
              y={MIDDLE + 5}
              textAnchor="middle"
              className={`font-strong ${kg < 3 ? 'text-[13px]' : 'text-[15px]'} ${isBest ? 'fill-white' : 'fill-clay'}`}
            >
              {kg}
            </text>
          </g>
        ))}
      </g>
      {withBuddy && (
        <g className="bar-buddy [transform-origin:47px_79.5px]">
          <Buddy pose="best" x="3" y="0.3" width="88" height="88" />
        </g>
      )}
      {withBuddy && HANDS.map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}><g className="bar-hand"><Hand /></g></g>
      ))}
      {/* On the floor under the sleeve, so it doesn't read as one more plate on the bar. */}
      {withBuddy && roomForBumper && (loaded || !loading) && <g transform="translate(352 138)"><Bumper /></g>}
    </svg>
  );
}
