import { useParams } from "react-router-dom";

export default function EditorPage() {
  const { roomId } = useParams<{ roomId: string }>();

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900">Éditeur</h1>
        <p className="mt-2 text-sm text-gray-500">
          Room : <code className="rounded bg-gray-200 px-2 py-1">{roomId}</code>
        </p>
        <p className="mt-4 text-sm text-gray-400">
          Double panneau CodeMirror + Rendu — à implémenter
        </p>
      </div>
    </div>
  );
}
