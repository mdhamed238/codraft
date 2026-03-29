import { generateUUID } from "@/lib/uuid";
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, FileText, X } from "lucide-react";
import { Button, Badge, Banner, Modal } from "@/components/ui";
import { useUser } from "@/hooks/useUser";
import {
  getDataWarningShown,
  setDataWarningShown,
  deleteDocumentAccess,
} from "@/lib/userStore";
import { deleteDocument, purgeLocalDocument } from "@/lib/yjs";
import { deleteVersionsByDoc } from "@/lib/versionStore";
import {
  getDocumentList,
  saveDocument,
  deleteDocumentRecord,
  type DocRecord,
} from "@/lib/documentStore";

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
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [showBanner, setShowBanner] = useState(false);
  const [warningAlreadyShown, setWarningAlreadyShown] = useState(false);
  const [pendingNavigate, setPendingNavigate] = useState<string | null>(null);
  const [docToDelete, setDocToDelete] = useState<DocRecord | null>(null);

  const filteredDocs = useMemo(() => {
    if (!searchQuery.trim()) return docs;
    const q = searchQuery.toLowerCase();
    return docs.filter((d) => d.title.toLowerCase().includes(q));
  }, [docs, searchQuery]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([getDocumentList(), getDataWarningShown()]).then(
      ([list, shown]) => {
        if (cancelled) return;
        setDocs(list);
        setWarningAlreadyShown(shown);
        // Show banner for returning users who have docs but never saw the warning
        if (!shown && list.length > 0) setShowBanner(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreate() {
    const title = newTitle.trim() || "Document sans titre";
    const now = Date.now();
    const doc: DocRecord = {
      id: generateUUID(),
      title,
      isOwner: true,
      role: "owner",
      createdAt: now,
      updatedAt: now,
    };
    await saveDocument(doc);
    setDocs((prev) => [doc, ...prev]);
    setModalOpen(false);
    setNewTitle("");
    if (!warningAlreadyShown) {
      setPendingNavigate(`/doc/${doc.id}`);
      setShowBanner(true);
    } else {
      navigate(`/doc/${doc.id}`);
    }
  }

  async function handleDelete(id: string) {
    await deleteDocumentRecord(id);
    setDocs((prev) => prev.filter((d) => d.id !== id));
  }

  function isOwnerDoc(doc: DocRecord): boolean {
    return doc.isOwner ?? doc.role === "owner";
  }

  async function handleConfirmOwnerDelete(): Promise<void> {
    if (!docToDelete) return;
    const id = docToDelete.id;
    await handleDelete(id);
    setDocToDelete(null);
    void deleteDocument(id);
    void deleteDocumentAccess(id);
    void deleteVersionsByDoc(id);
  }

  async function handleQuit(id: string) {
    await handleDelete(id);
    void purgeLocalDocument(id);
    void deleteDocumentAccess(id);
    void deleteVersionsByDoc(id);
  }

  function closeModal() {
    setModalOpen(false);
    setNewTitle("");
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-brand-900 text-white px-6 py-3 flex items-center justify-between">
        <span className="text-[17px] font-bold tracking-tight">CoDraft</span>
        {user && (
          <span className="rounded-full bg-white/10 px-3 py-1 text-[15px] font-medium">
            {user.username}
          </span>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h1 className="text-[20px] font-semibold text-gray-900">
              Mes documents
            </h1>
            <Button onClick={() => setModalOpen(true)} className="text-base">
              <Plus size={14} />
              Nouveau document
            </Button>
          </div>

          {docs.length > 0 && (
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un document…"
                className="w-full rounded-lg border border-border bg-white px-4 py-2 pr-8 text-base outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#a0a0a0] hover:text-gray-600"
                  aria-label="Effacer la recherche"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}
        </div>

        {docs.length > 0 ? (
          filteredDocs.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  className={`rounded-xl border border-border p-4 flex flex-col gap-3 hover:shadow-sm transition-shadow cursor-pointer ${doc.role === "viewer" ? "bg-[#f5f5f5]" : "bg-white"}`}
                  onClick={() => navigate(`/doc/${doc.id}`)}
                >
                  <div className="flex items-start gap-2">
                    <FileText
                      size={16}
                      className="text-gray-400 mt-0.5 shrink-0"
                    />
                    <span
                      className={`text-[16px] font-medium leading-snug line-clamp-2 ${doc.title === "Document sans titre" ? "text-[#a0a0a0]" : "text-gray-900"}`}
                    >
                      {doc.title}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#a0a0a0]">
                    {timeAgo(doc.updatedAt)}
                    {doc.participants && doc.participants.length > 0 && (
                      <>
                        {" "}
                        · {doc.participants.length} participant
                        {doc.participants.length > 1 ? "s" : ""}
                      </>
                    )}
                  </p>
                  <div className="flex items-center justify-between mt-auto">
                    <Badge role={doc.role} />
                    {isOwnerDoc(doc) ? (
                      <Button
                        variant="danger-ghost"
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
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleQuit(doc.id);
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
              <p className="text-[17px] font-medium text-[#c0c0c0]">
                Aucun résultat pour «&nbsp;{searchQuery}&nbsp;»
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-base text-accent-500 hover:underline"
              >
                Effacer la recherche
              </button>
            </div>
          )
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-white p-10 text-center flex flex-col items-center gap-2">
            <FileText size={32} className="text-gray-300" />
            <p className="text-[17px] font-medium text-[#c0c0c0]">
              État vide — aucun document pour l&apos;instant
            </p>
            <p className="text-base text-[#d0d0d0]">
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
              setWarningAlreadyShown(true);
              void setDataWarningShown();
              if (pendingNavigate) {
                navigate(pendingNavigate);
                setPendingNavigate(null);
              }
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
            <Button onClick={() => void handleCreate()}>Créer</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <label
            className="text-base font-medium text-gray-700"
            htmlFor="doc-title"
          >
            Titre du document
          </label>
          <input
            id="doc-title"
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void handleCreate()}
            placeholder="Document sans titre"
            maxLength={80}
            autoFocus
            className="w-full rounded-lg border border-border px-4 py-2.5 text-base outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
          />
        </div>
      </Modal>

      <Modal
        open={docToDelete !== null}
        onClose={() => setDocToDelete(null)}
        title="Supprimer le document ?"
        titleClassName="text-danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDocToDelete(null)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleConfirmOwnerDelete()}
            >
              Supprimer
            </Button>
          </>
        }
      >
        <p className="text-base text-gray-900">
          Cette action est irréversible.
          <br />
          Le document sera supprimé pour tous les utilisateurs connectés.
        </p>
      </Modal>
    </div>
  );
}
