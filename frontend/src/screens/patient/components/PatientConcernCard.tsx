import { useState } from "react";
import type { QueueRow } from "../../../shared/types";

interface Props {
  active: QueueRow | null;
  wasNoShow: boolean;
  onSubmit: (text: string) => Promise<void>;
}

/**
 * "What are you feeling as of today?" with Submit concern. Submitting when not yet queued
 * automatically assigns a queue number (by rounds across active doctors) and shows it on the dashboard.
 */
export function PatientConcernCard({ active, wasNoShow, onSubmit }: Props) {
  const [text, setText] = useState(active?.reason ?? "");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const needsQueue = !active;
  const ready = text.trim().length > 0 && !busy;

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await onSubmit(text.trim());
      setSent(true);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not send your concern. Please see the help desk.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card concern">
      <h2 className="pace-h">What are you feeling as of today?</h2>
      {wasNoShow && (
        <p className="alert alert-danger">
          Your earlier ticket was marked as missed. Submitting below gets you a
          new ticket.
        </p>
      )}
      <textarea
        aria-label="What are you feeling as of today?"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSent(false);
        }}
      />
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {sent && !error && (
        <p className="alert alert-ok" role="status">
          {active
            ? "Your concern was sent to your doctor."
            : "Your concern was sent and you are in the queue."}
        </p>
      )}
      <button
        className="pace-btn"
        disabled={!ready}
        onClick={() => void submit()}
      >
        {busy ? "Submitting..." : "Submit concern"}
      </button>
      <p className="muted">
        {needsQueue
          ? "Submitting also gives you a queue number and sends your concern to a doctor. "
          : ""}
        If this is an emergency, tell the help desk now.
      </p>
    </section>
  );
}
