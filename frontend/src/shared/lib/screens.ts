import { isTauri } from '../db/client';

export type ScreenId = 'tv' | 'doctor' | 'patient';

export const SCREENS: { id: ScreenId; label: string; title: string; width: number; height: number }[] = [
  { id: 'tv', label: 'Queue TV', title: 'PACE Queue TV', width: 1280, height: 720 },
  { id: 'doctor', label: 'Doctor dashboard', title: 'PACE Doctor dashboard', width: 1360, height: 860 },
  { id: 'patient', label: 'Patient dashboard', title: 'PACE Patient dashboard', width: 1024, height: 768 },
];

/** Opens a screen in its own window (Tauri) or browser tab, so it can sit on another monitor. */
export async function openScreen(id: ScreenId): Promise<void> {
  if (!isTauri()) {
    window.open(`${window.location.pathname}#/${id}`, `pace-${id}`);
    return;
  }
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
  const existing = await WebviewWindow.getByLabel(id);
  if (existing) {
    await existing.setFocus();
    return;
  }
  const meta = SCREENS.find((s) => s.id === id)!;
  new WebviewWindow(id, {
    url: `index.html#/${id}`,
    title: meta.title,
    width: meta.width,
    height: meta.height,
    center: true,
  });
}

export async function toggleFullscreen(): Promise<void> {
  if (isTauri()) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();
    await win.setFullscreen(!(await win.isFullscreen()));
  } else if (document.fullscreenElement) {
    await document.exitFullscreen();
  } else {
    await document.documentElement.requestFullscreen();
  }
}
