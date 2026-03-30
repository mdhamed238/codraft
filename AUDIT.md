# CoDraft Codebase Audit Report

## Executive Summary
This audit covers the logic, permissions, and data management systems in the CoDraft project. The application implements a collaborative document editor with P2P synchronization via Yjs. **Several critical and moderate issues were identified that require attention.**

---

## CRITICAL ISSUES

### 1. **CRITICAL: Peer Token Validation Vulnerability**
**Location:** `src/lib/yjs.ts` - `resolveRole()` function

**Issue:** The token validation has a logic flaw when the owner goes offline:
```typescript
// Priority 2: no owner, but a validated peer is relaying the token
for (const [, state] of states) {
  const s = state as Partial<OwnerAwareness>;
  if (s.role !== "owner" && s.accessToken && peerToken === s.accessToken) {
    // Token relay from peer
    return { status: "valid", role };
  }
}
```

**Problem:** Any connected peer can relay the owner's token to validate other peers. A malicious peer could:
- Observe tokens from connected editors
- Share valid tokens with unauthorized users
- Bypass the owner's access control

**Severity:** CRITICAL  
**Impact:** Unauthorized document access  
**Recommendation:** 
- Only the owner should validate tokens against the source-of-truth
- When owner is offline, use saved role + local token validation
- Consider adding a token signature/proof mechanism

---

### 2. **CRITICAL: Missing Permission Check for Rollback Operations**
**Location:** `src/hooks/useVersionHistory.ts` - `rollback()` function

**Issue:** No permission validation before allowing version rollback:
```typescript
const rollback = useCallback(
  async (version: VersionRecord) => {
    if (!ydoc || !docId) return;
    // NO CHECK: if (role !== "editor" && role !== "owner") return;
    restoreVersion(ydoc, version.snapshotData);
    await refresh();
  },
  [ydoc, docId, userName, refresh],
);
```

**Problem:** A "viewer" can call rollback if they have access to the UI. The component guards the UI button, but the function itself is unprotected and could be called from:
- Browser DevTools console
- Network inspection
- Direct hook invocation

**Severity:** CRITICAL  
**Impact:** Viewers can permanently alter document history  
**Recommendation:** Add explicit role validation:
```typescript
const rollback = useCallback(
  async (version: VersionRecord) => {
    if (!ydoc || !docId) return;
    if (role !== "editor" && role !== "owner") {
      console.warn("Unauthorized rollback attempt");
      return;
    }
    restoreVersion(ydoc, version.snapshotData);
    // ...
  },
  [ydoc, docId, role, userName, refresh],
);
```

---

### 3. **CRITICAL: Missing Comment Creation Permission Check**
**Location:** `src/pages/EditorPage.tsx` - Comment modal + `useComments.ts`

**Issue:** The `addComment` function has no role validation:
```typescript
const addComment = useCallback(
  (
    author: { name: string; uuid: string },
    anchorStart: number,
    anchorEnd: number,
    text: string,
    quotedText: string,
  ) => {
    // NO PERMISSION CHECK
    ydoc.getMap<string>("comments").set(id, JSON.stringify(stored));
  },
  [ydoc],
);
```

**Problem:** The UI hides comment creation for viewers, but:
- The function is exported and can be called directly
- No Yjs-level access control validates the caller's role
- A viewer could add comments via console/DevTools

**Severity:** CRITICAL  
**Impact:** Viewers can create comments (should be editors/owners only)  
**Recommendation:** Either:
1. Add role tracking to comments and validate server-side, OR
2. Implement Yjs sub-docs with access control, OR
3. Add a permission token to comment operations

---

## MAJOR ISSUES

### 4. **MAJOR: Token Status Race Condition**
**Location:** `src/hooks/useYDoc.ts` - `handleAwareness()` logic

**Issue:** Peer token validation status can transition incorrectly:
```typescript
if (result.status === "invalid-token") {
  validatedRef.current = false;
  setPeerTokenStatus("invalid-token");
} else if (validatedRef.current) {
  setPeerTokenStatus("valid");  // BUG: could re-apply previous token
} else if (savedRole) {
  setPeerRole(savedRole);
  setPeerTokenStatus("valid");  // Uses stale savedRole
}
```

**Scenario:**
1. Owner comes online, validates token ✓
2. Owner goes offline
3. Another peer joins (owner still absent)
4. Code falls through to `savedRole` but `savedRole` might be "viewer" from a previous session
5. Incorrect role is applied

**Severity:** MAJOR  
**Impact:** Wrong permissions after peer churn  
**Recommendation:** 
- Explicitly track "last validated role" separately from "saved role"
- Add a "validation timestamp" to prevent stale role reuse

---

### 5. **MAJOR: Version Snapshot Data Integrity Not Validated**
**Location:** `src/lib/versionRestore.ts`

**Issue:** No validation of snapshot integrity:
```typescript
export function restoreVersion(doc: Y.Doc, snapshotData: Uint8Array): void {
  const oldContent = getContentFromSnapshot(doc, snapshotData);
  // No validation that snapshotData is actually a valid Yjs snapshot
  const ytext = getContent(doc);
  doc.transact(() => {
    ytext.delete(0, ytext.length);
    ytext.insert(0, oldContent);
  });
}
```

**Problem:** 
- Corrupted snapshot data could cause exceptions or unexpected behavior
- No error handling - exceptions would crash the document editor
- Snapshots stored in IndexedDB could be tampered with (client-side)

**Severity:** MAJOR  
**Impact:** Data loss, DoS via malformed snapshot  
**Recommendation:**
```typescript
export function restoreVersion(doc: Y.Doc, snapshotData: Uint8Array): void {
  try {
    const snapshot = Y.decodeSnapshot(snapshotData);
    const oldContent = getContentFromSnapshot(doc, snapshotData);
    const ytext = getContent(doc);
    doc.transact(() => {
      ytext.delete(0, ytext.length);
      ytext.insert(0, oldContent);
    });
  } catch (e) {
    console.error("Failed to restore version:", e);
    throw new Error("Version restoration failed - corrupt snapshot data");
  }
}
```

---

### 6. **MAJOR: Deletion Propagation Delay**
**Location:** `src/lib/yjs.ts` - `deleteDocument()` function

**Issue:** Hard-coded 400ms delay before WebRTC connection cleanup:
```typescript
export async function deleteDocument(roomId: string): Promise<void> {
  // ...
  const webrtc = createWebRTCProvider(doc, roomId);
  await new Promise<void>((resolve) => setTimeout(resolve, 400));  // MAGIC NUMBER
  webrtc.destroy();
}
```

**Problems:**
1. On slow networks, 400ms is insufficient for deletion broadcast
2. Peers might still be connecting when deletion is broadcast
3. No confirmation that deletion was actually propagated
4. Server timeout could disconnect WebRTC before broadcast completes

**Severity:** MAJOR  
**Impact:** Some peers miss deletion notification, can still edit deleted docs  
**Recommendation:**
- Use `whenSynced` event or add a broadcast confirmation mechanism
- Make timeout configurable based on network conditions
- Log timeout/propagation failures

---

### 7. **MAJOR: DocumentAccess Not Tied to Document Version**
**Location:** `src/lib/userStore.ts` + `src/pages/EditorPage.tsx`

**Issue:** Access tokens are stored per-document globally:
```typescript
export async function saveDocumentAccess(
  docId: string,
  access: DocumentAccess,
): Promise<void> {
  // Stored in userStore, NOT in version history
  // If a document is deleted and recreated, old tokens still work
}
```

**Scenario:**
1. User shares document with token `abc123`
2. Owner deletes document
3. Owner recreates new document with same ID (UUID collision)
4. Old token `abc123` still grants access to new document

**Severity:** MAJOR  
**Impact:** Unintended access to recreated documents  
**Recommendation:**
- Include document creation timestamp in token validation
- Store access metadata with document (not separately in userStore)
- Invalidate all tokens on document deletion

---

## MODERATE ISSUES

### 8. **MODERATE: Comment Anchors Break on Concurrent Edits**
**Location:** `src/hooks/useComments.ts` - `toAbsolute()` function

**Issue:** Relative position conversion can fail silently:
```typescript
function toAbsolute(doc: Y.Doc, relJson: unknown): number | null {
  try {
    const rel = Y.createRelativePositionFromJSON(relJson);
    const abs = Y.createAbsolutePositionFromRelativePosition(rel, doc);
    return abs?.index ?? null;  // Returns null on failure
  } catch {
    return null;  // Silent failure
  }
}

// Then in buildComments():
if (start == null || end == null) return;  // Comment is silently dropped
```

**Problem:**
- Comments silently disappear when text around them is deleted
- No user notification
- Comment appears lost but still exists in Yjs map
- Next time anchors resolve, comment might reappear elsewhere

**Severity:** MODERATE  
**Impact:** Confusing UX, data inconsistency  
**Recommendation:**
- Track "orphaned" comments separately
- Show user notification when comments are detached
- Allow recovery/manual deletion of orphaned comments

---

### 9. **MODERATE: No Limit on Comment Count**
**Location:** `src/hooks/useComments.ts`

**Issue:** No constraints on comment creation:
```typescript
const addComment = useCallback((author, start, end, text) => {
  // No max-comments-per-doc check
  // No max-comment-length check
  // No rate limiting
  ydoc.getMap<string>("comments").set(id, JSON.stringify(stored));
}, [ydoc]);
```

**Problem:**
- Malicious peer could spam thousands of comments
- Causes Yjs document to balloon in size
- Other peers would experience performance degradation
- IndexedDB storage could be exhausted

**Severity:** MODERATE  
**Impact:** DoS via comment spam  
**Recommendation:**
```typescript
const MAX_COMMENTS = 500;
const MAX_COMMENT_LENGTH = 5000;

const addComment = useCallback((author, start, end, text, quotedText) => {
  const comments = ydoc.getMap<string>("comments");
  if (comments.size >= MAX_COMMENTS) {
    throw new Error("Maximum comments reached");
  }
  if (text.length > MAX_COMMENT_LENGTH) {
    throw new Error("Comment too long");
  }
  // ... add comment
}, [ydoc]);
```

---

### 10. **MODERATE: Presence Data Pollution**
**Location:** `src/lib/yjs.ts` - `setPeerAwareness()`

**Issue:** Presence data includes unnecessary tokens:
```typescript
export function setPeerAwareness(
  provider: WebrtcProvider,
  user: { name: string; uuid: string },
  role: Role,
  relay?: { accessToken: string; accessType: "view" | "edit" },
): void {
  provider.awareness.setLocalState({
    // ...
    ...(relay && {
      accessToken: relay.accessToken,  // EXPOSED IN AWARENESS
      accessType: relay.accessType,
    }),
  });
}
```

**Problem:**
- Access tokens are broadcast in awareness data (visible to all peers)
- Peers can observe each other's tokens
- Combined with token relay vulnerability (Issue #1), enables privilege escalation

**Severity:** MODERATE  
**Impact:** Token exposure  
**Recommendation:**
- Never include tokens in awareness
- Use a separate out-of-band authentication mechanism
- Validate tokens server-side, not peer-to-peer

---

### 11. **MODERATE: Version History Not Encrypted**
**Location:** `src/lib/versionStore.ts`

**Issue:** Version snapshots stored unencrypted in IndexedDB:
```typescript
export async function saveVersion(record: VersionRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readwrite").objectStore(STORE)
      .put(record);  // Stored in plain IndexedDB
    // ...
  });
}
```

**Problem:**
- Any script with access to IndexedDB can read version history
- XSS vulnerability could expose all document versions
- Indexed DB is client-side, not secured like localStorage with httpOnly flag
- Browser extensions can read IndexedDB

**Severity:** MODERATE  
**Impact:** Version history exposure to XSS/extensions  
**Recommendation:**
- Implement client-side encryption before storage
- Use a dedicated library like TweetNaCl.js for encryption
- Properly handle encryption keys (avoid storing in localStorage)

---

### 12. **MODERATE: User UUID Not Validated on Rejoin**
**Location:** `src/hooks/useUser.ts`

**Issue:** UUID is regenerated per user but never validated:
```typescript
export function useUser(): UseUserResult {
  const [user, setUser] = useState<User | null>(null);
  
  async function saveUser(username: string) {
    const uuid = generateUUID();  // Generated once, then stored
    await persistUser(username, uuid);
  }
  // ...
}
```

**Problem:**
- No UUID validation on application load
- User could modify IndexedDB and change their UUID
- No way to reliably track user identity across sessions
- Could cause audit/comment attribution issues

**Severity:** MODERATE  
**Impact:** User identity spoofing  
**Recommendation:**
- Implement server-side user identity (requires backend)
- Add UUID signature or HMAC validation
- Or accept this is client-side only and document the limitation

---

## MINOR ISSUES & AMBIGUITIES

### 13. **MINOR: Inconsistent Role Representation**
**Location:** `src/lib/documentStore.ts` + `src/pages/DashboardPage.tsx`

**Issue:** Documents have both `isOwner` (boolean) and `role` (string):
```typescript
export interface DocRecord {
  id: string;
  title: string;
  isOwner: boolean;  // Could be derived from role
  role: Role;
  // ...
}
```

**Problem:**
- Two sources of truth for the same information
- Risk of inconsistency (isOwner=true but role="editor")
- Unnecessary storage overhead

**Recommendation:**
- Use only `role: Role` and derive `isOwner` from it
- Add a migration to consolidate existing data

---

### 14. **MINOR: No Validation of Updated Fields**
**Location:** `src/pages/EditorPage.tsx` - title persistence

**Issue:** Document metadata updated without validation:
```typescript
useEffect(() => {
  if (!effectiveRoomId || title === "CoDraft") return;
  let cancelled = false;
  void getDocument(effectiveRoomId).then((doc) => {
    if (cancelled || !doc || doc.title === title) return;
    void saveDocument({ ...doc, title, updatedAt: Date.now() });
  });
}, [title, effectiveRoomId]);
```

**Problems:**
- No max-length check on title (extracted from markdown H1)
- No escaping/sanitization
- Can write arbitrary data to IndexedDB
- Could cause rendering issues

**Recommendation:**
```typescript
const sanitizedTitle = title
  .substring(0, 255)
  .replace(/[<>"&]/g, c => ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', '&': '&amp;' })[c]);
```

---

### 15. **MINOR: Version Cleanup Algorithm Could Lose Important Versions**
**Location:** `src/lib/versionCleanup.ts`

**Issue:** Algorithm only deletes oldest auto-versions:
```typescript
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

  const toDelete = autoVersions.slice(0, Math.min(toRemoveCount, autoVersions.length));
  // Delete oldest auto-versions
}
```

**Problem:**
- If user creates many manual versions, auto-versions might be needed but are deleted first
- Better approach: keep most recent of each type proportionally

**Recommendation:**
```typescript
const autoToDelete = Math.min(autoOverflow, toRemoveCount);
const manualToDelete = toRemoveCount - autoToDelete;
if (manualToDelete > 0) {
  const manualVersions = versions.filter(v => v.type === "manual").sort(...);
  // Also delete oldest manual versions if necessary
}
```

---

### 16. **MINOR: Missing Error Boundaries**
**Location:** Throughout the codebase

**Issue:** No error boundaries or error handling for:
- Markdown rendering errors (`renderMarkdown()`)
- Version preview failures
- IndexedDB transaction failures
- Yjs synchronization issues

**Recommendation:**
- Implement React error boundaries
- Add try-catch blocks around critical operations
- Provide user-facing error messages

---

### 17. **MINOR: Unclear "Pre-restauration" Label in French**
**Location:** `src/hooks/useVersionHistory.ts`

**Issue:** Comment says "Pre-restauration" but intent is unclear:
```typescript
label: `Pre-restauration — ${new Date().toLocaleString("fr-FR")}`,
```

**Ambiguity:** Is this "before restoration" (i.e., backup) or "pre-restoration"?

**Recommendation:** Use clearer label like "Sauvegarde avant restauration"

---

### 18. **MINOR: No Rate Limiting on Document Creation**
**Location:** `src/pages/DashboardPage.tsx` - `handleCreate()`

**Issue:** Users can spam document creation:
```typescript
async function handleCreate() {
  // No rate limiting
  const doc: DocRecord = { ... };
  await saveDocument(doc);
  // ...
}
```

**Impact:** Could exhaust IndexedDB quota  
**Recommendation:** Add rate limiting (e.g., max 1 doc per 100ms)

---

### 19. **MINOR: Ambiguous "owner-absent" State**
**Location:** `src/pages/EditorPage.tsx` banner logic

**Issue:** When owner is offline, the UI shows:
```
"Document indisponible. En attente du propriétaire..."
```

But what happens if:
- Owner will never come back online?
- Owner's browser crashed permanently?
- Owner's device was lost?

**Ambiguity:** Users don't know if they should wait or if access is truly unavailable

**Recommendation:** Add timeout or indicator (e.g., "Last seen 2 hours ago")

---

### 20. **MINOR: No Audit Log for Destructive Operations**
**Location:** Document/version deletion operations

**Issue:** No audit trail for:
- Who deleted a document
- When comments were deleted
- Version rollbacks

**Recommendation:** 
- Add an audit log (even client-side) to IndexedDB
- Include user UUID, operation, timestamp
- Show audit trail in UI for critical operations

---

## DATA MANAGEMENT OBSERVATIONS

### Positive Aspects:
✅ **Yjs CRDT** provides excellent real-time sync  
✅ **IndexedDB persistence** ensures offline-first capability  
✅ **WebRTC P2P** avoids central server dependency  
✅ **Relative positioning** for comments is a good pattern  
✅ **Snapshot versioning** allows rollback capability  

### Concerns:
⚠️ **Client-side only** - all security is bypassable  
⚠️ **No server validation** - P2P token validation is insufficient  
⚠️ **No encryption** - documents visible to extensions/XSS  
⚠️ **No backup** - deleted docs are gone forever (except snapshots)  
⚠️ **IndexedDB quota** - no monitoring or warning  

---

## RECOMMENDATIONS BY PRIORITY

### Priority 1 (Fix Immediately):
1. Add role validation to `rollback()` function (Issue #2)
2. Add permission check to `addComment()` (Issue #3)
3. Fix token relay vulnerability (Issue #1)
4. Add error handling to snapshot restoration (Issue #5)

### Priority 2 (Fix Soon):
5. Improve token state management (Issue #4)
6. Add version limits (Issue #9)
7. Implement deletion propagation confirmation (Issue #6)
8. Add comment orphan handling (Issue #8)

### Priority 3 (Consider):
9. Implement client-side encryption (Issue #11)
10. Fix token leakage in awareness (Issue #10)
11. Consolidate role representation (Issue #13)
12. Add audit logging (Issue #20)

---

## TESTING RECOMMENDATIONS

### Unit Tests Needed:
- Token validation logic (all scenarios)
- Role permission checks
- Version cleanup algorithm
- Comment anchor resolution edge cases

### Integration Tests Needed:
- Multi-peer access control (3+ peers with different roles)
- Owner offline/online transitions
- Comment creation with concurrent edits
- Version rollback with active peers

### Security Tests Needed:
- DevTools console exploitation
- Token relay attack scenarios
- XSS payload handling
- IndexedDB tampering detection

---

## CONCLUSION

The CoDraft application demonstrates solid architectural choices for a collaborative editor, but has **3 critical security issues** that should be addressed before production use:

1. **Peer token relay vulnerability** allows unauthorized access
2. **Missing permission checks** on rollback and comments
3. **Token validation bypass** when owner goes offline

Additionally, **6 major issues** around data integrity, race conditions, and access control need remediation.

The application is suitable for **learning/demonstration** purposes but requires security hardening for **sensitive data** use cases.

**Recommended next steps:**
1. ✅ Address 3 critical issues (estimated 4-6 hours)
2. ✅ Add comprehensive permission validation (estimated 3-4 hours)
3. ✅ Implement server-side validation (requires backend, estimated 8-10 hours)
4. ✅ Add encryption & audit logging (estimated 6-8 hours)
