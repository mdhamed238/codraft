type BadgeRole = "owner" | "editor" | "viewer";

interface BadgeProps {
  role: BadgeRole;
}

const labels: Record<BadgeRole, string> = {
  owner: "Propriétaire",
  editor: "Éditeur",
  viewer: "Lecteur",
};

const colorClasses: Record<BadgeRole, string> = {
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
