import './bumper.css';

/** Bumper, the plate that only shows up for a new best. Drawn around (0, 0), with a radius of 34. */
export function Bumper() {
  return (
    <g className="bumper">
      <circle r="34" className="fill-clay" />
      <circle r="26.5" className="fill-clay-pale" />
      <circle r="21" className="fill-ink" />
      <path d="M-14 1a4.8 4.8 0 0 1 9 0M5 1a4.8 4.8 0 0 1 9 0" className="fill-none stroke-white" strokeWidth="3.2" strokeLinecap="round" />
    </g>
  );
}
