import { Download, EllipsisVertical, Share, SquarePlus, WifiOff, Zap, Fingerprint } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "../lib/i18n";
import { dismissInstall, installDismissedRecently, isAndroid, isIos, usePwa } from "../state/pwa";
import { IBAuthMark } from "./Brand";
import { Button, Sheet, toast } from "./ui";

/**
 * Propose d'installer IBAuth sur l'appareil à la première ouverture.
 * - Chrome / Edge / Android : bouton qui ouvre la fenêtre d'installation native.
 * - iPhone / iPad : guide « Partager → Sur l'écran d'accueil » (Apple n'autorise pas de bouton).
 * - Autres navigateurs : indication du menu du navigateur.
 */
export function InstallPrompt() {
  const t = useT();
  const { installEvent, installed, install } = usePwa();
  const [open, setOpen] = useState(false);

  // Ouverture automatique, une seconde après le chargement, si l'app n'est pas déjà installée.
  useEffect(() => {
    if (installed || installDismissedRecently()) return;
    const id = setTimeout(() => setOpen(true), 1000);
    return () => clearTimeout(id);
  }, [installed]);

  // Bouton toujours disponible ailleurs dans l'app.
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("ibauth:install", show);
    return () => window.removeEventListener("ibauth:install", show);
  }, []);

  if (installed) return null;

  const close = () => {
    dismissInstall();
    setOpen(false);
  };

  async function go() {
    if (await install()) {
      toast(t.installDone);
      setOpen(false);
    }
  }

  const ios = isIos();
  const benefits = [
    { icon: Zap, text: t.installWhy1 },
    { icon: WifiOff, text: t.installWhy2 },
    { icon: Fingerprint, text: t.installWhy3 },
  ];

  return (
    <Sheet open={open} onClose={close} title={t.install}>
      <div className="pb-3">
        <div className="flex items-center gap-3.5">
          <IBAuthMark className="size-14 shrink-0 rounded-[16px] ring-1 ring-white/15" />
          <p className="text-[15px] text-navy-300">{t.installIntro}</p>
        </div>

        <ul className="mt-5 space-y-2.5">
          {benefits.map((b) => (
            <li key={b.text} className="flex items-center gap-3 text-sm text-white">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-tile bg-teal/15 text-teal-300">
                <b.icon className="size-4" />
              </span>
              {b.text}
            </li>
          ))}
        </ul>

        {installEvent ? (
          <Button size="lg" className="mt-6 w-full" onClick={go}>
            <Download className="size-5" />
            {t.installBtn}
          </Button>
        ) : ios ? (
          <ol className="mt-6 space-y-3 rounded-card bg-white/4 p-4 ring-1 ring-white/10">
            <Step n={1}>
              {t.iosStep1} <Share className="inline size-4.5 -translate-y-px text-teal-300" aria-label="Partager" />
            </Step>
            <Step n={2}>
              {t.iosStep2} <SquarePlus className="inline size-4.5 -translate-y-px text-teal-300" aria-hidden />{" "}
              <strong className="font-semibold">{t.iosStep2b}</strong>
            </Step>
            <Step n={3}>{t.iosStep3}</Step>
          </ol>
        ) : (
          <ol className="mt-6 space-y-3 rounded-card bg-white/4 p-4 ring-1 ring-white/10">
            <Step n={1}>
              {t.otherStep1} <EllipsisVertical className="inline size-4.5 -translate-y-px text-teal-300" aria-hidden />
            </Step>
            <Step n={2}>{isAndroid() ? t.otherStep2Android : t.otherStep2}</Step>
          </ol>
        )}

        <Button variant="ghost" className="mt-3 w-full" onClick={close}>
          {t.installLater}
        </Button>
      </div>
    </Sheet>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-sm text-white">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-teal font-display text-xs font-bold">{n}</span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

/** Ouvre la proposition d'installation depuis n'importe quel bouton. */
export const openInstallPrompt = () => window.dispatchEvent(new Event("ibauth:install"));

/** Petit bouton « Installer » affiché tant que l'app n'est pas installée. */
export function InstallButton({ className }: { className?: string }) {
  const t = useT();
  const installed = usePwa((s) => s.installed);
  if (installed) return null;
  return (
    <Button variant="secondary" size="sm" className={className} onClick={openInstallPrompt}>
      <Download className="size-4" />
      {t.installShort}
    </Button>
  );
}
