import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { create } from "zustand";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-teal text-white hover:bg-teal-600 shadow-[0_1px_0_rgb(255_255_255/0.15)_inset]",
  secondary: "bg-white/8 text-white ring-1 ring-white/20 hover:bg-white/14",
  ghost: "text-navy-300 hover:bg-white/8 hover:text-white",
  danger: "bg-danger text-white hover:bg-danger/90",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm gap-1.5",
  md: "h-11 px-5 text-[15px] gap-2",
  lg: "h-13 px-6 text-base gap-2.5",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type="button"
      className={clsx(
        "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({ label, className, ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={clsx(
        "inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-navy-300 transition-colors hover:bg-white/8 hover:text-white",
        className,
      )}
      {...props}
    />
  );
}

/** Panneau modal : feuille en bas sur mobile, fenêtre centrée sur grand écran. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  full,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  full?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-navy-950/75 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className={clsx(
          "safe-bottom relative flex w-full animate-sheet-in flex-col rounded-t-card bg-navy-900 ring-1 ring-white/10 outline-none sm:max-w-md sm:rounded-card",
          full ? "h-[100dvh] rounded-none sm:h-auto sm:max-h-[90dvh] sm:rounded-card" : "max-h-[92dvh]",
        )}
      >
        <div className={clsx("flex items-center justify-between gap-3 px-5 pt-4 pb-2", full && "safe-top")}>
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <IconButton label="Fermer" onClick={onClose} className="-mr-2">
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-2">{children}</div>
      </div>
    </div>
  );
}

/* Notifications courtes */
interface ToastState {
  message: string | null;
  tone: "ok" | "error";
  show(message: string, tone?: "ok" | "error"): void;
}
let timer: ReturnType<typeof setTimeout> | undefined;
export const useToast = create<ToastState>((set) => ({
  message: null,
  tone: "ok",
  show(message, tone = "ok") {
    clearTimeout(timer);
    set({ message, tone });
    timer = setTimeout(() => set({ message: null }), 2600);
  },
}));
export const toast = (m: string, tone?: "ok" | "error") => useToast.getState().show(m, tone);

export function Toaster() {
  const { message, tone } = useToast();
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4" role="status" aria-live="polite">
      <div
        className={clsx(
          "animate-sheet-in rounded-full px-4 py-2.5 text-sm font-medium shadow-lg ring-1",
          tone === "ok" ? "bg-white text-navy-950 ring-white" : "bg-danger text-white ring-danger",
        )}
      >
        {message}
      </div>
    </div>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="mt-2 text-sm text-danger-300">{children}</p>;
}
