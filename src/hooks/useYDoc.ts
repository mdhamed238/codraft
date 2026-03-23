import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Doc as YDoc } from "yjs";
import type { WebrtcProvider } from "y-webrtc";
import {
  createYDoc,
  createWebRTCProvider,
  createIndexedDBProvider,
} from "@/lib/yjs";

interface UseYDocReturn {
  ydoc: YDoc;
  provider: WebrtcProvider | null;
  isSynced: boolean;
}

/**
 * Hook that creates and manages a Y.Doc with WebRTC + IndexedDB providers.
 * Cleans up on unmount.
 */
export function useYDoc(roomId: string): UseYDocReturn {
  const [ydoc] = useState<YDoc>(() => createYDoc());
  const providerRef = useRef<WebrtcProvider | null>(null);
  const listenersRef = useRef(new Set<() => void>());
  const [isSynced, setIsSynced] = useState(false);

  const subscribe = (callback: () => void) => {
    listenersRef.current.add(callback);
    return () => {
      listenersRef.current.delete(callback);
    };
  };

  const getSnapshot = () => providerRef.current;

  const provider = useSyncExternalStore(subscribe, getSnapshot, () => null);

  useEffect(() => {
    const listeners = listenersRef.current;
    const persistence = createIndexedDBProvider(ydoc, roomId);
    persistence.on("synced", () => setIsSynced(true));

    const webrtcProvider = createWebRTCProvider(ydoc, roomId);
    providerRef.current = webrtcProvider;
    listeners.forEach((cb) => cb());

    return () => {
      webrtcProvider.destroy();
      persistence.destroy();
      providerRef.current = null;
      listeners.forEach((cb) => cb());
    };
  }, [ydoc, roomId]);

  return { ydoc, provider, isSynced };
}
