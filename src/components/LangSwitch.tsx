import clsx from "clsx";
import { useVault, type Lang } from "../state/vault";

export function LangSwitch() {
  const lang = useVault((s) => s.settings.lang);
  const update = useVault((s) => s.updateSettings);
  return (
    <div className="inline-flex rounded-full p-0.5 ring-1 ring-white/12" role="group" aria-label="Langue / Language">
      {(["fr", "en"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => update({ lang: l })}
          className={clsx(
            "h-7 cursor-pointer rounded-full px-3 text-xs font-semibold uppercase transition-colors",
            lang === l ? "bg-white text-navy-950" : "text-navy-300 hover:text-white",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
