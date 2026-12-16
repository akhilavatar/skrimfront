import { COLORS } from '../constants/colors';
import { useEscapeKey } from '../hooks/useEscapeKey';
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Image as ImageIcon, Video, Film, UserRound, BarChart3, Folder, Music, MapPin, X, File, Play, ChevronLeft, Gamepad2, Loader2, Check } from 'lucide-react';
import { triggerGalleryPicker } from '../lib/permissions/galleryPermission';
import { uploadToS3 } from '../lib/services/s3Upload';
import { triggerNativeFilePicker } from '../lib/permissions/filePicker';
import { encryptFileBlob, MAX_ENCRYPTABLE_FILE_BYTES } from '../lib/e2e/fileEncryption';
import { getTrendingSongs, TrendingSong, MediaApiError } from '../lib/mediaApi';
import { placeForCoords, areaLabel } from '../lib/geoApi';
import { requestCurrentPosition, checkLocationSupport, LocationCoords, LocationPermissionStatus } from '../lib/permissions/locationPermission';

interface Props {
  onSendPhoto: (photo: any) => void;
  onSendVideo: (video: any) => void;
  onSendFile: (file: any) => void;
  onSendSong: (song: any) => void;
  onSendLocation: (location: any) => void;
  onOpenGamePicker?: () => void;
  onOpenContactPicker?: () => void;
  onOpenPollCreator?: () => void;
  onClose: () => void;
}

// Low round 2 (CON-B70): one line-icon set and one palette style for every
// circle (the Video icon is a film clip so it doesn't look like a video call).
const ATTACH_OPTIONS = [
  { id: 'photo', icon: Camera, label: 'Photo' },
  { id: 'video', icon: Film, label: 'Video' },
  { id: 'file', icon: Folder, label: 'File' },
  { id: 'song', icon: Music, label: 'Song' },
  { id: 'location', icon: MapPin, label: 'Location' },
  { id: 'game', icon: Gamepad2, label: 'Game' },
  { id: 'contact', icon: UserRound, label: 'Contact' },
  { id: 'poll', icon: BarChart3, label: 'Poll' },
];



// Purely decorative tile colors for the real Trending Songs catalog
// (GET /media/trending-songs has no color field of its own) — cycled by
// index, not fabricated content.
const TRENDING_SONG_COLORS = ['#8B0000', '#B8860B', '#4B0082', '#DC143C', '#006400', '#1E3A8A'];

export function AttachmentPicker({ onSendPhoto, onSendVideo, onSendFile, onSendSong, onSendLocation, onOpenGamePicker, onOpenContactPicker, onOpenPollCreator, onClose }: Props) {
  const [step, setStep] = useState<'menu' | 'photo' | 'photo_preview' | 'video' | 'file' | 'song' | 'location'>('menu');
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [caption, setCaption] = useState('');
  const [filter, setFilter] = useState('Original');
  // Medium round 13 (CON-B42): one tap sends once; the button shows it's busy.
  const [sending, setSending] = useState(false);
  const [viewOnce, setViewOnce] = useState(false);

  const createdUrlsRef = React.useRef<string[]>([]);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [trendingSongs, setTrendingSongs] = useState<TrendingSong[]>([]);
  const [trendingSongsLoading, setTrendingSongsLoading] = useState(false);
  // CON-B41/B66: Escape goes back to the menu, or closes it from the menu.
  useEscapeKey(true, () => { if (step === 'menu') onClose(); else setStep('menu'); });
  const [trendingSongsError, setTrendingSongsError] = useState<string | null>(null);
  const [previewPlayingId, setPreviewPlayingId] = useState<string | null>(null);
  const previewAudioRef = React.useRef<HTMLAudioElement | null>(null);

  const trackUrl = (url: string) => {
    createdUrlsRef.current.push(url);
    return url;
  };

  // Real GET /media/trending-songs catalog — replaces the old hardcoded
  // MOCK_SONGS list. Loaded once when the song step is opened.
  React.useEffect(() => {
    if (step !== 'song') return;
    let cancelled = false;
    setTrendingSongsLoading(true);
    setTrendingSongsError(null);
    getTrendingSongs()
      .then(songs => {
        if (cancelled) return;
        setTrendingSongs(songs);
        setTrendingSongsLoading(false);
      })
      .catch(err => {
        if (cancelled) return;
        setTrendingSongsLoading(false);
        setTrendingSongs([]);
        setTrendingSongsError(err instanceof MediaApiError && err.code === 'not_configured'
          ? 'Trending songs aren\'t available right now.'
          : 'Couldn\'t load trending songs.');
      });
    return () => { cancelled = true; };
  }, [step]);

  React.useEffect(() => {
    return () => { previewAudioRef.current?.pause(); };
  }, []);

  // Real location sharing (replaces the old hardcoded "Nellore, Andhra
  // Pradesh"). 'idle' never auto-requests the browser permission prompt —
  // the user must explicitly tap "Share My Location" first, after seeing
  // why it's being asked. Once granted, our server looks up the place name
  // (village, district, state — India only; never stored) so the chat card
  // reads "Kovur, Nellore, Andhra Pradesh" instead of bare coordinates. If
  // the lookup fails the real coordinates are still shared, just unnamed.
  const [locationState, setLocationState] = useState<'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported'>('idle');
  const [locationCoords, setLocationCoords] = useState<LocationCoords | null>(null);
  const [locationErrorMsg, setLocationErrorMsg] = useState<string | null>(null);
  const [locationPlace, setLocationPlace] = useState<string | null>(null);

  const handleRequestLocation = () => {
    setLocationState('requesting');
    setLocationErrorMsg(null);
    requestCurrentPosition(
      (coords) => {
        setLocationCoords(coords);
        setLocationState('granted');
        setLocationPlace(null);
        placeForCoords(coords).then((a) => { if (a) setLocationPlace(areaLabel(a)); });
      },
      (status: LocationPermissionStatus, errorMsg?: string) => {
        setLocationState(status === 'unsupported' ? 'unsupported' : 'denied');
        setLocationErrorMsg(errorMsg || null);
      },
      true
    );
  };

  const togglePreview = (songId: string, previewUrl: string | null) => {
    if (!previewUrl) return;
    if (previewPlayingId === songId) {
      previewAudioRef.current?.pause();
      setPreviewPlayingId(null);
      return;
    }
    previewAudioRef.current?.pause();
    const audio = new Audio(previewUrl);
    audio.onended = () => setPreviewPlayingId(null);
    previewAudioRef.current = audio;
    audio.play().catch(() => {});
    setPreviewPlayingId(songId);
  };

  /**
   * Phase 5: encrypts the file client-side (fresh random AES-256-GCM key
   * per file — see fileEncryption.ts for why) BEFORE it ever reaches
   * uploadToS3, so S3/CDN only ever stores ciphertext. The key/IV never
   * get uploaded anywhere — they're returned here so the caller can send
   * them to the peer through the E2E session (ChatThreadScreen.tsx), the
   * only place they ever travel outside this device.
   */
  const encryptAndUpload = async (file: File, id: string) => {
    if (file.size > MAX_ENCRYPTABLE_FILE_BYTES) {
      setSizeError(`File too large to send encrypted (max ${Math.round(MAX_ENCRYPTABLE_FILE_BYTES / (1024 * 1024))}MB).`);
      return null;
    }
    setSizeError(null);
    const encrypted = await encryptFileBlob(file);
    const uploadResult = await uploadToS3(encrypted.ciphertext, 'chat-media', id, file.name);
    return {
      cdnUrl: uploadResult.url,
      fileKeyB64: encrypted.keyB64,
      fileIvB64: encrypted.ivB64,
      mimeType: file.type || 'application/octet-stream'
    };
  };

  React.useEffect(() => {
    return () => {
      createdUrlsRef.current.forEach(url => {
        try {
          URL.revokeObjectURL(url);
        } catch (err) {
          console.warn('Failed to revoke URL:', err);
        }
      });
    };
  }, []);
  
  const renderContent = () => {
    switch (step) {
      case 'menu':
        return (
          <div className="grid grid-cols-3 gap-y-6 gap-x-4 pt-8 px-8 pb-32">
            {ATTACH_OPTIONS.map((opt) => (
              <motion.button 
                key={opt.id}
                whileTap={{ scale: 0.9 }}
                className="flex flex-col items-center gap-2"
                onClick={() => {
                  if (opt.id === 'game') {
                    onOpenGamePicker?.();
                  } else if (opt.id === 'contact') {
                    onOpenContactPicker?.();
                  } else if (opt.id === 'poll') {
                    onOpenPollCreator?.();
                  } else {
                    setUploadError(null);
                    setStep(opt.id as any);
                  }
                }}
              >
                <div className="w-14 h-14 rounded-full bg-[#00F0FF]/10 border border-[#00F0FF]/30 flex items-center justify-center shadow-[0_0_14px_rgba(0,240,255,0.15)]">
                  <opt.icon size={24} className="text-[#00F0FF]" aria-hidden />
                </div>
                <span className="text-[11px] text-white font-medium">{opt.label}</span>
              </motion.button>
            ))}
          </div>
        );
      case 'photo':
        return (
          <div className="flex flex-col h-full bg-skrim-surface-2">
            <div className="flex justify-between items-center px-4 py-3 border-b border-white/5">
              <h3 className="text-white font-bold">📷 Send Photo</h3>
              <button onClick={onClose} aria-label="Close" className="tap-44 -mr-2 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10"><X size={20}/></button>
            </div>
            <div className="p-4 flex gap-2">
              <button onClick={async () => {
                const files = await triggerNativeFilePicker({ accept: 'image/*', multiple: false });
                if (files && files.length > 0) {
                  const objectUrl = trackUrl(URL.createObjectURL(files[0]));
                  setSelectedItem({ id: `upload-${Date.now()}`, uri: objectUrl, isUpload: true, file: files[0] });
                  setStep('photo_preview');
                }
              }} className="flex-1 py-2 bg-white/10 rounded-lg text-white font-medium text-sm flex items-center justify-center gap-2"><Camera size={16}/> Camera</button>
              <button onClick={async () => {
                const files = await triggerGalleryPicker({ accept: 'image/*', multiple: false });
                if (files && files.length > 0) {
                  const objectUrl = trackUrl(URL.createObjectURL(files[0]));
                  setSelectedItem({ id: `upload-${Date.now()}`, uri: objectUrl, isUpload: true, file: files[0] });
                  setStep('photo_preview');
                }
              }} className="flex-1 py-2 bg-white/10 rounded-lg text-white font-medium text-sm flex items-center justify-center gap-2"><ImageIcon size={16}/> Gallery</button>
            </div>
            <p className="px-4 pb-32 text-[12px] text-white/40 text-center">Take a photo or pick one from your gallery.</p>
          </div>
        );
      case 'photo_preview':
        return (
          <div className="flex flex-col h-full bg-skrim-surface-2">
            <div className="flex justify-between items-center px-4 py-3 border-b border-white/5">
              <button onClick={() => setStep('photo')} className="tap-44 -ml-2 px-2 text-white flex items-center"><ChevronLeft size={20}/> Back</button>
              <button 
                disabled={sending}
                aria-busy={sending}
                onClick={async () => {
                  if (sending) return;
                  setSending(true);
                  try {
                  let finalPhoto: any = { ...selectedItem, caption: viewOnce ? '' : caption, filter, viewOnce };
                  if (selectedItem.isUpload && selectedItem.file) {
                    try {
                      // `uri` stays the LOCAL blob: URL (selectedItem.uri) for
                      // this device's own instant preview — the CDN now only
                      // ever holds ciphertext, so it must never become the
                      // rendered `uri`. See encryptAndUpload's doc comment.
                      const encMeta = await encryptAndUpload(selectedItem.file, selectedItem.id);
                      if (!encMeta) return; // size-limit error already shown via sizeError
                      Object.assign(finalPhoto, encMeta);
                    } catch (err) {
                      console.warn("Encrypted chat photo upload failed — refusing to send a peer-invisible message", err);
                      setUploadError('Upload failed, please try again.');
                      return;
                    }
                  }
                  setUploadError(null);
                  onSendPhoto(finalPhoto);
                  setViewOnce(false);
                  onClose();
                  } finally {
                    setSending(false);
                  }
                }}
                className="btn-primary text-sm !min-h-[40px] !py-1.5"
              >
                {sending ? <><Loader2 size={16} className="animate-spin" /> Sending…</> : <><Check size={16} /> Send</>}
              </button>
            </div>
            <div className="flex-1 flex flex-col p-4 items-center overflow-y-auto pb-8">
               {selectedItem.isUpload ? (
                 <img
                   src={selectedItem.uri || null}
                   alt="preview"
                   className="w-full max-w-[200px] aspect-[4/5] rounded-xl object-cover mb-4 transition-all duration-300"
                   style={{
                     filter: filter === 'Vivid' ? 'saturate(200%)' : filter === 'Cool' ? 'hue-rotate(90deg)' : filter === 'Warm' ? 'sepia(50%)' : 'none'
                   }}
                 />
               ) : (
                 <div 
                   className="w-full max-w-[280px] aspect-[4/5] rounded-xl flex items-center justify-center text-8xl mb-4 transition-all duration-300"
                   style={{ 
                     backgroundColor: selectedItem.color,
                     filter: filter === 'Vivid' ? 'saturate(200%)' : filter === 'Cool' ? 'hue-rotate(90deg)' : filter === 'Warm' ? 'sepia(50%)' : 'none'
                   }}
                 >
                   {selectedItem.emoji}
                 </div>
               )}
               <input
                 type="text"
                 placeholder="✏️ Add a caption..."
                 value={caption}
                 onChange={e => setCaption(e.target.value)}
                 className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-neon-purple mb-4"
               />
               {sizeError && <p className="w-full text-red-400 text-xs -mt-3 mb-4">{sizeError}</p>}
               {uploadError && <p className="w-full text-red-400 text-xs -mt-3 mb-4">⚠️ {uploadError}</p>}
               <div className="relative z-10 flex gap-2 w-full overflow-x-auto no-scrollbar shrink-0" role="radiogroup" aria-label="Photo filter">
                 {['Original', 'Vivid', 'Cool', 'Warm'].map(f => (
                   <button 
                     key={f}
                     role="radio"
                     aria-checked={filter === f}
                     onClick={() => setFilter(f)}
                     className={`chip shrink-0 ${filter === f ? 'chip-selected' : ''}`}
                   >
                     {f}
                   </button>
                 ))}
               </div>

               {/* View once toggle */}
               <div
                 onClick={() => setViewOnce(v => !v)}
                 className={`mt-3 w-full flex items-center justify-between px-4 py-3 rounded-xl border cursor-pointer transition-all ${viewOnce ? 'bg-neon-purple/15 border-neon-purple/50' : 'bg-white/5 border-white/10'}`}
               >
                 <div className="flex items-center gap-2">
                   <span className="text-lg">👁️</span>
                   <div>
                     <p className={`text-sm font-bold ${viewOnce ? 'text-white' : 'text-white/70'}`}>View once</p>
                     <p className="text-xs text-white/40">Disappears after recipient views it</p>
                   </div>
                 </div>
                 <div className={`w-10 h-6 rounded-full transition-all relative ${viewOnce ? 'bg-neon-purple' : 'bg-white/20'}`}>
                   <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${viewOnce ? 'left-5' : 'left-1'}`} />
                 </div>
               </div>
            </div>
          </div>
        );
      case 'video':
        return (
          <div className="flex flex-col h-full bg-skrim-surface-2">
            <div className="flex justify-between items-center px-4 py-3 border-b border-white/5">
              <h3 className="text-white font-bold">📹 Send Video</h3>
              <button onClick={onClose} aria-label="Close" className="tap-44 -mr-2 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10"><X size={20}/></button>
            </div>
            <div className="p-4">
              {uploadError && <p className="w-full text-red-400 text-xs mb-2">⚠️ {uploadError}</p>}
              <button onClick={async () => {
                const files = await triggerGalleryPicker({ accept: 'video/*', multiple: false });
                if (files && files.length > 0) {
                  const file = files[0];
                  const objectUrl = trackUrl(URL.createObjectURL(file));
                  const id = `upload-${Date.now()}`;

                  let finalVideo: any = { id, uri: objectUrl, isUpload: true, duration: '0:05' };
                  try {
                    const encMeta = await encryptAndUpload(file, id);
                    if (!encMeta) return; // size-limit error already shown via sizeError
                    Object.assign(finalVideo, encMeta);
                  } catch (err) {
                    console.warn("Encrypted chat video upload failed — refusing to send a peer-invisible message", err);
                    setUploadError('Upload failed, please try again.');
                    return;
                  }

                  setUploadError(null);
                  onSendVideo(finalVideo);
                  onClose();
                }
              }} className="w-full py-2 bg-white/10 rounded-lg text-white font-medium text-sm flex items-center justify-center gap-2"><Video size={16}/> Choose from Gallery</button>
            </div>
            <p className="px-4 pb-32 text-[12px] text-white/40 text-center">Record a video or choose one from your gallery.</p>
          </div>
        );
      case 'file':
        return (
          <div className="flex flex-col h-full bg-skrim-surface-2">
            <div className="flex justify-between items-center px-4 py-3 border-b border-white/5">
              <h3 className="text-white font-bold">📁 Choose File</h3>
              <button onClick={onClose} aria-label="Close" className="tap-44 -mr-2 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10"><X size={20}/></button>
            </div>
            <div className="p-4">
              {uploadError && <p className="w-full text-red-400 text-xs mb-2">⚠️ {uploadError}</p>}
              <button onClick={async () => {
                const files = await triggerNativeFilePicker({ accept: '*/*', multiple: false });
                if (files && files.length > 0) {
                  const file = files[0];
                  const objectUrl = trackUrl(URL.createObjectURL(file));
                  const id = `upload-${Date.now()}`;
                  const sizeKb = file.size / 1024;
                  const sizeLabel = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${Math.round(sizeKb)} KB`;
                  const computedType = file.type.includes('pdf') ? 'pdf' : file.type.includes('image') ? 'image' : 'file';

                  let finalFile: any = { name: file.name, size: sizeLabel, uri: objectUrl, isUpload: true, fileType: computedType, type: computedType, id };
                  try {
                    const encMeta = await encryptAndUpload(file, id);
                    if (!encMeta) return; // size-limit error already shown via sizeError
                    Object.assign(finalFile, encMeta);
                  } catch (err) {
                    console.warn("Encrypted chat file upload failed — refusing to send a peer-invisible message", err);
                    setUploadError('Upload failed, please try again.');
                    return;
                  }

                  setUploadError(null);
                  onSendFile(finalFile);
                  onClose();
                }
              }} className="w-full py-2 bg-white/10 rounded-lg text-white font-medium text-sm flex items-center justify-center gap-2"><Folder size={16}/> Browse Files</button>
            </div>
            <p className="px-4 pb-32 text-[12px] text-white/40 text-center">Pick any file from your phone (up to 50 MB).</p>
          </div>
        );
      case 'song':
        return (
          <div className="flex flex-col h-full bg-skrim-surface-2">
            <div className="flex justify-between items-center px-4 py-3 border-b border-white/5">
              <h3 className="text-white font-bold flex items-center gap-2"><Music size={18} className="text-neon-purple-text" /> Share a Song</h3>
              <button onClick={onClose} aria-label="Close" className="tap-44 -mr-2 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10"><X size={20}/></button>
            </div>
            <div className="p-4">
              {uploadError && <p className="w-full text-red-400 text-xs mb-2">⚠️ {uploadError}</p>}
              {sizeError && <p className="w-full text-red-400 text-xs mb-2">{sizeError}</p>}
              <button
                onClick={async () => {
                  const files = await triggerNativeFilePicker({ accept: 'audio/*', multiple: false });
                  if (files && files.length > 0) {
                    const file = files[0];
                    const objectUrl = trackUrl(URL.createObjectURL(file));
                    const fileNameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
                    const id = `upload-${Date.now()}`;

                    let finalSong: any = {
                      title: fileNameWithoutExt,
                      movie: 'Local Audio',
                      artist: 'Uploaded',
                      duration: '3:00',
                      color: COLORS.primary.neonPurpleGradient,
                      uri: objectUrl,
                      isUpload: true
                    };
                    try {
                      // Same real encrypt-then-upload path photo/video/file
                      // already use — the CDN only ever stores ciphertext;
                      // the recipient decrypts back to a playable blob: URL
                      // via ChatThreadScreen.tsx's existing attachment
                      // decrypt effect (now also covers 'song').
                      const encMeta = await encryptAndUpload(file, id);
                      if (!encMeta) return; // size-limit error already shown via sizeError
                      Object.assign(finalSong, encMeta);
                    } catch (err) {
                      console.warn("Encrypted song upload failed — refusing to send a peer-invisible message", err);
                      setUploadError('Upload failed, please try again.');
                      return;
                    }

                    setUploadError(null);
                    onSendSong(finalSong);
                    onClose();
                  }
                }}
                className="w-full py-2 bg-white/10 hover:bg-white/15 rounded-lg text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Music size={16}/> Upload Audio File
              </button>
            </div>
            <div className="px-4 py-2 text-xs uppercase font-bold text-white/40 tracking-wider">Trending Songs</div>
            <div className="flex-1 overflow-y-auto px-4 pb-32">
              {trendingSongsLoading ? (
                <div className="flex items-center justify-center py-8 text-white/40 text-sm">Loading…</div>
              ) : trendingSongsError ? (
                <div className="flex items-center justify-center py-8 text-white/40 text-sm text-center px-4">{trendingSongsError}</div>
              ) : trendingSongs.filter(s => s.previewUrl).length === 0 ? (
                // Low round 2 (CON-B41): songs that can't be played are hidden.
                <div className="flex items-center justify-center py-8 text-white/60 text-sm text-center px-4">No songs with a preview yet. You can share your own audio file above.</div>
              ) : (
                <div className="flex flex-col gap-3">
                  {trendingSongs.filter(s => s.previewUrl).map((s, i) => (
                    <div key={s.id} className="flex gap-3 p-3 glass-panel rounded-2xl">
                       <div className="w-16 h-16 rounded-xl flex items-center justify-center shadow-lg" style={{ backgroundImage: `linear-gradient(135deg, ${TRENDING_SONG_COLORS[i % TRENDING_SONG_COLORS.length]}, rgba(0,0,0,0.35))` }}><Music size={24} className="text-white/80"/></div>
                       <div className="flex-1 flex flex-col justify-center">
                          <span className="text-white font-bold text-sm tracking-tight">{s.title}</span>
                          <span className="text-white/60 text-xs">{s.artist}</span>
                          <div className="flex gap-2 mt-2">
                             <button
                               disabled={!s.previewUrl}
                               aria-label={previewPlayingId === s.id ? `Stop preview of ${s.title}` : `Play preview of ${s.title}`}
                               onClick={() => togglePreview(s.id, s.previewUrl)}
                               className="min-h-[36px] text-xs bg-white/10 px-3 rounded-full text-white disabled:opacity-40 disabled:cursor-not-allowed"
                             >
                               <Play size={12} className="inline mr-1" />{s.previewUrl ? (previewPlayingId === s.id ? 'Playing…' : 'Preview') : 'No preview'}
                             </button>
                             <button
                               onClick={() => {
                                 onSendSong({
                                   title: s.title,
                                   movie: '',
                                   artist: s.artist,
                                   duration: '',
                                   color: TRENDING_SONG_COLORS[i % TRENDING_SONG_COLORS.length],
                                   previewUrl: s.previewUrl,
                                   isUpload: false
                                 });
                                 onClose();
                               }}
                               className="btn-primary !min-h-[36px] !py-1 !px-4 text-xs"
                             >
                               Share
                             </button>
                          </div>
                       </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      case 'location':
        return (
          <div className="flex flex-col h-full bg-skrim-surface-2">
            <div className="flex justify-between items-center px-4 py-3 border-b border-white/5 z-10">
              <h3 className="text-white font-bold">📍 Share Location</h3>
              <button onClick={onClose} aria-label="Close" className="tap-44 -mr-2 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10"><X size={20}/></button>
            </div>
            <div className="flex-1 relative flex flex-col">
               <div className="flex-1 bg-gradient-to-br from-green-500/20 to-teal-600/30 w-full relative flex items-center justify-center overflow-hidden">
                 <div className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
                 {locationState === 'granted' ? (
                   <div className="relative text-red-500 pb-8 animate-bounce"><MapPin size={48} fill="currentColor" className="text-white"/></div>
                 ) : locationState === 'requesting' ? (
                   <div className="text-white/60 text-sm">Getting your location…</div>
                 ) : (
                   <MapPin size={40} className="text-white/20" />
                 )}
               </div>
               <div className="h-52 bg-skrim-surface-2 p-4 pb-28 flex flex-col justify-between border-t border-white/10">
                 {locationState === 'idle' && (
                   <>
                     <div>
                       <h4 className="text-white font-bold text-sm mb-1">Share your real, current location</h4>
                       <p className="text-white/50 text-xs">SkrimChat will ask your browser for permission to read your device's GPS position, just for this one share. Your exact coordinates will be sent to the recipient — nothing is stored or sent anywhere else.</p>
                     </div>
                     {checkLocationSupport() ? (
                       <button
                         onClick={handleRequestLocation}
                         className="w-full py-2 bg-neon-purple rounded-lg text-white font-bold text-sm shadow-[0_0_10px_rgba(176,38,255,0.4)] flex justify-center items-center gap-2"
                       >
                         <MapPin size={16}/> Allow & Share My Location
                       </button>
                     ) : (
                       <p className="text-red-400 text-xs text-center">Location isn't supported on this device/browser.</p>
                     )}
                   </>
                 )}

                 {locationState === 'requesting' && (
                   <div className="flex-1 flex items-center justify-center">
                     <p className="text-white/50 text-sm">Waiting for permission…</p>
                   </div>
                 )}

                 {(locationState === 'denied' || locationState === 'unsupported') && (
                   <>
                     <div>
                       <h4 className="text-red-400 font-bold text-sm mb-1">Couldn't get your location</h4>
                       <p className="text-white/50 text-xs">{locationState === 'unsupported' ? 'Your browser doesn\'t support location sharing.' : (locationErrorMsg || 'Permission was denied. Enable location access for this site in your browser settings to share your real location.')}</p>
                     </div>
                     {locationState === 'denied' && (
                       <button
                         onClick={handleRequestLocation}
                         className="w-full py-2 bg-white/10 rounded-lg text-white font-bold text-sm flex justify-center items-center gap-2"
                       >
                         Try Again
                       </button>
                     )}
                   </>
                 )}

                 {locationState === 'granted' && locationCoords && (
                   <>
                     <div>
                       <h4 className="text-white font-bold text-sm">Your current location</h4>
                       {locationPlace && <p className="text-white text-xs">{locationPlace}</p>}
                       <p className="text-white/50 text-xs font-mono">{locationCoords.lat.toFixed(5)}°, {locationCoords.lon.toFixed(5)}°</p>
                     </div>
                     <button
                       onClick={() => { onSendLocation({ lat: locationCoords.lat, lon: locationCoords.lon, ...(locationPlace ? { name: locationPlace, country: 'India' } : {}) }); onClose(); }}
                       className="w-full py-2 bg-neon-purple rounded-lg text-white font-bold text-sm shadow-[0_0_10px_rgba(176,38,255,0.4)] flex justify-center items-center gap-2"
                     >
                       Share <ChevronLeft className="rotate-180" size={16}/>
                     </button>
                   </>
                 )}
               </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[100] flex flex-col justify-end">
      <motion.div 
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} 
      />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="sheet-panel w-full relative z-50 bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl border-t border-white/10 shadow-2xl overflow-hidden"
        style={{ height: step === 'menu' ? 'auto' : '450px' }}
      >
        {renderContent()}
      </motion.div>
    </div>
  );
}
