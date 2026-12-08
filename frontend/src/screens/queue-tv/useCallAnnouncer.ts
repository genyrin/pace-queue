import { useEffect, useRef, useState } from "react";
import { chime } from "../../shared/lib/notify";
import type { QueueRow } from "../../shared/types";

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
    const calls = queue.filter((q) => q.status === "called" && q.called_at);
    const keys = calls.map((q) => `${q.id}:${q.called_at}`);
    if (announced.current === null) {
      announced.current = new Set(keys); // already called before this screen opened
      return;
    }
    calls.forEach((q, i) => {
      if (announced.current!.has(keys[i])) return;
      announced.current!.add(keys[i]);
      setBanner({
        number: q.ticket_no,
        doctor: q.doctor_name ?? "",
        room: q.doctor_room ?? "",
      });
      setLitDoctorId(q.doctor_id);
      window.clearTimeout(clearTimer.current);
      clearTimer.current = window.setTimeout(() => {
        setBanner(null);
        setLitDoctorId(null);
      }, 12000);

      if (soundRef.current) {
        chime();

        // 3-digit padded number, e.g. "001"
        const formattedNo = String(q.ticket_no).padStart(3, "0");

        // Ensure "Dr." prefix is present
        const docName = q.doctor_name
          ? q.doctor_name.toLowerCase().startsWith("dr")
            ? q.doctor_name
            : `Dr. ${q.doctor_name}`
          : "the doctor";

        const roomPart = q.doctor_room ? ` in ${q.doctor_room}` : "";

        // Speaks: "Number 001 to Dr. Gen, please proceed" (or with room: "...to Dr. Gen in Room 1, please proceed")
        speak(
          `Number ${formattedNo} to ${docName}${roomPart}, please proceed.`,
        );
      }
    });
  }, [queue]);

  return {
    banner,
    litDoctorId,
    soundOn,
    toggleSound: () => setSoundOn((v) => !v),
  };
}
