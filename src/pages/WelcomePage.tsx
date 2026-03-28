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
    <div className="min-h-screen grid place-items-center bg-surface-0 p-6">
      <div className="w-full max-w-md min-w-[320px]">
        {/* Logo block */}
        <div className="flex items-center justify-center rounded-2xl bg-brand-900 px-8 py-8">
          <h1 className="text-xl font-bold text-white">CoDraft</h1>
        </div>

        {/* Tagline */}
        <p className="py-4 text-center text-[15px] text-[#757575]">
          Co-écrivez en temps réel. Sans compte.
        </p>

        {/* Form card */}
        <div className="rounded-2xl border border-border bg-white px-8 py-8">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label
              htmlFor="username"
              className="text-[16px] font-medium text-gray-900"
            >
              Choisissez un pseudo
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ex: Alice"
              maxLength={20}
              className="w-full rounded-lg border-2 border-accent-500 px-4 py-2.5 text-[15px] outline-none focus:ring-1 focus:ring-accent-500"
              autoFocus
            />
            <p className="text-[13px] text-[#a0a0a0]">
              3 à 20 caractères, pas de compte requis
            </p>
            {error && <p className="text-[13px] text-red-500">{error}</p>}
            <Button
              type="submit"
              loading={submitting}
              className="w-full justify-center rounded-lg text-[17px]"
            >
              Commencer
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
