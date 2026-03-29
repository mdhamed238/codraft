import { useMemo } from "react";
import { diffLines } from "diff";
import { Modal, Button } from "@/components/ui";
import type { VersionRecord } from "@/lib/versionStore";

interface VersionDiffModalProps {
  open: boolean;
  onClose: () => void;
  version: VersionRecord | null;
  oldContent: string | null;
  newContent: string;
}

export default function VersionDiffModal({
  open,
  onClose,
  version,
  oldContent,
  newContent,
}: VersionDiffModalProps) {
  const changes = useMemo(() => {
    if (!oldContent) return null;
    return diffLines(oldContent, newContent);
  }, [oldContent, newContent]);

  if (!version) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Comparaison — ${version.label} vs Actuel`}
      size="xl"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Fermer
        </Button>
      }
    >
      <div className="max-h-[60vh] overflow-auto">
        {changes ? (
          <pre className="text-[13px] leading-relaxed">
            {changes.map((part, i) => {
              const bg = part.added
                ? "bg-green-50 text-green-800"
                : part.removed
                  ? "bg-red-50 text-red-800"
                  : "text-gray-600";
              const prefix = part.added ? "+ " : part.removed ? "- " : "  ";
              return (
                <span key={i} className={`block ${bg}`}>
                  {part.value
                    .split("\n")
                    .filter((line, idx, arr) => idx < arr.length - 1 || line)
                    .map((line, j) => (
                      <span key={j} className="block px-2">
                        {prefix}
                        {line}
                      </span>
                    ))}
                </span>
              );
            })}
          </pre>
        ) : (
          <p className="text-gray-400">
            Impossible de calculer la comparaison.
          </p>
        )}
      </div>
    </Modal>
  );
}
