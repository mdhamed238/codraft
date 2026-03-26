import type { Role } from "@/types";

interface BadgeProps {
  role: Role;
}

const labels: Record<Role, string> = {
  owner: "Propriétaire",
  editor: "Éditeur",
  viewer: "Lecteur",
};

const colorClasses: Record<Role, string> = {
  owner: "bg-accent-50 text-accent-600",
  editor: "bg-green-50 text-green-700",
  viewer: "bg-surface-1 text-gray-600",
};

export default function Badge({ role }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colorClasses[role]}`}
    >
      {labels[role]}
    </span>
  );
}
