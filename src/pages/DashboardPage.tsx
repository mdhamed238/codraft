import { Link } from "react-router-dom";

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900">CoDraft</h1>
        <p className="mt-2 text-lg text-gray-500">
          Éditeur Markdown collaboratif
        </p>
        <Link
          to="/doc/test-room"
          className="mt-6 inline-block rounded-lg bg-blue-600 px-6 py-2 text-white hover:bg-blue-700"
        >
          Ouvrir l&apos;éditeur de test
        </Link>
        <p className="mt-4 text-sm text-gray-400">Dashboard — à implémenter</p>
      </div>
    </div>
  );
}
