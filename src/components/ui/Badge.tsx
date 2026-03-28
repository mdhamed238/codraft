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
  owner: "bg-accent-50 text-accent-500",
  editor: "bg-green-50 text-success",
  viewer: "bg-[#f5f5f5] text-[#9ca3af]",
};

export default function Badge({ role }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-medium ${colorClasses[role]}`}
    >
      {labels[role]}
    </span>
  );
}
