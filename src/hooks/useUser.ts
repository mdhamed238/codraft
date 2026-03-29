import { generateUUID } from "@/lib/uuid";
import { useEffect, useState } from "react";
import { getUser, saveUser as persistUser, type User } from "@/lib/userStore";

interface UseUserResult {
  user: User | null;
  isLoading: boolean;
  saveUser: (username: string) => Promise<void>;
}

export function useUser(): UseUserResult {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getUser().then((stored) => {
      if (!cancelled) {
        setUser(stored);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveUser(username: string) {
    const uuid = generateUUID();
    await persistUser(username, uuid);
    setUser({ username, uuid });
  }

  return { user, isLoading, saveUser };
}
