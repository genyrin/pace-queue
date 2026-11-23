import { useState } from 'react';
import './shared-components.css';
import { useApp } from '../state/store';
import { clock } from '../lib/format';

export function NotificationBell() {
  const { notifications, unread, markNotificationsRead } = useApp();
  const [open, setOpen] = useState(false);

  return (
    <div className="bell">
      <button
        className="btn btn-quiet"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
      >
        Notifications{unread > 0 && <span className="badge">{unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <strong>Recent activity</strong>
            <button className="btn btn-quiet btn-sm" onClick={() => void markNotificationsRead()}>
              Mark all read
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="empty">Nothing yet. Calls, urgent check-ins and long waits show up here.</p>
          ) : (
            <ul>
              {notifications.map((n) => (
                <li key={n.id} className={n.read ? '' : 'unread'} data-kind={n.kind}>
                  <span className="bell-time">{clock(n.created_at)}</span>
                  <div>
                    <strong>{n.title}</strong>
                    {n.body && <p>{n.body}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
