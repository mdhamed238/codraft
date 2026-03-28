import { WifiOff, Trash2, AlertCircle, AlertTriangle, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type BannerVariant =
  | "offline"
  | "deleted"
  | "unavailable"
  | "warning"
  | "error";

interface BannerProps {
  variant: BannerVariant;
  message: string;
  onDismiss?: () => void;
}

interface VariantConfig {
  icon: LucideIcon;
  containerClasses: string;
}

const variantConfig: Record<BannerVariant, VariantConfig> = {
  offline: {
    icon: WifiOff,
    containerClasses: "bg-amber-50 border-warning text-amber-800",
  },
  deleted: {
    icon: Trash2,
    containerClasses: "bg-red-50 border-danger text-red-800",
  },
  unavailable: {
    icon: AlertCircle,
    containerClasses: "bg-accent-50 border-accent-500 text-brand-900",
  },
  warning: {
    icon: AlertTriangle,
    containerClasses: "bg-amber-50 border-warning text-amber-800",
  },
  error: {
    icon: AlertCircle,
    containerClasses: "bg-red-50 border-danger text-red-800",
  },
};

export default function Banner({ variant, message, onDismiss }: BannerProps) {
  const { icon: Icon, containerClasses } = variantConfig[variant];

  return (
    <div
      className={`flex items-center gap-2 border-l-4 px-4 py-2.5 text-sm ${containerClasses}`}
    >
      <Icon size={16} className="shrink-0" />
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="ml-auto p-0.5 rounded opacity-70 hover:opacity-100"
          aria-label="Fermer"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
