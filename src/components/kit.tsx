import { ButtonHTMLAttributes, ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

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
  children: ReactNode;
}

/** Sheet from the bottom of the screen. Mount it to open it. */
export function BottomSheet({ title, onClose, closeLabel = 'Close', aside, children }: BottomSheetProps) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-[rgba(20,22,20,.42)] animate-in fade-in-0 motion-reduce:animate-none" />
        <Dialog.Content
          aria-describedby={undefined}
          // Focus the sheet itself: the first control is the close button, and a
          // focus ring there on every open is noise.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          className="fixed inset-x-0 bottom-0 z-[71] mx-auto max-h-[92dvh] max-w-[480px] overflow-y-auto overscroll-contain rounded-t-sheet bg-white px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-3.5 font-grotesk text-ink antialiased outline-none duration-200 animate-in slide-in-from-bottom motion-reduce:animate-none"
        >
          <div className="flex items-center pl-1.5">
            <Dialog.Title className="min-w-0 flex-1 text-t24">{title}</Dialog.Title>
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
      </Dialog.Portal>
    </Dialog.Root>
  );
}
