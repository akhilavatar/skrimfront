import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, Plus, Folder } from 'lucide-react';
import { ChatFolder, getFolders, createFolder, setChatFolder } from '../lib/chatFolders';

interface Props {
  chatId: string;
  currentFolderId: string | null;
  onClose: () => void;
}

const FOLDER_EMOJIS = ['📁', '💼', '👨‍👩‍👧‍👦', '🎮', '📚', '⭐', '🔥', '💜'];

export function FolderPickerSheet({ chatId, currentFolderId, onClose }: Props) {
  const [folders, setFolders] = useState<ChatFolder[]>(() => getFolders());
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState(FOLDER_EMOJIS[0]);

  const choose = (folderId: string | null) => {
    setChatFolder(chatId, folderId);
    onClose();
  };

  const handleCreate = () => {
    if (!newName.trim()) return;
    const folder = createFolder(newName, newEmoji);
    setFolders(getFolders());
    setCreating(false);
    setNewName('');
    choose(folder.id);
  };

  return (
    <div className="fixed inset-0 z-[10001] flex items-end justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="relative w-full max-w-md bg-[#0F0F16] border-t border-white/10 rounded-t-3xl px-5 pt-4 pb-8 max-h-[75vh] overflow-y-auto"
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4" />
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-bold text-lg">Move to Folder</h2>
          <button aria-label="Close" onClick={onClose} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <button
            onClick={() => choose(null)}
            className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-white/5 transition-colors text-left"
          >
            <div className="w-9 h-9 rounded-full bg-white/5 flex items-center justify-center shrink-0">
              <Folder className="w-4 h-4 text-gray-400" />
            </div>
            <span className="flex-1 text-white text-sm font-medium">No Folder</span>
            {currentFolderId === null && <Check className="w-4 h-4 text-neon-purple" />}
          </button>

          {folders.map(folder => (
            <button
              key={folder.id}
              onClick={() => choose(folder.id)}
              className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-white/5 transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-full bg-neon-purple/10 flex items-center justify-center shrink-0 text-base">
                {folder.emoji}
              </div>
              <span className="flex-1 text-white text-sm font-medium truncate">{folder.name}</span>
              {currentFolderId === folder.id && <Check className="w-4 h-4 text-neon-purple" />}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {creating ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 flex flex-col gap-3 overflow-hidden"
            >
              <div className="flex gap-2 flex-wrap">
                {FOLDER_EMOJIS.map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => setNewEmoji(emoji)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-base transition-colors ${newEmoji === emoji ? 'bg-neon-purple/30 border border-neon-purple/60' : 'bg-white/5 border border-transparent'}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <input
                type="text"
                autoFocus
                value={newName}
                onChange={e => setNewName(e.target.value.slice(0, 30))}
                placeholder="Folder name"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-neon-purple/60"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => { setCreating(false); setNewName(''); }}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 text-white/70 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!newName.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-neon-purple-2 to-neon-purple text-white text-sm font-bold disabled:opacity-40"
                >
                  Create
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.button
              onClick={() => setCreating(true)}
              className="mt-2 w-full flex items-center gap-3 px-3 py-3 rounded-xl border border-dashed border-white/15 hover:bg-white/5 transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-full bg-white/5 flex items-center justify-center shrink-0">
                <Plus className="w-4 h-4 text-gray-400" />
              </div>
              <span className="text-white/70 text-sm font-medium">New Folder</span>
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
