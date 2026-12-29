import { ButtonHTMLAttributes, ReactNode, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useTrainingStore } from '@/store/useTrainingStore';
import { Program } from '@/types/training';
import { Buddy } from './Buddy';

/** The few shared pieces of the redesign. Tokens live in tailwind.config.ts. */

/** Full-width action, 58px high. One black pill per screen; the rest is quiet. */
export function Pill({
  quiet,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { quiet?: boolean }) {
  return (
    <button
      type="button"
      className={`min-h-[58px] rounded-full px-6 text-t17 font-strong touch-manipulation active:opacity-80 disabled:opacity-40 ${
        quiet ? 'bg-box text-ink' : 'bg-ink text-white'
      } ${className}`}
      {...props}
    />
  );
}

/** Small action that sits inside a page, e.g. "Filter". */
export function SmallButton({ on, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean }) {
  return (
    <button
      type="button"
      className={`min-h-11 shrink-0 touch-manipulation rounded-full px-[18px] text-t15 font-strong active:opacity-80 ${
        on ? 'bg-ink text-white' : 'bg-box'
      } ${className}`}
      {...props}
    />
  );
}

/** One of a few choices, chosen by tapping. The selected one is black. */
export function Choices<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-box bg-box p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 touch-manipulation rounded-[19px] px-1 text-t15 ${
            o.value === value ? 'bg-ink font-strong text-white' : 'text-soft'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Scrolling page of a tab. Leaves room for the menu bar that floats over it, and the buddy on top. */
export function Page({ children, className = 'pt-6' }: { children: ReactNode; className?: string }) {
  return (
    <main className="mx-auto max-w-[480px] pb-[calc(210px+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
      <div className={`px-5 ${className}`}>{children}</div>
    </main>
  );
}

interface SectionProps {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Section({ title, aside, children, className = 'mt-7' }: SectionProps) {
  return (
    <section className={className}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-t20">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Where the lifter is in the program: a bar per week, a name per block. The buddy stands on this
 *  week, unless it is already on the bar of a running workout, or `buddyAway` in a sheet. */
export function WeekBar({ program, buddyAway }: { program: Program; buddyAway?: boolean }) {
  const showBuddy = useTrainingStore((s) => s.showBuddy && !s.activeSession);
  const weeks = program.blocks.flatMap((block, b) => block.weeks.map((week, w) => ({ block, week, b, w })));
  const now = weeks.findIndex(({ b, w }) => b === program.currentBlockIndex && w === program.currentWeekIndex);
  if (now === -1) return null;
  return (
    <div
      role="img"
      aria-label={`Week ${weeks[now].week.weekNumber} of ${weeks.length}, ${weeks[now].block.name}`}
      className={`buddy-still [container-type:inline-size] ${showBuddy ? 'mt-12' : 'mt-4'}`}
    >
      <div className="flex gap-1.5">
        {weeks.map(({ week }, i) => (
          <span key={week.id} className={`relative h-2 flex-1 rounded ${i < now ? 'bg-ink' : i === now ? 'bg-clay' : 'bg-track'}`}>
            {i === now && showBuddy && !buddyAway && (
              <Buddy pose="best" className="absolute bottom-full left-1/2 size-[42px] -translate-x-1/2 translate-y-[4%]" />
            )}
          </span>
        ))}
      </div>
      <div className="mt-[7px] flex gap-1.5 text-t14 max-[359px]:text-[0.8125rem]">
        {program.blocks.map((block, i) => {
          const first = block.weeks[0]?.weekNumber;
          const last = block.weeks[block.weeks.length - 1]?.weekNumber;
          return (
            <span key={block.id} style={{ flex: block.weeks.length }} className="hyphens-auto break-words [@container(max-width:16rem)]:min-w-0">
              <span className={`block ${i === program.currentBlockIndex ? 'font-strong' : 'text-soft'}`}>{block.name}</span>
              <span className="text-soft">{first === last ? `Week ${first}` : `Weeks ${first} and ${last}`}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Minutes and seconds in figures of equal width, so a running clock doesn't jump. */
export function Clock({ seconds, className = '' }: { seconds: number; className?: string }) {
  const s = Math.max(0, Math.floor(seconds));
  return (
    <span className={`tabular-nums ${className}`}>
      {Math.floor(s / 60)}
      <span className="normal-nums">:</span>
      {String(s % 60).padStart(2, '0')}
    </span>
  );
}

interface BottomSheetProps {
  title: string;
  onClose: () => void;
  /** Says what closing does when "Close" says too little, e.g. "Cancel, keep 92.5". */
  closeLabel?: string;
  /** Sits left of the close button. */
  aside?: ReactNode;
  /** A tap next to the sheet doesn't close it. For sheets with typed-in values. */
  sticky?: boolean;
  /** The buddy looks over the edge. */
  withBuddy?: boolean;
  children: ReactNode;
}

/** Sheet from the bottom of the screen. Mount it to open it. */
export function BottomSheet({ title, onClose, closeLabel = 'Close', aside, sticky, withBuddy, children }: BottomSheetProps) {
  // The button that opened the sheet gets the focus back when it closes.
  const [opener] = useState(() => document.activeElement);
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-[rgba(20,22,20,.42)] animate-in fade-in-0 motion-reduce:animate-none" />
        <div className="fixed inset-x-0 bottom-0 z-[71] mx-auto max-w-[480px] duration-200 animate-in slide-in-from-bottom motion-reduce:animate-none">
          {withBuddy && (
            <Buddy pose="idle" className="buddy-peek absolute bottom-full right-[52px] size-[150px] translate-y-[17%]" />
          )}
          <Dialog.Content
            aria-describedby={undefined}
            onInteractOutside={sticky ? (e) => e.preventDefault() : undefined}
            // Focus the sheet itself: the first control is the close button, and a
            // focus ring there on every open is noise.
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              (e.currentTarget as HTMLElement).focus();
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              if (opener instanceof HTMLButtonElement) opener.focus({ preventScroll: true });
            }}
            className="relative max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-sheet bg-white px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3.5 font-grotesk text-ink antialiased outline-none"
          >
            <div className="flex items-center pl-1.5">
              <Dialog.Title className="min-w-0 flex-1 text-t24 [text-wrap:balance]">{title}</Dialog.Title>
              {aside}
              <Dialog.Close
                aria-label={closeLabel}
                className="-mr-1 grid size-11 shrink-0 place-items-center rounded-full"
              >
                <X size={24} strokeWidth={2.2} />
              </Dialog.Close>
            </div>
            {children}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
