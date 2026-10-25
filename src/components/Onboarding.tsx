import clsx from "clsx";
import { Fingerprint, LockOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { errorText, useT } from "../lib/i18n";
import { isDeviceLockAvailable } from "../lib/webauthn";
import { useVault, type Mode } from "../state/vault";
import { IBAuthLogo, Signature } from "./Brand";
import { Button, ErrorText } from "./ui";
import { LangSwitch } from "./LangSwitch";
import { InstallButton } from "./InstallPrompt";

export function Onboarding() {
  const t = useT();
  const setup = useVault((s) => s.setup);
  const [deviceOk, setDeviceOk] = useState<boolean | null>(null);
  const [mode, setMode] = useState<Mode>("device");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    isDeviceLockAvailable().then((ok) => {
      setDeviceOk(ok);
      if (!ok) setMode("none");
    });
  }, []);

  async function start() {
    setBusy(true);
    setError(undefined);
    try {
      await setup(mode);
    } catch (e) {
      setError(errorText(t, e));
    } finally {
      setBusy(false);
    }
  }

  const options: { id: Mode; icon: typeof Fingerprint; title: string; text: string; disabled?: boolean }[] = [
    {
      id: "device",
      icon: Fingerprint,
      title: t.modeDevice,
      text: deviceOk === false ? t.modeDeviceUnavailable : t.modeDeviceText,
      disabled: deviceOk === false,
    },
    { id: "none", icon: LockOpen, title: t.modeNone, text: t.modeNoneText },
  ];

  return (
    <main className="safe-top safe-bottom bg-grid-dark mx-auto flex min-h-[100dvh] max-w-md flex-col px-5">
      <div className="flex items-center justify-end gap-2 pt-3">
        <InstallButton />
        <LangSwitch />
      </div>
      <div className="mt-8">
        <IBAuthLogo size="lg" />
        <h1 className="mt-8 text-[1.9rem] leading-tight font-bold">{t.welcome}</h1>
        <p className="mt-3 text-navy-300">{t.welcomeText}</p>
      </div>

      <div className="mt-8 space-y-3" role="radiogroup">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={mode === o.id}
            disabled={o.disabled}
            onClick={() => setMode(o.id)}
            className={clsx(
              "flex w-full cursor-pointer items-start gap-3.5 rounded-card p-4 text-left ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              mode === o.id ? "bg-teal/12 ring-2 ring-teal-300" : "bg-navy-900 ring-white/10 hover:ring-white/25",
            )}
          >
            <span
              className={clsx(
                "flex size-11 shrink-0 items-center justify-center rounded-tile",
                mode === o.id ? "bg-teal text-white" : "bg-white/8 text-navy-300",
              )}
            >
              <o.icon className="size-5.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-display font-semibold text-white">
                {o.title}
                {o.id === "device" && !o.disabled && (
                  <span className="rounded-full bg-amber/15 px-2 py-0.5 font-sans text-[11px] font-medium text-amber">
                    {t.recommended}
                  </span>
                )}
              </span>
              <span className="mt-1 block text-sm text-navy-300">{o.text}</span>
            </span>
          </button>
        ))}
      </div>

      <Button size="lg" className="mt-7 w-full" onClick={start} disabled={busy || deviceOk === null}>
        {t.start}
      </Button>
      <ErrorText>{error}</ErrorText>

      <div className="mt-auto flex justify-center pt-10">
        <Signature />
      </div>
    </main>
  );
}
