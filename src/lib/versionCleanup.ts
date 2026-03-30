import * as Y from "yjs";
import { getVersions } from "@/lib/yjs";
import {
  deserializeVersionRecord,
  type VersionRecord,
} from "@/lib/versionStore";

const MAX_VERSIONS_PER_DOC = 50;
const MAX_AUTO_VERSIONS = 40;

export function enforceVersionLimit(ydoc: Y.Doc): void {
  const map = getVersions(ydoc);
  const versions: VersionRecord[] = [];
  map.forEach((json) => {
    try {
      versions.push(deserializeVersionRecord(json));
    } catch {
      // skip malformed entries
    }
  });
  if (versions.length <= MAX_VERSIONS_PER_DOC) return;

  const autoVersions = versions
    .filter((v) => v.type === "auto")
    .sort((a, b) => a.createdAt - b.createdAt);

  const autoOverflow = autoVersions.length - MAX_AUTO_VERSIONS;
  const totalOverflow = versions.length - MAX_VERSIONS_PER_DOC;
  const toRemoveCount = Math.max(autoOverflow, totalOverflow);
  const toDelete = autoVersions.slice(
    0,
    Math.min(toRemoveCount, autoVersions.length),
  );

  ydoc.transact(() => {
    for (const v of toDelete) {
      map.delete(v.id);
    }
  });
}
