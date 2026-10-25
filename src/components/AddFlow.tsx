import clsx from "clsx";
import { ChevronDown, ImageUp, KeyRound, Link2, ScanLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isValidBase32, normalizeBase32 } from "../lib/base32";
import { errorText, useT } from "../lib/i18n";
import { decodeImageFile, entriesFromText } from "../lib/qr";
import type { Algorithm, NewEntry, OtpType } from "../lib/types";
import { useVault } from "../state/vault";
import { Scanner } from "./Scanner";
import { Button, ErrorText, Sheet, toast } from "./ui";

type View = "menu" | "scan" | "manual" | "link" | "confirm";

export function AddFlow({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const addEntries = useVault((s) => s.addEntries);
  const [view, setView] = useState<View>("menu");
  const [pending, setPending] = useState<NewEntry[]>([]);
  const [error, setError] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setView("menu");
      setPending([]);
      setError(undefined);
    }
  }, [open]);

  function handleText(text: string) {
    try {
      setPending(entriesFromText(text));
      setError(undefined);
      setView("confirm");
    } catch (e) {
      setError(errorText(t, e));
      setView("menu");
    }
  }

  async function handleImage(file?: File) {
    if (!file) return;
    setError(undefined);
    try {
      const text = await decodeImageFile(file);
      if (!text) setError(t.noQrFound);
      else handleText(text);
    } catch {
      setError(t.noQrFound);
    }
  }

  async function commit(list: NewEntry[]) {
    const { added, skipped } = await addEntries(list);
    toast([added ? t.addedN(added) : "", skipped ? t.skippedN(skipped) : ""].filter(Boolean).join(" · "));
    onClose();
  }

  const titles: Record<View, string> = {
    menu: t.addAccount,
    scan: t.scanQr,
    manual: t.manual,
    link: t.pasteLink,
    confirm: t.confirmAdd,
  };

  const options = [
    { icon: ScanLine, title: t.scanQr, text: t.scanQrText, onClick: () => (setError(undefined), setView("scan")), main: true },
    { icon: ImageUp, title: t.fromImage, text: t.fromImageText, onClick: () => fileInput.current?.click() },
    { icon: KeyRound, title: t.manual, text: t.manualText, onClick: () => setView("manual") },
    { icon: Link2, title: t.pasteLink, text: t.pasteLinkText, onClick: () => setView("link") },
  ];

  return (
    <Sheet open={open} onClose={onClose} title={titles[view]}>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleImage(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {view === "menu" && (
        <div className="grid grid-cols-2 gap-2.5 pb-2">
          {options.map((o) => (
            <button
              key={o.title}
              type="button"
              onClick={o.onClick}
              className={clsx(
                "flex cursor-pointer flex-col items-start gap-3 rounded-card p-4 text-left ring-1 transition-colors",
                o.main ? "col-span-2 flex-row items-center bg-teal text-white ring-teal hover:bg-teal-600" : "bg-white/4 ring-white/10 hover:bg-white/8",
              )}
            >
              <span className={clsx("flex size-10 items-center justify-center rounded-tile", o.main ? "bg-white/15" : "bg-teal/15 text-teal-300")}>
                <o.icon className="size-5" />
              </span>
              <span>
                <span className="block font-display font-semibold">{o.title}</span>
                <span className={clsx("block text-[13px]", o.main ? "text-white/80" : "text-navy-300")}>{o.text}</span>
              </span>
            </button>
          ))}
          <div className="col-span-2">
            <ErrorText>{error}</ErrorText>
          </div>
        </div>
      )}

      {view === "scan" && (
        <div className="pb-3">
          <Scanner onResult={handleText} onError={(m) => (setError(m), setView("menu"))} />
          <Button variant="ghost" className="mt-3 w-full" onClick={() => fileInput.current?.click()}>
            <ImageUp className="size-4.5" />
            {t.fromImage}
          </Button>
        </div>
      )}

      {view === "manual" && <ManualForm onSubmit={(e) => commit([e])} />}

      {view === "link" && <LinkForm onSubmit={handleText} />}

      {view === "confirm" && (
        <div className="pb-2">
          <ul className="divide-y divide-white/8 rounded-card bg-white/4 ring-1 ring-white/10">
            {pending.map((e, i) => (
              <li key={i} className="px-4 py-3">
                <p className="font-display font-semibold text-white">{e.issuer || e.label}</p>
                <p className="text-sm text-navy-300">
                  {e.issuer ? e.label : ""} {e.type === "hotp" ? "· HOTP" : ""} {e.algorithm !== "SHA1" ? `· ${e.algorithm}` : ""}{" "}
                  {e.digits !== 6 ? `· ${e.digits}` : ""}
                </p>
              </li>
            ))}
          </ul>
          <Button size="lg" className="mt-4 w-full" onClick={() => commit(pending)}>
            {t.addN(pending.length)}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

function LinkForm({ onSubmit }: { onSubmit: (text: string) => void }) {
  const t = useT();
  const [text, setText] = useState("");
  return (
    <form
      className="pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(text);
      }}
    >
      <textarea
        className="field h-28 resize-none py-3 font-mono text-sm"
        placeholder={t.linkPh}
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        autoFocus
      />
      <Button type="submit" className="mt-4 w-full" disabled={!text.trim()}>
        {t.add}
      </Button>
    </form>
  );
}

function ManualForm({ onSubmit }: { onSubmit: (e: NewEntry) => void }) {
  const t = useT();
  const [issuer, setIssuer] = useState("");
  const [label, setLabel] = useState("");
  const [secret, setSecret] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [type, setType] = useState<OtpType>("totp");
  const [algorithm, setAlgorithm] = useState<Algorithm>("SHA1");
  const [digits, setDigits] = useState(6);
  const [period, setPeriod] = useState(30);
  const [counter, setCounter] = useState(0);
  const [error, setError] = useState<string>();

  return (
    <form
      className="space-y-4 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!isValidBase32(secret)) return setError(t.err_invalid_secret);
        if (type === "totp" && !(period >= 1 && period <= 600)) return setError(t.err_invalid_period);
        onSubmit({
          type,
          issuer: issuer.trim(),
          label: label.trim(),
          secret: normalizeBase32(secret),
          algorithm,
          digits,
          period: type === "totp" ? period : 30,
          counter: type === "hotp" ? Math.max(0, counter) : 0,
        });
      }}
    >
      <div>
        <label className="label" htmlFor="m-issuer">{t.issuer}</label>
        <input id="m-issuer" className="field" placeholder={t.issuerPh} value={issuer} onChange={(e) => setIssuer(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="m-label">{t.account}</label>
        <input id="m-label" className="field" placeholder={t.accountPh} value={label} onChange={(e) => setLabel(e.target.value)} autoCapitalize="off" />
      </div>
      <div>
        <label className="label" htmlFor="m-secret">{t.secret}</label>
        <input
          id="m-secret"
          className="field font-mono tracking-wider uppercase"
          placeholder={t.secretPh}
          value={secret}
          onChange={(e) => (setSecret(e.target.value), setError(undefined))}
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      <button type="button" onClick={() => setAdvanced(!advanced)} className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-teal-300">
        <ChevronDown className={clsx("size-4 transition-transform", advanced && "rotate-180")} />
        {t.advanced}
      </button>

      {advanced && (
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="label" htmlFor="m-type">{t.type}</label>
            <select id="m-type" className="field" value={type} onChange={(e) => setType(e.target.value as OtpType)}>
              <option value="totp">{t.totpLabel}</option>
              <option value="hotp">{t.hotpLabel}</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="m-algo">{t.algorithm}</label>
            <select id="m-algo" className="field" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as Algorithm)}>
              <option>SHA1</option>
              <option>SHA256</option>
              <option>SHA512</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="m-digits">{t.digits}</label>
            <select id="m-digits" className="field" value={digits} onChange={(e) => setDigits(Number(e.target.value))}>
              <option value={6}>6</option>
              <option value={8}>8</option>
            </select>
          </div>
          {type === "totp" ? (
            <div className="col-span-2">
              <label className="label" htmlFor="m-period">{t.period}</label>
              <input id="m-period" type="number" inputMode="numeric" min={1} max={600} className="field" value={period} onChange={(e) => setPeriod(Number(e.target.value))} />
            </div>
          ) : (
            <div className="col-span-2">
              <label className="label" htmlFor="m-counter">{t.counter}</label>
              <input id="m-counter" type="number" inputMode="numeric" min={0} className="field" value={counter} onChange={(e) => setCounter(Number(e.target.value))} />
            </div>
          )}
        </div>
      )}

      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={!secret.trim() || (!issuer.trim() && !label.trim())}>
        {t.add}
      </Button>
    </form>
  );
}
