import { useEffect, useState } from "react";
import { History, Eye, GitCompare, RotateCcw, Trash2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import type { VersionRecord } from "@/lib/versionStore";
import VersionPreviewModal from "@/components/VersionPreviewModal";
import VersionDiffModal from "@/components/VersionDiffModal";

interface VersionHistoryPanelProps {
  versions: VersionRecord[];
  loading: boolean;
  onRefresh: () => void;
  onDelete: (id: string) => void;
  onPreview: (version: VersionRecord) => string | null;
  onRollback: (version: VersionRecord) => Promise<void>;
  currentContent: string;
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "a l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} jour${days > 1 ? "s" : ""}`;
}

export default function VersionHistoryPanel({
  versions,
  loading,
  onRefresh,
  onDelete,
  onPreview,
  onRollback,
  currentContent,
}: VersionHistoryPanelProps) {
  const [previewVersion, setPreviewVersion] = useState<VersionRecord | null>(
    null,
  );
  const [previewContent, setPreviewContent] = useState<string | null>(null);
  const [diffVersion, setDiffVersion] = useState<VersionRecord | null>(null);
  const [diffContent, setDiffContent] = useState<string | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<VersionRecord | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<VersionRecord | null>(null);

  useEffect(() => {
    onRefresh();
  }, [onRefresh]);

  const handlePreview = (v: VersionRecord) => {
    const content = onPreview(v);
    setPreviewContent(content);
    setPreviewVersion(v);
  };

  const handleDiff = (v: VersionRecord) => {
    const content = onPreview(v);
    setDiffContent(content);
    setDiffVersion(v);
  };

  const handleRollback = async () => {
    if (!rollbackTarget) return;
    try {
      await onRollback(rollbackTarget);
      setRollbackTarget(null);
    } catch {
      setRollbackTarget(null);
      alert("La restauration a échoué. La version est peut-être corrompue.");
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    onDelete(deleteTarget.id);
    setDeleteTarget(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-6 text-gray-400">
        Chargement...
      </div>
    );
  }

  if (versions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-6 text-gray-400">
        <History size={24} />
        <p className="text-sm">Aucune version sauvegardee</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-auto p-3">
        <div className="flex flex-col gap-2">
          {versions.map((v) => (
            <div
              key={v.id}
              className="rounded-lg border border-border p-3 text-base"
            >
              <div className="flex items-center gap-2">
                <span className="truncate text-[13px] font-medium text-gray-900">
                  {v.label}
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    v.type === "manual"
                      ? "bg-accent-50 text-accent-500"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {v.type === "manual" ? "Manuel" : "Auto"}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-gray-400">
                {v.createdBy} · {timeAgo(v.createdAt)}
              </p>
              <p className="mt-1 truncate text-[12px] text-gray-400">
                {v.contentPreview}
              </p>
              <div className="mt-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handlePreview(v)}
                  className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  title="Apercu"
                >
                  <Eye size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDiff(v)}
                  className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  title="Comparer"
                >
                  <GitCompare size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setRollbackTarget(v)}
                  className="rounded p-1.5 text-gray-400 hover:bg-amber-50 hover:text-amber-600"
                  title="Restaurer"
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(v)}
                  className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                  title="Supprimer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Preview modal */}
      <VersionPreviewModal
        open={!!previewVersion}
        onClose={() => setPreviewVersion(null)}
        version={previewVersion}
        content={previewContent}
        onRollback={(v) => {
          setPreviewVersion(null);
          setRollbackTarget(v);
        }}
      />

      {/* Diff modal */}
      <VersionDiffModal
        open={!!diffVersion}
        onClose={() => setDiffVersion(null)}
        version={diffVersion}
        oldContent={diffContent}
        newContent={currentContent}
      />

      {/* Rollback confirmation */}
      <Modal
        open={!!rollbackTarget}
        onClose={() => setRollbackTarget(null)}
        title="Restaurer cette version ?"
        titleClassName="text-amber-600"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRollbackTarget(null)}>
              Annuler
            </Button>
            <Button onClick={() => void handleRollback()}>Restaurer</Button>
          </>
        }
      >
        <p className="text-base text-gray-900">
          Le contenu actuel sera remplace par la version &laquo;{" "}
          {rollbackTarget?.label} &raquo;.
          <br />
          <span className="text-sm text-gray-500">
            Une sauvegarde automatique de l&apos;etat actuel sera creee avant la
            restauration.
          </span>
        </p>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Supprimer cette version ?"
        titleClassName="text-danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Annuler
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Supprimer
            </Button>
          </>
        }
      >
        <p className="text-base text-gray-900">
          La version &laquo; {deleteTarget?.label} &raquo; sera definitivement
          supprimee.
        </p>
      </Modal>
    </div>
  );
}
