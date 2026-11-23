import { useEffect, useRef, useState } from 'react';
import { chime } from '../../shared/lib/notify';
import type { QueueRow } from '../../shared/types';

export interface CallBanner {
  number: number;
  doctor: string;
  room: string;
}

function speak(text: string): void {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* speech is optional */
  }
}

/**
 * Watches the queue for new calls. A call is announced once per call time, so "call again"
 * announces again. Sound stays off until switched on, because the system blocks audio until
 * someone interacts with the screen.
 */
export function useCallAnnouncer(queue: QueueRow[]) {
  const [soundOn, setSoundOn] = useState(false);
  const soundRef = useRef(false);
  const [banner, setBanner] = useState<CallBanner | null>(null);
  const [litDoctorId, setLitDoctorId] = useState<string | null>(null);
  const clearTimer = useRef<number | undefined>(undefined);
  const announced = useRef<Set<string> | null>(null);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    const calls = queue.filter((q) => q.status === 'called' && q.called_at);
    const keys = calls.map((q) => `${q.id}:${q.called_at}`);
    if (announced.current === null) {
      announced.current = new Set(keys); // already called before this screen opened
      return;
    }
    calls.forEach((q, i) => {
      if (announced.current!.has(keys[i])) return;
      announced.current!.add(keys[i]);
      setBanner({ number: q.ticket_no, doctor: q.doctor_name ?? '', room: q.doctor_room ?? '' });
      setLitDoctorId(q.doctor_id);
      window.clearTimeout(clearTimer.current);
      clearTimer.current = window.setTimeout(() => {
        setBanner(null);
        setLitDoctorId(null);
      }, 12000);
      if (soundRef.current) {
        chime();
        speak(`Number ${q.ticket_no}. ${q.doctor_name ?? ''}${q.doctor_room ? `, ${q.doctor_room}` : ''}.`);
      }
    });
  }, [queue]);

  return { banner, litDoctorId, soundOn, toggleSound: () => setSoundOn((v) => !v) };
}
