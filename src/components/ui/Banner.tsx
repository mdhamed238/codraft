import {
  WifiOff,
  Trash2,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type BannerVariant =
  | "offline"
  | "deleted"
  | "unavailable"
  | "warning"
  | "error"
  | "synced";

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
    containerClasses: "bg-[#FEF3C7] border-warning text-warning",
  },
  deleted: {
    icon: Trash2,
    containerClasses: "bg-[#FEE2E2] border-danger text-danger",
  },
  unavailable: {
    icon: AlertCircle,
    containerClasses: "bg-accent-50 border-accent-500 text-accent-500",
  },
  warning: {
    icon: AlertTriangle,
    containerClasses: "bg-[#FEF3C7] border-warning text-warning",
  },
  error: {
    icon: AlertCircle,
    containerClasses: "bg-[#FEE2E2] border-danger text-danger",
  },
  synced: {
    icon: CheckCircle,
    containerClasses: "bg-[#F0FDF4] border-success text-success",
  },
};

export default function Banner({ variant, message, onDismiss }: BannerProps) {
  const { icon: Icon, containerClasses } = variantConfig[variant];

  return (
    <div
      className={`flex items-center gap-2 border-l-4 px-4 py-2.5 text-base ${containerClasses}`}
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
