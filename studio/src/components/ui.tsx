import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { evaluateCloseRequest, type BeforeClose } from "../lib/closingPolicy";
import { acquireModalBackground } from "../lib/modalBackground";

export const Field: React.FC<{
  label: string;
  hint?: string;
  children: ReactNode;
}> = ({ label, hint, children }) => (
  <label className="field">
    <span className="field-label">
      {label}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </span>
    {children}
  </label>
);

export const TextInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  mono?: boolean;
  disabled?: boolean;
}> = ({ value, onChange, placeholder, mono = false, disabled = false }) => (
  <input
    className={mono ? "input mono" : "input"}
    value={value}
    placeholder={placeholder}
    onChange={(event) => onChange(event.target.value)}
    spellCheck={false}
    disabled={disabled}
  />
);

export const TextArea: React.FC<{
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  serif?: boolean;
}> = ({ value, onChange, rows = 3, placeholder, serif = false }) => (
  <textarea
    className={serif ? "input textarea serif" : "input textarea"}
    value={value}
    rows={rows}
    placeholder={placeholder}
    onChange={(event) => onChange(event.target.value)}
  />
);

export const Slider: React.FC<{
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}> = ({ value, min, max, step = 0.01, onChange, format }) => (
  <div className="slider-row">
    <input
      className="slider"
      type="range"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(event) => onChange(Number(event.target.value))}
      style={
        {
          "--fill": `${((value - min) / Math.max(0.0001, max - min)) * 100}%`,
        } as React.CSSProperties
      }
    />
    <span className="slider-value mono">{format ? format(value) : value.toFixed(2)}</span>
  </div>
);

export const Button: React.FC<{
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "danger" | "quiet";
  icon?: LucideIcon;
  disabled?: boolean;
  full?: boolean;
  type?: "button" | "submit";
  /** Modal açıldığında bu düğmeye odaklan. */
  initialFocus?: boolean;
}> = ({
  children,
  onClick,
  variant = "ghost",
  icon: Icon,
  disabled,
  full,
  type = "button",
  initialFocus = false,
}) => (
  <button
    className={`button button-${variant}${full ? " button-full" : ""}`}
    onClick={onClick}
    disabled={disabled}
    type={type}
    data-autofocus={initialFocus ? "true" : undefined}
  >
    {Icon ? <Icon size={15} strokeWidth={2} /> : null}
    <span>{children}</span>
  </button>
);

export const IconButton: React.FC<{
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "plain" | "danger";
}> = ({ icon: Icon, label, onClick, disabled, tone = "plain" }) => (
  <button
    type="button"
    className={tone === "danger" ? "icon-button danger" : "icon-button"}
    title={label}
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
  >
    <Icon size={15} strokeWidth={1.8} />
  </button>
);

export const Segmented: React.FC<{
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}> = ({ value, options, onChange, disabled = false }) => (
  <div className="segmented">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        className={option.value === value ? "segment active" : "segment"}
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        disabled={disabled}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export const Modal: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** Kapanıştan önce onay isteyen politika; `false` paneli açık tutar. */
  onBeforeClose?: BeforeClose;
  children: ReactNode;
  width?: number;
  footer?: ReactNode;
}> = ({ title, subtitle, onClose, onBeforeClose, children, width = 560, footer }) => {
  const [closing, setClosing] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const beforeCloseRef = useRef(onBeforeClose);
  const closingRef = useRef(false);
  const checkingCloseRef = useRef(false);
  const mountedRef = useRef(true);
  const timerRef = useRef<number | null>(null);
  closeRef.current = onClose;
  beforeCloseRef.current = onBeforeClose;

  const beginClose = (): void => {
    setClosing(true);
    closingRef.current = true;
    timerRef.current = window.setTimeout(() => {
      try {
        closeRef.current();
      } finally {
        closingRef.current = false;
        setClosing(false);
        timerRef.current = null;
      }
    }, 170);
  };

  const requestClose = (): void => {
    if (closingRef.current || checkingCloseRef.current) {
      return;
    }
    // Politika yoksa doğrudan kapan. Varsa mandalı yalnızca onay bekleme
    // süresince kilitle; `false` yanıtında hiçbir kapanış durumu bırakma.
    if (!beforeCloseRef.current) {
      closingRef.current = true;
      beginClose();
      return;
    }
    checkingCloseRef.current = true;
    void evaluateCloseRequest(beforeCloseRef.current).then((allowed) => {
      checkingCloseRef.current = false;
      if (allowed && mountedRef.current) {
        beginClose();
      }
    });
  };
  const requestRef = useRef(requestClose);
  requestRef.current = requestClose;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      // Panel kapanıp yeniden açılabilmeli: unmount'ta mandalı bırak.
      closingRef.current = false;
    };
  }, []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const focusables = (): HTMLElement[] => {
      if (!dialog) {
        return [];
      }
      return Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
    };

    const first = dialog?.querySelector<HTMLElement>("[data-autofocus]") ?? focusables()[0];
    (first ?? dialog)?.focus();

    // İç içe modallar herhangi bir sırayla kapanabilir; son modal geri yükler.
    const root = document.getElementById("root");
    const releaseBackground = root
      ? acquireModalBackground(root, "inert" in HTMLElement.prototype)
      : undefined;

    const onKey = (event: KeyboardEvent): void => {
      // İç içe modalda yalnızca en üstteki dialog Esc/Tab yönetir.
      const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
      if (dialogs.length > 0 && dialogs[dialogs.length - 1] !== dialog) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        requestRef.current();
        return;
      }
      if (event.key !== "Tab") {
        return;
      }
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === firstItem || active === dialog)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && active === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      releaseBackground?.();
      if (previous && typeof previous.focus === "function") {
        previous.focus();
      }
    };
  }, []);

  return createPortal(
    <div
      className={closing ? "modal-backdrop closing" : "modal-backdrop"}
      role="presentation"
      onMouseDown={requestClose}
    >
      <div
        ref={dialogRef}
        className={closing ? "modal closing" : "modal"}
        style={{ width }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-button" onClick={requestClose} aria-label="Kapat">
            <X size={16} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer ? <footer className="modal-foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
};

export const Toast: React.FC<{
  message: string;
  onClose: () => void;
  tone?: "status" | "alert";
}> = ({ message, onClose, tone = "status" }) => {
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const dismiss = (): void => {
    if (closing) {
      return;
    }
    setClosing(true);
    timerRef.current = window.setTimeout(onClose, 160);
  };

  return createPortal(
    <div className={closing ? "toast closing" : "toast"} role={tone}>
      <span>{message}</span>
      <button type="button" onClick={dismiss} aria-label="Kapat">
        <X size={13} />
      </button>
    </div>,
    document.body,
  );
};

export const EmptyHint: React.FC<{ children: ReactNode }> = ({ children }) => (
  <p className="empty-hint">{children}</p>
);
