import { useState } from "react";
import { useT } from "../lib/i18n";
import { useVault } from "../state/vault";
import { Button, Sheet } from "./ui";

export function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const reset = useVault((s) => s.reset);
  const [word, setWord] = useState("");
  const ok = word.trim().toUpperCase() === t.resetWord;
  return (
    <Sheet open={open} onClose={onClose} title={t.resetApp}>
      <p className="text-sm text-navy-300">{t.resetText}</p>
      <label className="label mt-5" htmlFor="reset-word">
        {t.resetConfirm}
      </label>
      <input id="reset-word" className="field" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoCapitalize="characters" />
      <div className="mt-5 flex gap-3 pb-2">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          {t.cancel}
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          disabled={!ok}
          onClick={async () => {
            await reset();
            setWord("");
            onClose();
          }}
        >
          {t.resetApp}
        </Button>
      </div>
    </Sheet>
  );
}
