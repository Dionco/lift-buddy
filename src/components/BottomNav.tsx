import { ReactNode } from 'react';
import { useTrainingStore } from '@/store/useTrainingStore';

export type Tab = 'train' | 'progress' | 'history' | 'guide';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'train', label: 'Train', icon: 'M2 12h1.5M20.5 12H22M9 12h6M5.5 9v6M8.5 5.5v13M15.5 5.5v13M18.5 9v6' },
  { id: 'progress', label: 'Progress', icon: 'M3 16.5 9 10.5l4 4 8-8' },
  { id: 'history', label: 'History', icon: 'M6.5 5h11a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM3.5 10h17M8 2.8v3.7M16 2.8v3.7' },
  { id: 'guide', label: 'Guide', icon: 'M3.5 5.5c2.8-1 5.9-.8 8.5.8 2.6-1.6 5.7-1.8 8.5-.8V19c-2.8-1-5.9-.8-8.5.8-2.6-1.6-5.7-1.8-8.5-.8zM12 6.3v13.5' },
];

interface BottomNavProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  /** The screen's main action, right above the menu. */
  children?: ReactNode;
}

export function BottomNav({ activeTab, onTabChange, children }: BottomNavProps) {
  const showBuddy = useTrainingStore((s) => s.showBuddy);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50">
      <div className="h-5 bg-gradient-to-b from-white/0 to-white" />
      {/* The same ground as under the rest bar: it catches taps, and has room for the buddy's head. */}
      <div className={`pointer-events-auto bg-white pb-[max(12px,calc(env(safe-area-inset-bottom)-8px))] ${children && showBuddy ? 'pt-10' : 'pt-3'}`}>
        <div className="mx-auto flex max-w-[480px] flex-col gap-2.5 px-3">
          {children}
          <nav aria-label="Main" className="flex h-[68px] items-center rounded-[34px] bg-box p-1.5">
            {TABS.map(({ id, label, icon }) => {
              const on = id === activeTab;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onClick={() => onTabChange(id)}
                  className={`flex h-14 min-w-0 flex-1 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-[28px] text-t14 !leading-tight max-[359px]:text-[0.8125rem] ${
                    on ? 'bg-white font-strong text-clay' : 'text-soft active:bg-track'
                  }`}
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={icon} />
                  </svg>
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
