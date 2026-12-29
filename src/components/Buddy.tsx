import type { SVGProps } from 'react';
import type { BuddyPose } from '@/lib/buddyPose';
import './buddy.css';

/** Both eyes, h high and w wide. A pill, unless the upper and lower corners differ. */
const eyes = (h: number, w: number, up = Math.min(h, w) / 2, low = up) =>
  [-17.5, 17.5]
    .map(
      (x) =>
        `M${x - w / 2} ${up - h / 2}a${up} ${up} 0 0 1 ${up} ${-up}h${w - 2 * up}a${up} ${up} 0 0 1 ${up} ${up}` +
        `V${h / 2 - low}a${low} ${low} 0 0 1 ${-low} ${low}h${2 * low - w}a${low} ${low} 0 0 1 ${-low} ${-low}z`,
    )
    .join('');

/** Resting eyes are a flat line. Near the end they open from under a heavy lid. */
const restingEyes = (progress: number) => {
  const open = Math.max(0, progress - 0.7) * 1.8;
  const h = 7.5 + 22.5 * open;
  const w = 22 - 5 * open;
  const low = Math.min(h / 2 + 4 * open, w / 2);
  return eyes(h, w, Math.min(5, h - low), low);
};

/** Where the head runs out into the button. Goes 1.6 below the ground, or a white thread shows on half pixels. */
const foot = (height: number, r: number) => {
  const centre = Math.min(height - r, 8); // higher than this, the sides of the head are straight
  const x = Math.sqrt((r + 8) ** 2 - (8 - centre) ** 2);
  const k = r / (r + 8);
  const y = centre + (8 - centre) * k;
  return `M${-x} 1.6V0A8 8 0 0 0 ${-x * k} ${-y}A${r} ${r} 0 0 1 ${x * k} ${-y}A8 8 0 0 0 ${x} 0V1.6z`;
};

const HAPPY = 'M-27.5 4a10 9.5 0 0 1 20 0M7.5 4a10 9.5 0 0 1 20 0';
const ASLEEP = 'M-28-2.5a13 13 0 0 0 21 0M7-2.5a13 13 0 0 0 21 0';
const CURVE = { className: 'fill-none stroke-white', strokeWidth: 6.5, strokeLinecap: 'round' } as const;

/**
 * The head of the logo, growing out of a black button. In `rest` and `hard` its height is the
 * part of the rest that has passed. For `best` it stands behind a bar instead, so it has no foot.
 *
 * Sizes are those of docs/logo/buddy.svg, measured from the middle of the ground (y=216 in the
 * viewBox), and inside the head from its top. The motion is in buddy.css.
 */
export function Buddy({
  pose,
  progress = 0,
  className = '',
  ...props
}: { pose: BuddyPose; progress?: number } & SVGProps<SVGSVGElement>) {
  const best = pose === 'best';
  const p = pose === 'done' ? 0 : Math.min(1, Math.max(0, progress));
  const r = pose === 'off' ? 70 : 56;
  // Whole degrees: a lean that changes every second would never stop moving.
  const lean = pose === 'hard' ? Math.round(9 + 4 * p) : 0;
  const [height, eyesAt] = {
    idle: [79, 51.5],
    rest: [44 + 48 * p, 21 + 27 * p],
    done: [44, 21],
    hard: [44 + 48 * p, 26 + 21 * p],
    go: [113, 50],
    off: [36, 22],
    best: [106, 53],
  }[pose];

  return (
    <svg
      {...props}
      viewBox="0 0 240 240"
      aria-hidden="true"
      data-pose={pose}
      data-fall={pose === 'hard' && p < 0.05 ? '' : undefined}
      className={`buddy pointer-events-none overflow-visible ${className}`}
    >
      <g transform={`translate(120 216) scale(${best ? 2.05 : 1.8})`}>
        <g className="buddy-body" style={{ transform: `skewX(${lean}deg)` }}>
          {!best && <path className="fill-ink" d={foot(height, r)} />}
          {/* A nested svg cuts off what is below the ground, without the ids a clipPath needs. */}
          <svg x="-80" y="-140" width="160" height="141.6">
            <g transform="translate(80 140)">
              <g className="buddy-head" style={{ transform: `translateY(${-height}px)` }}>
                <path
                  className="fill-ink"
                  d={`M${-r} ${r}a${r} ${r} 0 0 1 ${2 * r} 0${best ? 'V100a6 6 0 0 1-6 6H-50a6 6 0 0 1-6-6' : `V190H${-r}`}z`}
                />
                {/* The key makes the blink start again with each pose. It hides the change of eyes. */}
                <g
                  key={pose}
                  className="buddy-eyes fill-white"
                  style={{ transform: `translate(${best ? 10 : 0}px, ${eyesAt}px) skewX(${-lean}deg) rotate(${-lean}deg)` }}
                >
                  {pose === 'done' && (
                    <>
                      <path className="buddy-first" opacity="0" d={eyes(36, 19)} />
                      <g className="buddy-then" opacity="0">
                        <path {...CURVE} d={HAPPY} />
                      </g>
                    </>
                  )}
                  <g className="buddy-last">
                    {pose === 'idle' && <path className="buddy-blink" d={eyes(30, 17)} />}
                    {pose === 'go' && <path className="buddy-blink" d={eyes(36, 19)} />}
                    {pose === 'hard' && <path className="buddy-blink" d={eyes(20 + 11 * p, 17.5)} />}
                    {(pose === 'rest' || pose === 'done') && <path d={restingEyes(p)} />}
                    {pose === 'off' && <path {...CURVE} d={ASLEEP} />}
                    {best && <path d={eyes(30, 17)} />}
                  </g>
                </g>
              </g>
            </g>
          </svg>
        </g>
      </g>
    </svg>
  );
}
