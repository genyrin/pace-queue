import type { QueueRow } from '../types';

export interface QueueStats {
  waiting: number;
  withDoctor: number;
  seen: number;
  noShow: number;
  avgWaitMin: number | null;
  avgConsultMin: number | null;
}

const minutesBetween = (a: string, b: string): number =>
  Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000));

const average = (xs: number[]): number | null =>
  xs.length ? Math.round(xs.reduce((sum, x) => sum + x, 0) / xs.length) : null;

/** Stats for one day of queue rows (all doctors, or one doctor's rows). */
export function queueStats(rows: QueueRow[]): QueueStats {
  const waits = rows
    .filter((r) => r.called_at)
    .map((r) => minutesBetween(r.checked_in_at, r.called_at as string));
  const consults = rows
    .filter((r) => r.status === 'done' && r.called_at && r.completed_at)
    .map((r) => minutesBetween(r.called_at as string, r.completed_at as string));
  return {
    waiting: rows.filter((r) => r.status === 'waiting').length,
    withDoctor: rows.filter((r) => r.status === 'called' || r.status === 'in_consult').length,
    seen: rows.filter((r) => r.status === 'done').length,
    noShow: rows.filter((r) => r.status === 'no_show').length,
    avgWaitMin: average(waits),
    avgConsultMin: average(consults),
  };
}
