import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "danger-ghost"
  | "ghost";
type ButtonSize = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-accent-500 hover:bg-accent-600 text-white",
  secondary:
    "bg-surface-1 hover:bg-surface-0 border border-border text-gray-900",
  danger: "bg-danger hover:bg-red-700 text-white",
  "danger-ghost": "bg-[#FEE2E2] hover:bg-red-200 text-danger",
  ghost: "bg-[#f5f5f5] hover:bg-gray-200 text-[#9ca3af]",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "px-4 py-1.5",
  md: "px-5 py-2",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  children,
  className = "",
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled ?? loading}
      className={[
        "inline-flex items-center gap-2 rounded-lg font-medium text-base transition-colors",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        variantClasses[variant],
        sizeClasses[size],
        className,
      ].join(" ")}
      {...rest}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}
