export type Role = "owner" | "editor" | "viewer";

export type TokenStatus =
  | "pending"
  | "valid"
  | "invalid-token"
  | "owner-absent";

export type ResolveRoleResult =
  | { status: "valid"; role: Role }
  | { status: "invalid-token" }
  | { status: "owner-absent" };

export interface UserAwareness {
  name: string;
  uuid: string;
  color: string;
  role: Role;
}

export interface OwnerAwareness extends UserAwareness {
  accessToken: string | null;
  accessType: "view" | "edit";
}

export interface CommentObject {
  id: string;
  authorName: string;
  authorUUID: string;
  anchorStart: number;
  anchorEnd: number;
  text: string;
  quotedText: string;
  createdAt: number;
  isResolved: boolean;
}

export interface DocumentMeta {
  id: string;
  isOwner: boolean;
  role: Role;
  createdAt: number;
  accessToken?: string;
  accessType?: "view" | "edit";
}
