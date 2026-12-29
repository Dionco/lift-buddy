import { useEffect, useState } from 'react';
import { dayStart } from '@/lib/sameCalendarDay';

/** The current time in ms, refreshed every second. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Midnight at the start of today. Changes with the date, also in an app that stays open overnight. */
export function useToday(): number {
  const [today, setToday] = useState(() => dayStart(Date.now()));
  useEffect(() => {
    const id = setInterval(() => setToday(dayStart(Date.now())), 1000);
    return () => clearInterval(id);
  }, []);
  return today;
}
