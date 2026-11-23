import { useEffect, useState } from 'react';
import { useApp } from '../../../shared/state/store';
import { isTauri } from '../../../shared/db/client';

export function HelpDeskSettings() {
  const { settings, saveSettings, push } = useApp();
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);

  useEffect(() => setForm(settings), [settings]);

  const set = (key: string, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setSaved(false);
  };

  return (
    <div className="card settings">
      <header className="card-head">
        <h1>Settings</h1>
        <span className="muted">{isTauri() ? 'Storage: SQLite file on this computer' : 'Storage: browser preview database'}</span>
      </header>

      <div className="grid-2">
        <label>
          Clinic name
          <input value={form.clinic_name ?? ''} onChange={(e) => set('clinic_name', e.target.value)} />
        </label>
        <label>
          Address (printed on prescriptions)
          <input value={form.clinic_address ?? ''} onChange={(e) => set('clinic_address', e.target.value)} />
        </label>
        <label>
          Default prescriber
          <input value={form.prescriber ?? ''} onChange={(e) => set('prescriber', e.target.value)} />
        </label>
        <label>
          Alert when someone waits longer than (minutes, 0 to turn off)
          <input
            type="number"
            min={0}
            value={form.wait_alert_minutes ?? '30'}
            onChange={(e) => set('wait_alert_minutes', e.target.value)}
          />
        </label>
      </div>

      <label className="check">
        <input type="checkbox" checked={form.sound !== 'off'} onChange={(e) => set('sound', e.target.checked ? 'on' : 'off')} />
        Play a chime when a patient is called or an urgent patient arrives
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={form.native_notifications !== 'off'}
          onChange={(e) => set('native_notifications', e.target.checked ? 'on' : 'off')}
        />
        Show desktop notifications
      </label>

      <div className="actions left">
        <button
          className="btn btn-primary"
          onClick={async () => {
            await saveSettings(form);
            setSaved(true);
          }}
        >
          Save settings
        </button>
        <button
          className="btn"
          onClick={() =>
            void push({ kind: 'system', title: 'Test notification', body: 'Notifications are working.', native: true, sound: true })
          }
        >
          Send test notification
        </button>
        {saved && <span className="hint">Saved.</span>}
      </div>
    </div>
  );
}
