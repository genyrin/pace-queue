import React, { useEffect, useState } from "react";

interface TicketPopupModalProps {
  ticketNumber: string | number;
  isOpen: boolean;
  onClose: () => void;
  autoCloseSeconds?: number;
}

export const TicketPopupModal: React.FC<TicketPopupModalProps> = ({
  ticketNumber,
  isOpen,
  onClose,
  autoCloseSeconds = 5,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(autoCloseSeconds);

  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(autoCloseSeconds);
      return;
    }

    setSecondsLeft(autoCloseSeconds);

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, autoCloseSeconds, onClose]);

  if (!isOpen) return null;

  return (
    <div className="ticket-modal-overlay" onClick={onClose}>
      <div
        className="ticket-modal-wrapper"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Main Ticket Modal */}
        <div className="ticket-modal-card">
          <h2 className="ticket-modal-header">THIS IS YOUR NO:</h2>

          <div className="ticket-modal-number">{ticketNumber || "0"}</div>

          <p className="ticket-modal-instruction">
            PLEASE WAIT FOR YOUR NUMBER TO BE CALLED WHILE IN LINE
          </p>
        </div>

        {/* 5-second auto-close pill */}
        <button type="button" className="ticket-modal-pill" onClick={onClose}>
          {secondsLeft} secs interval automatic close
        </button>
      </div>
    </div>
  );
};
