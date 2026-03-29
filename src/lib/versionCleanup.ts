import {
  getVersionsByDoc,
  deleteVersion,
  type VersionRecord,
} from "@/lib/versionStore";

const MAX_VERSIONS_PER_DOC = 50;
const MAX_AUTO_VERSIONS = 40;

export async function enforceVersionLimit(docId: string): Promise<void> {
  const versions = await getVersionsByDoc(docId);
  if (versions.length <= MAX_VERSIONS_PER_DOC) return;

  const autoVersions = versions
    .filter((v: VersionRecord) => v.type === "auto")
    .sort((a: VersionRecord, b: VersionRecord) => a.createdAt - b.createdAt);

  const autoOverflow = autoVersions.length - MAX_AUTO_VERSIONS;
  const totalOverflow = versions.length - MAX_VERSIONS_PER_DOC;
  const toRemoveCount = Math.max(autoOverflow, totalOverflow);

  const toDelete = autoVersions.slice(
    0,
    Math.min(toRemoveCount, autoVersions.length),
  );
  for (const v of toDelete) {
    await deleteVersion(v.id);
  }
}
