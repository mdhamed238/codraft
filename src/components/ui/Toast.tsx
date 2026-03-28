import { useEffect } from "react";
import { X } from "lucide-react";

type ToastVariant = "info" | "success" | "warning";

interface ToastProps {
  message: string;
  variant: ToastVariant;
  onDismiss: () => void;
}

const variantClasses: Record<ToastVariant, string> = {
  info: "bg-accent-50 text-accent-500 border border-accent-500",
  success: "bg-[#F0FDF4] text-success border border-success",
  warning: "bg-[#FEF3C7] text-warning border border-warning",
};

export default function Toast({ message, variant, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 5000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div
      role="alert"
      className={`fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl px-5 py-3 text-base shadow-lg ${variantClasses[variant]}`}
    >
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-1 shrink-0 opacity-70 hover:opacity-100"
        aria-label="Fermer"
      >
        <X size={16} />
      </button>
    </div>
  );
}
