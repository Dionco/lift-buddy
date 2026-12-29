import { platesPerSide } from '@/lib/workoutPlan';
import { Buddy } from './Buddy';
import { Bumper } from './Bumper';

/** Width and height per plate: real proportions, but wide enough for the number. */
const PLATES: Record<number, [number, number]> = {
  25: [36, 168], 20: [36, 168], 15: [34, 146], 10: [32, 120], 5: [28, 92], 2.5: [30, 76], 1.25: [34, 64],
};
const MIDDLE = 88;
const FIRST_PLATE = 112;

/**
 * One end of the bar as it was loaded, from edge to edge of the page. Pale is
 * recorded, solid is a new best. Nothing when the weight can't be loaded exactly.
 * `withBuddy` puts the buddy on it, and Bumper on the floor if the plates leave room.
 * `still` leaves out their entrance, when that is over.
 */
export function LoadedBar({ weight, isBest, withBuddy, still }: { weight: number; isBest: boolean; withBuddy: boolean; still?: boolean }) {
  const plates = platesPerSide(weight);
  if (!plates) return null;
  let end = FIRST_PLATE;
  const drawn = plates.map((kg) => {
    const [width, height] = PLATES[kg];
    const x = end;
    end += width + 4;
    return { kg, x, width, height };
  });
  const sleeveEnd = Math.max(330, end + 22);
  return (
    <svg
      role="img"
      aria-label={`Plates on each side: ${plates.join(', ')} kg`}
      viewBox={`0 0 ${Math.max(393, sleeveEnd + 8)} 176`}
      className={`-mx-5 my-3 block w-[calc(100%+40px)] max-w-none ${still ? 'buddy-still' : ''}`}
    >
      <g className="fill-faint">
        <rect y={MIDDLE - 5} width="100" height="10" />
        <rect x="94" y={MIDDLE - 19} width="14" height="38" rx="4" />
        <rect x="104" y={MIDDLE - 9} width={sleeveEnd - 104} height="18" rx="4" />
      </g>
      {drawn.map(({ kg, x, width, height }, i) => (
        <g key={i}>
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
      {withBuddy && <Buddy pose="best" x="3" y="0.3" width="88" height="88" />}
      {/* On the floor under the sleeve, so it doesn't read as one more plate on the bar. */}
      {withBuddy && end <= 314 && <g transform="translate(352 138)"><Bumper /></g>}
    </svg>
  );
}
