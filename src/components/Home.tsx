import { Lock, Plus, Search, Settings as SettingsIcon, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useT } from "../lib/i18n";
import { useVault } from "../state/vault";
import { AccountCard } from "./AccountCard";
import { AddFlow } from "./AddFlow";
import { IBAuthLogo, Signature } from "./Brand";
import { Settings } from "./Settings";
import { InstallButton } from "./InstallPrompt";
import { Button, IconButton } from "./ui";

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      id = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    return () => clearTimeout(id);
  }, []);
  return now;
}

export function Home() {
  const t = useT();
  const entries = useVault((s) => s.entries);
  const mode = useVault((s) => s.mode);
  const lock = useVault((s) => s.lock);
  const lastBackupAt = useVault((s) => s.settings.lastBackupAt);
  const now = useNow();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [settings, setSettings] = useState<false | "main" | "export">(false);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...entries].sort((a, b) =>
      (a.issuer || a.label).localeCompare(b.issuer || b.label, undefined, { sensitivity: "base" }),
    );
    return q ? sorted.filter((e) => `${e.issuer} ${e.label}`.toLowerCase().includes(q)) : sorted;
  }, [entries, query]);

  // Rappel de sauvegarde : des comptes existent et aucun export depuis le dernier ajout.
  const newest = entries.reduce((m, e) => Math.max(m, e.createdAt), 0);
  const needsBackup = entries.length > 0 && (!lastBackupAt || lastBackupAt < newest);

  return (
    <div className="bg-grid-dark min-h-[100dvh]">
      <header className="safe-top sticky top-0 z-20 border-b border-white/6 bg-navy-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4">
          <IBAuthLogo />
          <div className="flex items-center gap-1">
            <InstallButton className="mr-1" />
            {mode === "device" && (
              <IconButton label={t.lockNow} onClick={lock}>
                <Lock className="size-5" />
              </IconButton>
            )}
            <IconButton label={t.settings} onClick={() => setSettings("main")}>
              <SettingsIcon className="size-5" />
            </IconButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4 pb-36">
        {entries.length > 0 && (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-navy-300" />
            <input
              type="search"
              className="field pl-10"
              placeholder={t.search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t.search}
            />
          </div>
        )}

        {needsBackup && (
          <div className="mt-3 flex items-center gap-3 rounded-tile bg-amber/10 px-3.5 py-2.5 text-sm text-amber-50 ring-1 ring-amber/30">
            <span className="flex-1">{t.backupReminder}</span>
            <Button size="sm" variant="secondary" onClick={() => setSettings("export")}>
              {t.backupNow}
            </Button>
          </div>
        )}

        {entries.length === 0 ? (
          <div className="mt-14 flex flex-col items-center text-center">
            <span className="flex size-16 items-center justify-center rounded-card bg-teal/12 text-teal-300 ring-1 ring-teal/30">
              <ShieldCheck className="size-8" />
            </span>
            <h1 className="mt-6 text-xl font-semibold">{t.empty}</h1>
            <p className="mt-2 max-w-xs text-navy-300">{t.emptyText}</p>
            <Button size="lg" className="mt-7" onClick={() => setAdding(true)}>
              <Plus className="size-5" />
              {t.addAccount}
            </Button>
          </div>
        ) : list.length === 0 ? (
          <p className="mt-10 text-center text-navy-300">{t.noResults}</p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {list.map((e) => (
              <AccountCard key={e.id} entry={e} now={now} />
            ))}
          </ul>
        )}

        <div className="mt-12 flex justify-center">
          <Signature />
        </div>
      </main>

      {entries.length > 0 && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          aria-label={t.addAccount}
          className="fixed right-5 bottom-[max(env(safe-area-inset-bottom),20px)] z-30 flex size-15 cursor-pointer items-center justify-center rounded-full bg-teal text-white shadow-[0_10px_30px_-6px_rgb(14_159_142/0.6)] ring-4 ring-navy-950 transition-colors hover:bg-teal-600"
        >
          <Plus className="size-7" />
        </button>
      )}

      <AddFlow open={adding} onClose={() => setAdding(false)} />
      <Settings open={!!settings} initial={settings || "main"} onClose={() => setSettings(false)} />
    </div>
  );
}
