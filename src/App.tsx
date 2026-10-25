import { Loader2, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { IBAuthMark, Signature } from "./components/Brand";
import { Home } from "./components/Home";
import { InstallPrompt } from "./components/InstallPrompt";
import { LockScreen } from "./components/LockScreen";
import { Onboarding } from "./components/Onboarding";
import { Button, Toaster } from "./components/ui";
import { useT } from "./lib/i18n";
import { usePwa } from "./state/pwa";
import { useVault } from "./state/vault";

/** Verrouille le coffre quand l'app reste en arrière-plan plus longtemps que le délai choisi. */
function useAutoLock() {
  const status = useVault((s) => s.status);
  const mode = useVault((s) => s.mode);
  const delay = useVault((s) => s.settings.autoLockSeconds);
  const lock = useVault((s) => s.lock);
  useEffect(() => {
    if (status !== "unlocked" || mode !== "device") return;
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        if (delay === 0) lock();
      } else if (hiddenAt && Date.now() - hiddenAt >= delay * 1000) lock();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [status, mode, delay, lock]);
}

function UpdateBanner() {
  const t = useT();
  const { needRefresh, update } = usePwa();
  if (!needRefresh || !update) return null;
  return (
    <div className="fixed inset-x-0 top-[max(env(safe-area-inset-top),12px)] z-50 flex justify-center px-4">
      <div className="flex animate-sheet-in items-center gap-3 rounded-full bg-white py-1.5 pr-1.5 pl-4 text-sm font-medium text-navy-950 shadow-lg">
        {t.updateReady}
        <Button size="sm" onClick={update}>
          <RefreshCw className="size-4" />
          {t.reload}
        </Button>
      </div>
    </div>
  );
}

export default function App() {
  const status = useVault((s) => s.status);
  const init = useVault((s) => s.init);
  const lang = useVault((s) => s.settings.lang);
  const t = useT();
  useAutoLock();

  useEffect(() => {
    init();
  }, [init]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <>
      {status === "loading" && (
        <div className="flex min-h-[100dvh] items-center justify-center">
          <IBAuthMark className="size-16 animate-pulse rounded-[18px]" />
          <Loader2 className="sr-only" />
        </div>
      )}
      {status === "unsupported" && (
        <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
          <IBAuthMark className="size-16 rounded-[18px]" />
          <p className="text-navy-300">{t.unsupported}</p>
          <Signature />
        </main>
      )}
      {status === "onboarding" && <Onboarding />}
      {status === "locked" && <LockScreen />}
      {status === "unlocked" && <Home />}
      {status !== "loading" && status !== "unsupported" && <InstallPrompt />}
      <UpdateBanner />
      <Toaster />
    </>
  );
}
