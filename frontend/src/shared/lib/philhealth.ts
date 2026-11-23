/** PhilHealth Identification Number (PIN): 12 digits, usually written NN-NNNNNNNNN-N. */

export const digitsOnly = (s: string): string => s.replace(/\D/g, '');

export const isValidPin = (s: string): boolean => digitsOnly(s).length === 12;

export function formatPin(s: string): string {
  const d = digitsOnly(s);
  return d.length === 12 ? `${d.slice(0, 2)}-${d.slice(2, 11)}-${d.slice(11)}` : d;
}

/** Shows only the last four digits, for screens other people may see. */
export function maskPin(s: string | null): string {
  if (!s) return 'Not on file';
  const d = digitsOnly(s);
  return `\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022${d.slice(-4)}`;
}

/** Lower-case, trimmed, single spaces: "  Ana  MARIE " matches "ana marie". */
export const normalizeName = (s: string): string => s.trim().replace(/\s+/g, ' ').toLowerCase();
