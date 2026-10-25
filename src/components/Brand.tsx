import clsx from "clsx";
import { useT } from "../lib/i18n";

export const IBTECH_URL = "https://www.ibtech.click/?utm_source=ibauth&utm_medium=app&utm_campaign=signature";

/** Monogramme IBAuth : le bouclier d'authentification, avec le nœud teal et la sortie ambre d'IBTech. */
export function IBAuthMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="IBAuth">
      <rect width="64" height="64" rx="15" fill="#1F3A5F" />
      <path
        d="M32 11.5 47.5 17.5v12.8c0 10.2-6.4 17.6-15.5 21.7-9.1-4.1-15.5-11.5-15.5-21.7V17.5z"
        fill="none"
        stroke="#fff"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      <path d="M32 31v9.5" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="32" cy="28" r="5.6" fill="#0E9F8E" stroke="#1F3A5F" strokeWidth="2.4" />
      <circle cx="49" cy="48" r="3.4" fill="#F5A623" />
    </svg>
  );
}

export function IBAuthLogo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  return (
    <span className={clsx("inline-flex items-center gap-2.5", className)}>
      <IBAuthMark className={clsx("rounded-[10px] ring-1 ring-white/15", size === "lg" ? "size-14" : "size-9")} />
      <span
        className={clsx(
          "font-display font-bold tracking-[-0.03em] text-white",
          size === "lg" ? "text-[2rem]" : "text-[1.35rem]",
        )}
      >
        IB<span className="text-teal-300">Auth</span>
      </span>
    </span>
  );
}

/** Monogramme IBTech officiel (repris du site ibtech.click). */
export function IBTechMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="IBTech">
      <rect width="64" height="64" rx="15" fill="#1F3A5F" />
      <rect x="13" y="14" width="8" height="36" rx="2.5" fill="#fff" />
      <path
        d="M29 18v28M29 18h9.5a7 7 0 0 1 0 14H29m0 0h11a7 7 0 0 1 0 14H29"
        stroke="#fff"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="29" cy="32" r="5.2" fill="#0E9F8E" stroke="#1F3A5F" strokeWidth="2.4" />
      <circle cx="47" cy="46" r="3.2" fill="#F5A623" />
    </svg>
  );
}

/** Signature « Un produit IBTech », cliquable vers ibtech.click. */
export function Signature({ className }: { className?: string }) {
  const t = useT();
  return (
    <a
      href={IBTECH_URL}
      target="_blank"
      rel="noopener"
      className={clsx(
        "group inline-flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 text-[13px] text-navy-300 ring-1 ring-white/10 transition-colors hover:bg-white/5 hover:text-white",
        className,
      )}
    >
      <IBTechMark className="size-6 rounded-md" />
      <span>
        {t.product.replace("IBTech", "")}
        <span className="font-display font-semibold text-white">IBTech</span>
      </span>
      <svg viewBox="0 0 16 16" className="size-3.5 opacity-60 transition-transform group-hover:translate-x-0.5" aria-hidden>
        <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}
