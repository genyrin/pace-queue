import { useApp } from '../state/store';
import { usePrint } from '../print/PrintHost';
import type { QueueRow } from '../types';

/** The buttons that move one patient through the visit. Used by the help desk and the doctor screen. */
export function EntryActions({ entry }: { entry: QueueRow }) {
  const { recall, startConsult, finish, markNoShow, settings } = useApp();
  const { print } = usePrint();
  return (
    <div className="actions left">
      {entry.status === 'waiting' && (
        <button className="btn btn-primary" onClick={() => void recall(entry.id)}>
          Call now
        </button>
      )}
      {entry.status === 'called' && (
        <>
          <button className="btn btn-primary" onClick={() => void startConsult(entry.id)}>
            Start consultation
          </button>
          <button className="btn" onClick={() => void recall(entry.id)}>
            Call again
          </button>
          <button className="btn btn-quiet" onClick={() => void markNoShow(entry.id)}>
            No-show
          </button>
        </>
      )}
      {entry.status === 'in_consult' && (
        <button className="btn btn-primary" onClick={() => void finish(entry.id)}>
          Finish visit
        </button>
      )}
      <button className="btn btn-quiet" onClick={() => print({ kind: 'ticket', entry, settings })}>
        Reprint ticket
      </button>
    </div>
  );
}
