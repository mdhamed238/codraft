import { useEffect } from "react";
import { X } from "lucide-react";

type ToastVariant = "info" | "success" | "warning";

interface ToastProps {
  message: string;
  variant: ToastVariant;
  onDismiss: () => void;
}

const variantClasses: Record<ToastVariant, string> = {
  info: "bg-accent-50 text-brand-900 border border-accent-500",
  success: "bg-green-50 text-green-800 border border-success",
  warning: "bg-amber-50 text-amber-800 border border-warning",
};

export default function Toast({ message, variant, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 5000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div
      role="alert"
      className={`fixed top-4 right-4 z-50 flex items-center gap-2 rounded-lg shadow px-4 py-3 text-sm max-w-sm ${variantClasses[variant]}`}
    >
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-2 opacity-70 hover:opacity-100 shrink-0"
        aria-label="Fermer"
      >
        <X size={14} />
      </button>
    </div>
  );
}
