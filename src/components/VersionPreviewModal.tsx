import { Button, Modal } from "@/components/ui";
import { renderMarkdown } from "@/lib/markdown";
import type { VersionRecord } from "@/lib/versionStore";

interface VersionPreviewModalProps {
  open: boolean;
  onClose: () => void;
  version: VersionRecord | null;
  content: string | null;
  onRollback: (version: VersionRecord) => void;
}

export default function VersionPreviewModal({
  open,
  onClose,
  version,
  content,
  onRollback,
}: VersionPreviewModalProps) {
  if (!version) return null;

  const html = content ? renderMarkdown(content) : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Apercu — ${version.label}`}
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fermer
          </Button>
          <Button onClick={() => onRollback(version)}>
            Restaurer cette version
          </Button>
        </>
      }
    >
      <div className="max-h-[60vh] overflow-auto">
        {html ? (
          <div
            className="prose prose-sm max-w-none"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <p className="text-gray-400">
            Impossible de reconstruire cette version.
          </p>
        )}
      </div>
    </Modal>
  );
}
