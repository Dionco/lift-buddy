import { shareFile } from '@/lib/shareFile';
import { formatKg } from '@/lib/workoutPlan';

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 72;
const BAR_TOP = 584;

/**
 * The bar on the page as an image. An image doesn't see the page's stylesheets, so the colours
 * go into the copy. The animations stay behind: the copy always shows how they end, and there
 * nothing is below the ground that has to be cut off.
 */
async function barImage(bar: SVGSVGElement, height: number) {
  const copy = bar.cloneNode(true) as SVGSVGElement;
  const parts = bar.querySelectorAll('*');
  copy.querySelectorAll<SVGElement>('*').forEach((part, i) => {
    const { fill, stroke } = getComputedStyle(parts[i]);
    Object.assign(part.style, { fill, stroke, overflow: 'visible' });
  });
  copy.querySelectorAll('text').forEach((text) => text.remove());
  copy.setAttribute('width', String(WIDTH));
  copy.setAttribute('height', String(Math.ceil(height))); // Safari rounds it down, and shrinks the bar to fit
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  });
  return image;
}

/** Share a picture of a new best. `bar` is a LoadedBar on the page; it may be hidden. */
export async function shareBest(bar: SVGSVGElement, best: { lift: string; weight: number; reps: number }) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const { fontFamily } = getComputedStyle(bar);
  /** Writes from x, and gives back where the text ends. */
  const write = (text: string, x: number, y: number, size: number, weight: number, colour: string) => {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    ctx.letterSpacing = `${size * -0.02}px`; // an older Safari leaves this out
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
    return x + ctx.measureText(text).width;
  };

  const writeSet = (size: number) => {
    let x = write(formatKg(best.weight), MARGIN, 462, size, 650, '#191917');
    x = write(' kg', x, 462, size * 0.34, 400, '#64625C');
    return write(` × ${best.reps}`, x, 462, size, 650, '#191917');
  };

  // Once to measure it, under the white. Then as large as fits: "352.5 kg × 10" is wide.
  const width200 = writeSet(200) - MARGIN;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  write(`${best.lift}, new best`, MARGIN, 264, 64, 650, '#A3423A');
  writeSet(200 * Math.min(1, (WIDTH - 2 * MARGIN) / width200));
  write('Lift Buddy', MARGIN, HEIGHT - MARGIN, 40, 650, '#64625C');

  const { width, height } = bar.viewBox.baseVal;
  const scale = WIDTH / width;
  // An image doesn't get the page's font either, so the numbers on the plates are written here.
  // Read before the wait: the bar may be gone after it.
  const numbers = [...bar.querySelectorAll('text')].map((text) => {
    const { fontSize, fill } = getComputedStyle(text);
    const [left, y] = [text.x, text.y].map((list) => list.baseVal[0].value * scale);
    return [text.textContent!, left, BAR_TOP + y, parseFloat(fontSize) * scale, 650, fill] as const;
  });
  ctx.drawImage(await barImage(bar, height * scale), 0, BAR_TOP);
  ctx.textAlign = 'center';
  numbers.forEach((number) => write(...number));

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  await shareFile(new File([blob!], 'lift-buddy-new-best.png', { type: 'image/png' }));
}
