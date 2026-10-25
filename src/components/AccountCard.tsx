import clsx from "clsx";
import { MoreVertical, Pencil, RotateCw, Trash2 } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { useT } from "../lib/i18n";
import { codeFor, formatCode, secondsLeft } from "../lib/otp";
import type { OtpEntry } from "../lib/types";
import { useVault } from "../state/vault";
import { Button, IconButton, Sheet, toast } from "./ui";

const AVATAR = ["bg-teal", "bg-navy-600", "bg-amber text-navy-950", "bg-teal-600", "bg-[#7c5cbf]", "bg-[#c2410c]"];
function avatarClass(name: string) {
  let h = 0;
  for (const c of name.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR[h % AVATAR.length];
}

function Ring({ left, period }: { left: number; period: number }) {
  const r = 10;
  const c = 2 * Math.PI * r;
  const urgent = left <= 5;
  return (
    <span className="relative inline-flex size-9 items-center justify-center" aria-label={`${left} s`}>
      <svg viewBox="0 0 24 24" className="absolute inset-0 -rotate-90">
        <circle cx="12" cy="12" r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="2.4" />
        <circle
          cx="12"
          cy="12"
          r={r}
          fill="none"
          stroke={urgent ? "#F5A623" : "#4fd1c0"}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left / period)}
          style={{ transition: "stroke-dashoffset 1s linear" }}
        />
      </svg>
      <span className={clsx("text-[11px] font-semibold tabular-nums", urgent ? "text-amber" : "text-navy-300")}>{left}</span>
    </span>
  );
}

export const AccountCard = memo(function AccountCard({ entry, now }: { entry: OtpEntry; now: number }) {
  const t = useT();
  const nextHotp = useVault((s) => s.nextHotp);
  const [code, setCode] = useState("");
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isTotp = entry.type === "totp";
  const step = isTotp ? Math.floor(now / 1000 / entry.period) : entry.counter;
  const left = isTotp ? secondsLeft(entry.period, now) : 0;

  useEffect(() => {
    let alive = true;
    codeFor(entry, step * entry.period * 1000).then((c) => alive && setCode(c));
    return () => {
      alive = false;
    };
  }, [entry, step]);

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast(t.copied);
      navigator.vibrate?.(15);
    } catch {
      /* presse-papiers indisponible */
    }
  }

  const name = entry.issuer || entry.label || "?";

  return (
    <li className="relative">
      <div className="flex items-center gap-3 rounded-card bg-navy-900/90 p-3.5 pr-2 ring-1 ring-white/8">
        <span
          className={clsx(
            "flex size-11 shrink-0 items-center justify-center rounded-tile font-display text-lg font-bold text-white",
            avatarClass(name),
          )}
          aria-hidden
        >
          {name.trim().charAt(0).toUpperCase()}
        </span>
        <button type="button" onClick={copy} className="min-w-0 flex-1 cursor-pointer text-left" aria-label={`${t.tapToCopy} : ${name}`}>
          <span className="block truncate text-sm font-medium text-navy-300">
            <span className="font-display font-semibold text-white">{entry.issuer || entry.label}</span>
            {entry.issuer && entry.label ? <span> · {entry.label}</span> : null}
          </span>
          <span
            className={clsx(
              "mt-0.5 block font-display text-[1.85rem] leading-tight font-semibold tracking-wide tabular-nums",
              isTotp && left <= 5 ? "text-amber" : "text-teal-300",
            )}
          >
            {code ? formatCode(code) : "··· ···"}
          </span>
        </button>
        {isTotp ? (
          <Ring left={left} period={entry.period} />
        ) : (
          <IconButton label={t.nextCode} onClick={() => nextHotp(entry.id)}>
            <RotateCw className="size-5" />
          </IconButton>
        )}
        <IconButton label={t.edit} onClick={() => setMenu(true)}>
          <MoreVertical className="size-5" />
        </IconButton>
      </div>

      <Sheet open={menu} onClose={() => setMenu(false)} title={name}>
        <div className="space-y-1 pb-2">
          <MenuItem icon={Pencil} onClick={() => (setMenu(false), setEditing(true))}>
            {t.edit}
          </MenuItem>
          <MenuItem icon={Trash2} danger onClick={() => (setMenu(false), setDeleting(true))}>
            {t.delete}
          </MenuItem>
        </div>
      </Sheet>
      <EditSheet entry={entry} open={editing} onClose={() => setEditing(false)} />
      <DeleteSheet entry={entry} open={deleting} onClose={() => setDeleting(false)} />
    </li>
  );
});

function MenuItem({ icon: Icon, children, onClick, danger }: { icon: typeof Pencil; children: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "flex h-13 w-full cursor-pointer items-center gap-3 rounded-tile px-3 text-left font-medium hover:bg-white/6",
        danger ? "text-danger-300" : "text-white",
      )}
    >
      <Icon className="size-5" />
      {children}
    </button>
  );
}

function EditSheet({ entry, open, onClose }: { entry: OtpEntry; open: boolean; onClose: () => void }) {
  const t = useT();
  const update = useVault((s) => s.updateEntry);
  const [issuer, setIssuer] = useState(entry.issuer);
  const [label, setLabel] = useState(entry.label);
  useEffect(() => {
    if (open) {
      setIssuer(entry.issuer);
      setLabel(entry.label);
    }
  }, [open, entry]);
  return (
    <Sheet open={open} onClose={onClose} title={t.edit}>
      <form
        className="space-y-4 pb-2"
        onSubmit={async (e) => {
          e.preventDefault();
          await update(entry.id, { issuer: issuer.trim(), label: label.trim() });
          onClose();
        }}
      >
        <div>
          <label className="label" htmlFor="ed-issuer">{t.issuer}</label>
          <input id="ed-issuer" className="field" value={issuer} onChange={(e) => setIssuer(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="ed-label">{t.account}</label>
          <input id="ed-label" className="field" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" disabled={!issuer.trim() && !label.trim()}>
          {t.save}
        </Button>
      </form>
    </Sheet>
  );
}

function DeleteSheet({ entry, open, onClose }: { entry: OtpEntry; open: boolean; onClose: () => void }) {
  const t = useT();
  const remove = useVault((s) => s.removeEntry);
  return (
    <Sheet open={open} onClose={onClose} title={t.deleteConfirm}>
      <p className="font-display font-semibold">
        {entry.issuer}
        {entry.issuer && entry.label ? " · " : ""}
        {entry.label}
      </p>
      <p className="mt-2 text-sm text-navy-300">{t.deleteWarn}</p>
      <div className="mt-5 flex gap-3 pb-2">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          {t.cancel}
        </Button>
        <Button variant="danger" className="flex-1" onClick={() => (remove(entry.id), onClose())}>
          {t.delete}
        </Button>
      </div>
    </Sheet>
  );
}
