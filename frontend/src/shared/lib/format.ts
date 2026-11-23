export const uid = (): string => crypto.randomUUID();
export const nowIso = (): string => new Date().toISOString();

export function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const fullName = (p: { first_name: string; last_name: string }): string =>
  `${p.first_name} ${p.last_name}`.trim();

export const maskName = (first: string, last: string): string =>
  `${first} ${last.charAt(0)}.`;

export function ageFrom(birth: string | null): string {
  if (!birth) return '';
  const b = new Date(birth);
  if (Number.isNaN(b.getTime())) return '';
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  const m = n.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < b.getDate())) a--;
  return `${a} y`;
}

export const clock = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

export const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

export const minutesSince = (iso: string): number =>
  Math.floor((Date.now() - new Date(iso).getTime()) / 60000);

export const ticketLabel = (station: string, n: number): string =>
  `${station}-${String(n).padStart(3, '0')}`;
