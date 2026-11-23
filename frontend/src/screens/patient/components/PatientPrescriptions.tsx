import { useEffect, useState } from 'react';
import * as repo from '../../../shared/db/repo';
import { useApp } from '../../../shared/state/store';
import { usePrint } from '../../../shared/print/PrintHost';
import { shortDate } from '../../../shared/lib/format';
import type { FullPrescription, Patient } from '../../../shared/types';

/** "My Prescriptions": issued prescriptions, each with a Print button. */
export function PatientPrescriptions({ patient }: { patient: Patient }) {
  const { queue, settings } = useApp();
  const { print } = usePrint();
  const [list, setList] = useState<FullPrescription[]>([]);

  useEffect(() => {
    let off = false;
    void repo.listPrescriptionsForPatient(patient.id).then((all) => {
      if (!off) setList(all.filter((r) => r.status === 'issued'));
    });
    return () => {
      off = true;
    };
  }, [patient.id, queue]);

  return (
    <section>
      <h2 className="pace-h">My Prescriptions</h2>
      {list.length === 0 ? (
        <p className="empty">No prescriptions on record.</p>
      ) : (
        <ul className="history">
          {list.map((rx) => (
            <li key={rx.id}>
              <div>
                <strong>{shortDate(rx.issued_at ?? rx.created_at)}</strong>
                <p className="muted">
                  {rx.items.map((i) => [i.drug, i.strength].filter(Boolean).join(' ')).join(', ') ||
                    rx.plan ||
                    'No medications'}
                </p>
              </div>
              <button className="btn" onClick={() => print({ kind: 'prescription', rx, patient, settings })}>
                Print
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
