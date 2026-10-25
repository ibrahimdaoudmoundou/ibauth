import { Fingerprint } from "lucide-react";
import { useEffect, useState } from "react";
import { errorText, useT } from "../lib/i18n";
import { useVault } from "../state/vault";
import { IBAuthMark, Signature } from "./Brand";
import { ResetDialog } from "./ResetDialog";
import { Button, ErrorText, useToast } from "./ui";

export function LockScreen() {
  const t = useT();
  const unlock = useVault((s) => s.unlock);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [reset, setReset] = useState(false);
  useEffect(() => useToast.setState({ message: null }), []);

  async function go() {
    setBusy(true);
    setError(undefined);
    try {
      await unlock();
    } catch (e) {
      setError(errorText(t, e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="safe-top safe-bottom bg-grid-dark mx-auto flex min-h-[100dvh] max-w-md flex-col items-center px-5 text-center">
      <div className="flex flex-1 flex-col items-center justify-center">
        <IBAuthMark className="size-20 rounded-[22px] ring-1 ring-white/15" />
        <h1 className="mt-7 text-2xl font-bold">{t.locked}</h1>
        <p className="mt-2 max-w-xs text-navy-300">{t.lockedText}</p>
        <Button size="lg" className="mt-8 min-w-56" onClick={go} disabled={busy} autoFocus>
          <Fingerprint className="size-5" />
          {t.unlock}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
      <button type="button" onClick={() => setReset(true)} className="mb-5 cursor-pointer text-sm text-navy-300 underline-offset-4 hover:text-white hover:underline">
        {t.forgotAccess}
      </button>
      <Signature />
      <ResetDialog open={reset} onClose={() => setReset(false)} />
    </main>
  );
}
