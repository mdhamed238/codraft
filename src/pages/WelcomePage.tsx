import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui";
import { useUser } from "@/hooks/useUser";

export default function WelcomePage() {
  const { user, isLoading, saveUser } = useUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/";

  if (isLoading) return null;
  if (user) return <Navigate to={redirectTo} replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = username.trim();
    if (trimmed.length < 3 || trimmed.length > 20) {
      setError("Le pseudo doit contenir entre 3 et 20 caractères.");
      return;
    }
    setError("");
    setSubmitting(true);
    await saveUser(trimmed);
    navigate(redirectTo, { replace: true });
  }

  return (
    <div className="min-h-screen grid place-items-center bg-gray-50 p-6">
      <div className="w-full max-w-2xl min-w-[320px] rounded-2xl border border-border bg-white p-12 shadow-sm">
        <h1 className="text-3xl font-bold text-gray-900">
          Bienvenue sur CoDraft
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          Choisissez un pseudo pour commencer.
        </p>
        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="username"
              className="text-sm font-medium text-gray-700"
            >
              Pseudo
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ex: alice"
              maxLength={20}
              className="w-full rounded-lg border border-border px-4 py-2.5 text-sm outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
              autoFocus
            />
            {error && <p className="text-xs text-red-500">{error}</p>}
          </div>
          <div>
            <Button type="submit" loading={submitting}>
              Continuer
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
