import { useEffect, useState } from 'react';
import { useTrainingStore, type ExerciseLogInput } from '@/store/useTrainingStore';
import { ReadinessCheckIn, TrainingMaxes } from '@/types/training';
import { isSameCalendarDay } from '@/lib/sameCalendarDay';
import { getCurrentLocation } from '@/lib/programCursor';
import { programRequiresTrainingMaxes } from '@/lib/loadCalc';
import { sessionEnd } from '@/lib/sessionStats';
import { dayLogs } from '@/lib/workoutPlan';
import { BottomNav, type Tab } from '@/components/BottomNav';
import { TrainTab } from '@/components/TrainTab';
import { ProgressTab } from '@/components/ProgressTab';
import { HistoryTab } from '@/components/HistoryTab';
import { PlanTab, type PlanView } from '@/components/PlanTab';
import { Guide } from '@/components/Guide';
import { ReadinessCheck } from '@/components/ReadinessCheck';
import { TrainingMaxesSetup } from '@/components/TrainingMaxesSetup';
import { ActiveWorkout, type SessionStats } from '@/components/ActiveWorkout';
import { SessionBar } from '@/components/SessionBar';
import { TrainBuddy } from '@/components/BuddyOnPill';
import { SessionSummary } from '@/components/SessionSummary';
import { Pill } from '@/components/kit';

type Screen = 'tabs' | 'guide' | 'summary';

interface PendingStart {
  name?: string;
  dayId?: string;
  exercises?: ExerciseLogInput[];
}

const Index = () => {
  const program = useTrainingStore((s) => s.program);
  const trainingMaxes = useTrainingStore((s) => s.trainingMaxes);
  const activeSession = useTrainingStore((s) => s.activeSession);
  const lastReadiness = useTrainingStore((s) => s.lastReadiness);
  const { startSession, setReadiness, cancelSession, advanceProgramCursor } = useTrainingStore.getState();

  const [activeTab, setActiveTab] = useState<Tab>('train');
  const [planView, setPlanView] = useState<PlanView>('week');
  const [screen, setScreen] = useState<Screen>('tabs');
  // A running session covers every screen, unless it is minimised to a bar above
  // the menu. It is saved, so it also comes back after iOS drops the app from memory.
  const [minimized, setMinimized] = useState(false);
  // A session that waits for its check-in.
  const [pending, setPending] = useState<PendingStart | null>(null);
  // Open when set; holds what to fill in beforehand.
  const [maxesSheet, setMaxesSheet] = useState<Partial<TrainingMaxes> | null>(null);
  const [stats, setStats] = useState<SessionStats>({ doneSets: 0, totalSets: 0 });

  // In braces: newer browsers return a promise here, which an effect must not.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, screen]);

  const location = getCurrentLocation(program);
  const needsMaxes = trainingMaxes === null && programRequiresTrainingMaxes(program);
  const editMaxes = () => setMaxesSheet(trainingMaxes ?? {});

  const begin = ({ name, dayId, exercises }: PendingStart, readiness?: ReadinessCheckIn) => {
    startSession(name, dayId, exercises);
    if (readiness) setReadiness(readiness);
    setPending(null);
    setMinimized(false);
  };

  const start = (session: PendingStart) => {
    // One check-in a day: starting again on the same day reuses it.
    if (lastReadiness && isSameCalendarDay(lastReadiness.timestamp, Date.now())) {
      begin(session, lastReadiness.readiness);
    } else {
      setPending(session);
    }
  };

  const startToday = () => {
    if (!location) return;
    if (needsMaxes) {
      editMaxes();
      return;
    }
    const { day, week } = location;
    start({ name: `Week ${week.weekNumber} · ${day.name}`, dayId: day.id, exercises: dayLogs(day) });
  };

  if (screen === 'summary' && activeSession) {
    return (
      <SessionSummary
        session={{ ...activeSession, endTime: sessionEnd(activeSession) }}
        onBack={() => setScreen('tabs')}
        onClose={() => setScreen('tabs')}
        onProgramComplete={(projection) => {
          // SessionSummary has saved the session and restarted the program. The
          // lifter checks the projected maxes before they count.
          setMaxesSheet(projection);
          setScreen('tabs');
        }}
      />
    );
  }

  const restDay = location?.day.exercises.length === 0;

  return (
    <>
      {screen === 'guide' ? (
        <Guide onBack={() => setScreen('tabs')} />
      ) : (
        <>
          {activeTab === 'train' && (
            <TrainTab
              sessionRunning={activeSession !== null}
              onStartEmpty={() => start({})}
              onViewPlan={() => setActiveTab('plan')}
              onOpenGuide={() => setScreen('guide')}
              onSetMaxes={editMaxes}
            />
          )}
          {activeTab === 'plan' && (
            <PlanTab
              view={planView}
              onView={setPlanView}
              onChangeMaxes={editMaxes}
              onRestart={() => {
                setActiveTab('train');
                setMaxesSheet({});
              }}
              onTrain={() => setActiveTab('train')}
            />
          )}
          {activeTab === 'progress' && <ProgressTab />}
          {activeTab === 'history' && <HistoryTab />}

          <BottomNav activeTab={activeTab} onTabChange={setActiveTab}>
            {activeSession ? (
              <SessionBar
                startTime={activeSession.startTime}
                doneSets={stats.doneSets}
                totalSets={stats.totalSets}
                onResume={() => setMinimized(false)}
                withBuddy={minimized}
              />
            ) : activeTab === 'train' && location ? (
              <Pill onClick={restDay ? advanceProgramCursor : startToday} className="relative !min-h-[60px]">
                {restDay ? 'Go to the next day' : 'Start session'}
                <TrainBuddy restDay={restDay} />
              </Pill>
            ) : null}
          </BottomNav>
        </>
      )}

      {/* The session stays mounted while minimised; `invisible` also takes its
          controls out of reach of keyboards and screen readers. */}
      {activeSession && (
        <div
          className={`fixed inset-0 z-[60] flex flex-col bg-white pt-[env(safe-area-inset-top)] transition-[transform,visibility] duration-300 motion-reduce:transition-none ${
            minimized ? 'invisible translate-y-full' : ''
          }`}
        >
          <ActiveWorkout
            onFinish={() => {
              setMinimized(false);
              setScreen('summary');
            }}
            onMinimize={() => setMinimized(true)}
            onDiscard={cancelSession}
            onStatsChange={setStats}
          />
        </div>
      )}

      {pending && (
        <ReadinessCheck
          onSubmit={(readiness) => begin(pending, readiness)}
          onSkip={() => begin(pending)}
          onClose={() => setPending(null)}
        />
      )}
      {maxesSheet && (
        <TrainingMaxesSetup initial={maxesSheet} onSubmit={() => setMaxesSheet(null)} onCancel={() => setMaxesSheet(null)} />
      )}
    </>
  );
};

export default Index;
