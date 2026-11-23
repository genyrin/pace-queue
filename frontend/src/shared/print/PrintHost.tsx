import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { FullPrescription, Patient, QueueRow, Settings } from '../types';
import { PrescriptionSheet } from './PrescriptionSheet';
import { TicketSlip } from './TicketSlip';
import './print.css';

export type PrintJob =
  | { kind: 'prescription'; rx: FullPrescription; patient: Patient; queueNo?: string; settings: Settings }
  | { kind: 'ticket'; entry: QueueRow; settings: Settings };

interface PrintContextValue {
  print: (job: PrintJob) => void;
}

const PrintContext = createContext<PrintContextValue | null>(null);

export function usePrint(): PrintContextValue {
  const ctx = useContext(PrintContext);
  if (!ctx) throw new Error('usePrint must be used inside <PrintProvider>');
  return ctx;
}

/**
 * Renders the current job into #print-root (hidden on screen, the only thing
 * visible in print) and opens the system print dialog. Works the same in the
 * Tauri webview and in a browser.
 */
export function PrintProvider({ children }: { children: ReactNode }) {
  const [job, setJob] = useState<PrintJob | null>(null);

  useEffect(() => {
    if (!job) return;
    const t = window.setTimeout(() => window.print(), 80);
    return () => window.clearTimeout(t);
  }, [job]);

  const root = typeof document !== 'undefined' ? document.getElementById('print-root') : null;

  return (
    <PrintContext.Provider value={{ print: (j) => setJob({ ...j } as PrintJob) }}>
      {children}
      {root && job
        ? createPortal(
            job.kind === 'prescription' ? (
              <PrescriptionSheet rx={job.rx} patient={job.patient} queueNo={job.queueNo} settings={job.settings} />
            ) : (
              <TicketSlip entry={job.entry} settings={job.settings} />
            ),
            root,
          )
        : null}
    </PrintContext.Provider>
  );
}
