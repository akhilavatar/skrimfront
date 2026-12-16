/**
 * src/components/PortfolioEntryComposer.tsx
 *
 * Create/edit sheet for a single Portfolio entry (Phase 13). Follows the
 * newer isOpen/onClose sheet idiom used by DeviceSessionsSettingsSheet.tsx.
 * Media upload mirrors PulseScreen.tsx's composer pattern: read the picked
 * file as a data URL for an immediate local preview, then attempt a real
 * uploadToS3 at save time. A failed upload surfaces a real, visible error
 * and aborts the save — it deliberately does NOT fall back to saving the
 * raw local data: URL as mediaUrl, since that would silently persist a
 * broken/oversized value.
 */

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Briefcase, Image as ImageIcon, Link as LinkIcon, Loader2 } from 'lucide-react';
import { uploadToS3 } from '../lib/services/s3Upload';
import { usePortfolioStore, type PortfolioEntry } from '../store/portfolioStore';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  username: string;
  editingEntry?: PortfolioEntry | null;
}

export function PortfolioEntryComposer({ isOpen, onClose, username, editingEntry }: Props) {
  const { addEntry, updateEntry } = usePortfolioStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [mediaPreview, setMediaPreview] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTitle(editingEntry?.title || '');
    setDescription(editingEntry?.description || '');
    setExternalLink(editingEntry?.externalLink || '');
    setMediaPreview(editingEntry?.mediaUrl || '');
    setMediaFile(null);
    setError('');
  }, [isOpen, editingEntry]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMediaFile(file);
    const reader = new FileReader();
    reader.onload = () => setMediaPreview(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!title.trim() || !description.trim() || saving) return;
    setSaving(true);
    setError('');
    try {
      let mediaUrl = mediaPreview;
      if (mediaFile) {
        try {
          const id = editingEntry?.id || `portfolio_${Date.now()}`;
          const result = await uploadToS3(mediaFile, 'portfolio-media', id, mediaFile.name);
          mediaUrl = result.url;
        } catch (err) {
          console.warn('Portfolio media upload failed', err);
          setError('Failed to upload cover image. Please try again.');
          setSaving(false);
          return;
        }
      }

      // Links are saved as https:// (people often type just "github.com/me").
      const rawLink = externalLink.trim();
      const link = rawLink && !/^https?:\/\//i.test(rawLink) ? `https://${rawLink}` : rawLink.replace(/^http:\/\//i, 'https://');
      const payload = {
        title: title.trim(),
        description: description.trim(),
        // When editing, an empty value clears it; when adding, it's just left out.
        mediaUrl: mediaUrl || (editingEntry ? '' : undefined),
        externalLink: link || (editingEntry ? '' : undefined),
      };

      if (editingEntry) {
        await updateEntry(username, editingEntry.id, payload);
      } else {
        await addEntry(username, payload);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save portfolio entry');
    } finally {
      setSaving(false);
    }
  };

  const canSave = title.trim().length > 0 && description.trim().length > 0 && !saving;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[90vh] bg-skrim-surface rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden"
          >
            <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
            <div className="px-6 flex items-center gap-3 pb-4 shrink-0 border-b border-white/5">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-neon-blue" /> {editingEntry ? 'Edit Entry' : 'New Portfolio Entry'}
              </h2>
              <button aria-label="Close" onClick={onClose} className="ml-auto p-2 hover:bg-white/10 rounded-full transition-colors text-white/70">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4 overflow-y-auto pb-12">
              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-2xl text-xs text-red-300">
                  {error}
                </div>
              )}

              <label className="relative w-full aspect-video rounded-2xl border border-dashed border-white/20 bg-white/5 flex items-center justify-center overflow-hidden cursor-pointer group">
                {mediaPreview ? (
                  <img src={mediaPreview} alt="Cover preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-white/40 group-hover:text-white/60 transition">
                    <ImageIcon className="w-8 h-8" />
                    <span className="text-xs font-medium">Add cover image (optional)</span>
                  </div>
                )}
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-white/50 uppercase tracking-wider">Title</label>
                <input
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Brand redesign for Acme Co."
                  maxLength={100}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-neon-purple/50"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-white/50 uppercase tracking-wider">Description</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="What was this project? What did you do?"
                  maxLength={600}
                  rows={4}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-neon-purple/50 resize-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-white/50 uppercase tracking-wider">External link (optional)</label>
                <div className="relative">
                  <LinkIcon className="w-4 h-4 text-white/30 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    value={externalLink}
                    onChange={e => setExternalLink(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-neon-purple/50"
                  />
                </div>
              </div>

              <button
                onClick={handleSave}
                disabled={!canSave}
                className="w-full mt-2 min-h-12 py-3 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#00F0FF] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {saving ? 'Saving…' : editingEntry ? 'Save Changes' : 'Add to Portfolio'}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
