import clsx from "clsx";
import { ChevronRight, Download, Fingerprint, LockOpen, Share2, Smartphone, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { backupFileName, createBackup, isEncryptedBackup, readBackup, readUriList } from "../lib/backup";
import { errorText, useT } from "../lib/i18n";
import { isDeviceLockAvailable } from "../lib/webauthn";
import { isIos, isStandalone, usePwa } from "../state/pwa";
import { useVault } from "../state/vault";
import { IBAuthMark, Signature } from "./Brand";
import { LangSwitch } from "./LangSwitch";
import { ResetDialog } from "./ResetDialog";
import { Button, ErrorText, Sheet, toast } from "./ui";

type View = "main" | "export" | "import";
declare const __APP_VERSION__: string;

export function Settings({ open, initial, onClose }: { open: boolean; initial: View; onClose: () => void }) {
  const t = useT();
  const [view, setView] = useState<View>(initial);
  useEffect(() => {
    if (open) setView(initial);
  }, [open, initial]);

  const title = view === "export" ? t.exportVault : view === "import" ? t.importVault : t.settings;
  return (
    <Sheet open={open} onClose={onClose} title={title} full>
      {view === "main" && <Main go={setView} />}
      {view === "export" && <ExportView done={() => setView("main")} />}
      {view === "import" && <ImportView done={onClose} />}
    </Sheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-2">
      <h3 className="mb-2 px-1 text-xs font-semibold tracking-wider text-navy-300 uppercase">{title}</h3>
      <div className="divide-y divide-white/8 overflow-hidden rounded-card bg-white/4 ring-1 ring-white/10">{children}</div>
    </section>
  );
}

function Row({ icon: Icon, title, text, onClick, right, danger }: { icon: typeof Upload; title: string; text?: string; onClick?: () => void; right?: ReactNode; danger?: boolean }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={clsx("flex w-full items-center gap-3 px-4 py-3.5 text-left", onClick && "cursor-pointer hover:bg-white/5")}
    >
      <Icon className={clsx("size-5 shrink-0", danger ? "text-danger-300" : "text-teal-300")} />
      <span className="min-w-0 flex-1">
        <span className={clsx("block font-medium", danger ? "text-danger-300" : "text-white")}>{title}</span>
        {text && <span className="mt-0.5 block text-[13px] text-navy-300">{text}</span>}
      </span>
      {right ?? (onClick && <ChevronRight className="size-4.5 text-navy-300" />)}
    </Tag>
  );
}

const LOCK_DELAYS = [0, 30, 60, 300];

function Main({ go }: { go: (v: View) => void }) {
  const t = useT();
  const { mode, prf, settings, changeMode, updateSettings } = useVault();
  const { installEvent, install } = usePwa();
  const [deviceOk, setDeviceOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmNone, setConfirmNone] = useState(false);
  const [reset, setReset] = useState(false);

  useEffect(() => {
    isDeviceLockAvailable().then(setDeviceOk);
  }, []);

  async function switchMode(target: "none" | "device") {
    setBusy(true);
    setError(undefined);
    try {
      await changeMode(target);
      setConfirmNone(false);
    } catch (e) {
      setError(errorText(t, e));
    } finally {
      setBusy(false);
    }
  }

  const lastBackup = settings.lastBackupAt
    ? new Date(settings.lastBackupAt).toLocaleString(settings.lang === "fr" ? "fr-FR" : "en-GB", { dateStyle: "medium", timeStyle: "short" })
    : t.never;

  return (
    <div className="pb-4">
      <Section title={t.security}>
        <Row
          icon={mode === "device" ? Fingerprint : LockOpen}
          title={mode === "device" ? t.modeDevice : t.modeNone}
          text={mode === "device" ? (prf ? t.prfOn : t.prfOff) : t.noneInfo}
        />
        <div className="px-4 py-3">
          {mode === "none" ? (
            <Button className="w-full" onClick={() => switchMode("device")} disabled={busy || !deviceOk}>
              <Fingerprint className="size-4.5" />
              {deviceOk ? t.switchToDevice : t.modeDeviceUnavailable}
            </Button>
          ) : confirmNone ? (
            <div>
              <p className="text-sm text-navy-300">{t.switchNoneConfirm}</p>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => setConfirmNone(false)}>
                  {t.cancel}
                </Button>
                <Button variant="danger" size="sm" className="flex-1" onClick={() => switchMode("none")} disabled={busy}>
                  {t.switchToNone}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="secondary" className="w-full" onClick={() => setConfirmNone(true)}>
              {t.switchToNone}
            </Button>
          )}
          <ErrorText>{error}</ErrorText>
        </div>
        {mode === "device" && (
          <div className="px-4 py-3.5">
            <p className="font-medium">{t.autoLock}</p>
            <p className="text-[13px] text-navy-300">{t.autoLockText}</p>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {LOCK_DELAYS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => updateSettings({ autoLockSeconds: s })}
                  className={clsx(
                    "h-9 cursor-pointer rounded-full text-[13px] font-medium ring-1 transition-colors",
                    settings.autoLockSeconds === s ? "bg-teal text-white ring-teal" : "text-navy-300 ring-white/12 hover:text-white",
                  )}
                >
                  {s === 0 ? t.immediately : s < 60 ? t.seconds(s) : t.minutes(s / 60)}
                </button>
              ))}
            </div>
          </div>
        )}
      </Section>

      <Section title={t.backup}>
        <Row icon={Download} title={t.exportVault} text={`${t.lastBackup} : ${lastBackup}`} onClick={() => go("export")} />
        <Row icon={Upload} title={t.importVault} text={t.importText} onClick={() => go("import")} />
      </Section>

      <Section title={t.language}>
        <div className="flex items-center justify-between px-4 py-3">
          <span className="font-medium">Français / English</span>
          <LangSwitch />
        </div>
      </Section>

      {!isStandalone() && (installEvent || isIos()) && (
        <Section title={t.install}>
          {installEvent ? (
            <Row icon={Smartphone} title={t.install} onClick={install} />
          ) : (
            <Row icon={Smartphone} title={t.install} text={t.installIos} />
          )}
        </Section>
      )}

      <Section title={t.about}>
        <div className="px-4 py-4">
          <div className="flex items-center gap-3">
            <IBAuthMark className="size-11 rounded-[12px]" />
            <div>
              <p className="font-display font-bold">
                IB<span className="text-teal-300">Auth</span>
              </p>
              <p className="text-[13px] text-navy-300">
                {t.version} {__APP_VERSION__}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm text-navy-300">{t.aboutText}</p>
          <Signature className="mt-4" />
        </div>
      </Section>

      <Section title={t.danger}>
        <Row icon={Trash2} title={t.resetApp} text={t.resetText} onClick={() => setReset(true)} danger />
      </Section>
      <ResetDialog open={reset} onClose={() => setReset(false)} />
    </div>
  );
}

function ExportView({ done }: { done: () => void }) {
  const t = useT();
  const entries = useVault((s) => s.entries);
  const updateSettings = useVault((s) => s.updateSettings);
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [file, setFile] = useState<File | null>(null);

  async function build(): Promise<File | null> {
    if (pass.length < 10) return setError(t.passphraseShort), null;
    if (pass !== pass2) return setError(t.passphraseMismatch), null;
    setBusy(true);
    setError(undefined);
    try {
      const backup = await createBackup(entries, pass);
      const f = new File([JSON.stringify(backup, null, 2)], backupFileName(), { type: "application/json" });
      setFile(f);
      return f;
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const f = file ?? (await build());
    if (!f) return;
    const url = URL.createObjectURL(f);
    const a = document.createElement("a");
    a.href = url;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    await updateSettings({ lastBackupAt: Date.now() });
    toast(t.exported);
    done();
  }

  async function share() {
    const f = file ?? (await build());
    if (!f) return;
    try {
      await navigator.share({ files: [f], title: "IBAuth" });
      await updateSettings({ lastBackupAt: Date.now() });
      toast(t.exported);
      done();
    } catch {
      /* partage annulé */
    }
  }

  const canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [new File(["x"], "x.ibauth", { type: "application/json" })] });

  return (
    <form className="space-y-4 pb-4" onSubmit={(e) => (e.preventDefault(), download())}>
      <p className="text-sm text-navy-300">{t.exportText}</p>
      <div>
        <label className="label" htmlFor="ex-pass">{t.passphrase}</label>
        <input id="ex-pass" type="password" className="field" value={pass} onChange={(e) => (setPass(e.target.value), setFile(null))} autoComplete="new-password" />
      </div>
      <div>
        <label className="label" htmlFor="ex-pass2">{t.passphraseConfirm}</label>
        <input id="ex-pass2" type="password" className="field" value={pass2} onChange={(e) => (setPass2(e.target.value), setFile(null))} autoComplete="new-password" />
      </div>
      <p className="text-[13px] text-amber">{t.passphraseHelp}</p>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy || !pass || entries.length === 0}>
        <Download className="size-5" />
        {busy ? t.exporting : t.exportBtn}
      </Button>
      {canShare && (
        <Button variant="secondary" className="w-full" onClick={share} disabled={busy || !pass || entries.length === 0}>
          <Share2 className="size-4.5" />
          {t.shareBtn}
        </Button>
      )}
    </form>
  );
}

function ImportView({ done }: { done: () => void }) {
  const t = useT();
  const addEntries = useVault((s) => s.addEntries);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function finish(list: Awaited<ReturnType<typeof readBackup>>) {
    if (list.length === 0) return setError(t.nothingToImport);
    const { added, skipped } = await addEntries(list);
    toast([added ? t.addedN(added) : "", skipped ? t.skippedN(skipped) : ""].filter(Boolean).join(" · "));
    done();
  }

  async function onFile(f?: File) {
    if (!f) return;
    setError(undefined);
    if (f.size > 5_000_000) return setError(t.err_invalid_file);
    const content = await f.text();
    setName(f.name);
    if (isEncryptedBackup(content)) setText(content);
    else await finish(readUriList(content));
  }

  async function decrypt() {
    if (!text) return;
    setBusy(true);
    setError(undefined);
    try {
      await finish(await readBackup(text, pass));
    } catch (e) {
      setError(errorText(t, e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 pb-4">
      <p className="text-sm text-navy-300">{t.importText}</p>
      <input ref={input} type="file" accept=".ibauth,.json,.txt,application/json,text/plain" className="hidden" onChange={(e) => (onFile(e.target.files?.[0]), (e.target.value = ""))} />
      <Button variant="secondary" size="lg" className="w-full" onClick={() => input.current?.click()}>
        <Upload className="size-5" />
        {name || t.chooseFile}
      </Button>
      {text && (
        <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), decrypt())}>
          <div>
            <label className="label" htmlFor="im-pass">{t.passphrase}</label>
            <input id="im-pass" type="password" className="field" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" autoFocus />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !pass}>
            {busy ? t.importing : t.decrypt}
          </Button>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
