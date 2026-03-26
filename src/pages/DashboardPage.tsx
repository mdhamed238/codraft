import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, FileText } from "lucide-react";
import { Button, Badge, Banner, Modal } from "@/components/ui";
import { useUser } from "@/hooks/useUser";
import { getDataWarningShown, setDataWarningShown } from "@/lib/userStore";

interface Doc {
  id: string;
  title: string;
  updatedAt: number;
  role: "owner" | "editor" | "viewer";
  isOwner?: boolean;
}

const STORE_KEY = "codraft-docs";

function getDocs(): Doc[] {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]") as Doc[];
  } catch {
    return [];
  }
}

function saveDocs(docs: Doc[]): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(docs));
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} jour${days > 1 ? "s" : ""}`;
}

export default function DashboardPage() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [docs, setDocs] = useState<Doc[]>(getDocs);
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [showBanner, setShowBanner] = useState(false);
  const [warningAlreadyShown, setWarningAlreadyShown] = useState(false);
  const [docToDelete, setDocToDelete] = useState<Doc | null>(null);

  useEffect(() => {
    let cancelled = false;
    getDataWarningShown().then((shown) => {
      if (cancelled) return;
      setWarningAlreadyShown(shown);
      // Show for returning users who have docs but never saw the warning
      if (!shown && getDocs().length > 0) setShowBanner(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleCreate() {
    const title = newTitle.trim() || "Document sans titre";
    const doc: Doc = {
      id: crypto.randomUUID(),
      title,
      updatedAt: Date.now(),
      role: "owner",
      isOwner: true,
    };
    const updated = [doc, ...docs];
    saveDocs(updated);
    setDocs(updated);
    setModalOpen(false);
    setNewTitle("");
    if (!warningAlreadyShown) setShowBanner(true);
    navigate(`/doc/${doc.id}`);
  }

  function handleDelete(id: string) {
    const updated = docs.filter((d) => d.id !== id);
    saveDocs(updated);
    setDocs(updated);
  }

  function isOwnerDoc(doc: Doc): boolean {
    return doc.isOwner ?? doc.role === "owner";
  }

  function handleConfirmOwnerDelete(): void {
    if (!docToDelete) return;

    handleDelete(docToDelete.id);
    setDocToDelete(null);
  }

  function handleQuit(id: string) {
    handleDelete(id);
  }

  function closeModal() {
    setModalOpen(false);
    setNewTitle("");
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-gray-800 text-white px-6 py-3 flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight">CoDraft</span>
        {user && (
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-medium">
            {user.username}
          </span>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold text-gray-900">Mes documents</h1>
          <Button onClick={() => setModalOpen(true)}>
            <Plus size={14} />
            Nouveau document
          </Button>
        </div>

        {docs.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="rounded-xl border border-border bg-white p-4 flex flex-col gap-3 hover:shadow-sm transition-shadow cursor-pointer"
                onClick={() => navigate(`/doc/${doc.id}`)}
              >
                <div className="flex items-start gap-2">
                  <FileText
                    size={16}
                    className="text-gray-400 mt-0.5 shrink-0"
                  />
                  <span className="text-sm font-medium text-gray-900 leading-snug line-clamp-2">
                    {doc.title}
                  </span>
                </div>
                <p className="text-xs text-gray-400">
                  {timeAgo(doc.updatedAt)}
                </p>
                <div className="flex items-center justify-between mt-auto">
                  <Badge role={doc.role} />
                  {isOwnerDoc(doc) ? (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDocToDelete(doc);
                      }}
                    >
                      Supprimer
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQuit(doc.id);
                      }}
                    >
                      Quitter
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-white p-10 text-center flex flex-col items-center gap-2">
            <FileText size={32} className="text-gray-300" />
            <p className="text-sm font-medium text-gray-500">
              État vide — aucun document pour l&apos;instant
            </p>
            <p className="text-xs text-gray-400">
              Créez votre premier document pour commencer.
            </p>
          </div>
        )}

        {showBanner && (
          <Banner
            variant="warning"
            message="Vos documents vivent dans ce navigateur. Ne videz pas les données du site."
            onDismiss={() => {
              setShowBanner(false);
              void setDataWarningShown();
            }}
          />
        )}
      </main>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title="Nouveau document"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal}>
              Annuler
            </Button>
            <Button onClick={handleCreate}>Créer</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <label
            className="text-sm font-medium text-gray-700"
            htmlFor="doc-title"
          >
            Titre du document
          </label>
          <input
            id="doc-title"
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            placeholder="Document sans titre"
            maxLength={80}
            autoFocus
            className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
          />
        </div>
      </Modal>

      <Modal
        open={docToDelete !== null}
        onClose={() => setDocToDelete(null)}
        title="Supprimer le document ?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDocToDelete(null)}>
              Annuler
            </Button>
            <Button variant="danger" onClick={handleConfirmOwnerDelete}>
              Supprimer
            </Button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          Cette action supprimera le document de votre tableau de bord.
        </p>
      </Modal>
    </div>
  );
}
