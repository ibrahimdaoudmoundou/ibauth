import { create } from "zustand";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaState {
  installEvent: InstallPrompt | null;
  needRefresh: boolean;
  update: (() => void) | null;
  install(): Promise<void>;
}

export const usePwa = create<PwaState>((set, get) => ({
  installEvent: null,
  needRefresh: false,
  update: null,
  async install() {
    const ev = get().installEvent;
    if (!ev) return;
    await ev.prompt();
    await ev.userChoice;
    set({ installEvent: null });
  },
}));

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  usePwa.setState({ installEvent: e as InstallPrompt });
});
window.addEventListener("appinstalled", () => usePwa.setState({ installEvent: null }));

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (navigator as any).standalone === true;

export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
