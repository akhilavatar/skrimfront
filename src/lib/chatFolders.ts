/**
 * src/lib/chatFolders.ts
 *
 * Phase 4c: chat folders ("Work", "Family", custom names). This is local
 * UI organizational metadata ONLY — which folder (if any) a chat id is
 * filed under. It does not touch message content, does not import from
 * e2e/*, and is never sent over the signaling WebSocket: ChatThreadScreen
 * only ever ws.send()s "join"/live-chat-message/message-recall/
 * message-edit/view-once-opened, none of which carry folder data, and
 * this module has no network calls of its own.
 *
 * Mirrors chatLock.ts's shape (localStorage-backed, chatId-keyed,
 * cross-component reactivity via a window event) rather than introducing
 * a new store or a parallel conversation list.
 */

export interface ChatFolder {
  id: string;
  name: string;
  emoji: string;
}

const FOLDERS_KEY = 'skrimchat_chat_folders';
const ASSIGNMENTS_KEY = 'skrimchat_chat_folder_assignments';
export const CHAT_FOLDERS_CHANGED_EVENT = 'skrimchat_chat_folders_changed';

function readFolders(): ChatFolder[] {
  try {
    const raw = localStorage.getItem(FOLDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeFolders(folders: ChatFolder[]): void {
  localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
  window.dispatchEvent(new Event(CHAT_FOLDERS_CHANGED_EVENT));
}

function readAssignments(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ASSIGNMENTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeAssignments(assignments: Record<string, string>): void {
  localStorage.setItem(ASSIGNMENTS_KEY, JSON.stringify(assignments));
  window.dispatchEvent(new Event(CHAT_FOLDERS_CHANGED_EVENT));
}

export function getFolders(): ChatFolder[] {
  return readFolders();
}

export function createFolder(name: string, emoji = '📁'): ChatFolder {
  const trimmed = name.trim();
  const folder: ChatFolder = { id: `folder_${Date.now()}`, name: trimmed, emoji };
  writeFolders([...readFolders(), folder]);
  return folder;
}

export function renameFolder(folderId: string, name: string): void {
  const trimmed = name.trim();
  if (!trimmed) return;
  writeFolders(readFolders().map(f => (f.id === folderId ? { ...f, name: trimmed } : f)));
}

/** Deletes a folder and un-files every chat that was in it (chats themselves are untouched). */
export function deleteFolder(folderId: string): void {
  writeFolders(readFolders().filter(f => f.id !== folderId));
  const assignments = readAssignments();
  let changed = false;
  for (const chatId of Object.keys(assignments)) {
    if (assignments[chatId] === folderId) {
      delete assignments[chatId];
      changed = true;
    }
  }
  if (changed) writeAssignments(assignments);
}

export function getFolderForChat(chatId?: string | null): string | null {
  if (!chatId) return null;
  return readAssignments()[chatId] || null;
}

/** Files a chat into a folder, or un-files it if folderId is null. */
export function setChatFolder(chatId: string, folderId: string | null): void {
  const assignments = readAssignments();
  if (folderId) {
    assignments[chatId] = folderId;
  } else {
    delete assignments[chatId];
  }
  writeAssignments(assignments);
}

export function getChatIdsInFolder(folderId: string): string[] {
  const assignments = readAssignments();
  return Object.keys(assignments).filter(chatId => assignments[chatId] === folderId);
}
