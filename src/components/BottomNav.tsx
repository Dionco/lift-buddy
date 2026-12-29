import { ReactNode } from 'react';
import { useTrainingStore } from '@/store/useTrainingStore';

export type Tab = 'train' | 'plan' | 'progress' | 'history';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'train', label: 'Train', icon: 'M2 12h1.5M20.5 12H22M9 12h6M5.5 9v6M8.5 5.5v13M15.5 5.5v13M18.5 9v6' },
  { id: 'plan', label: 'Plan', icon: 'M6.5 5h11a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM3.5 10h17M8 2.8v3.7M16 2.8v3.7' },
  { id: 'progress', label: 'Progress', icon: 'M3 16.5 9 10.5l4 4 8-8' },
  { id: 'history', label: 'History', icon: 'M3.2 12a8.8 8.8 0 1 0 2.9-6.5L3.2 8.2M3.2 3.6v4.6h4.6M12 7.4V12l3.2 2' },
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
