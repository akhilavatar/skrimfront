import { COLORS } from '../constants/colors';
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { takePendingPostFile } from '../lib/postHandoff';
import { X, Type, Camera, Image as ImageIcon, Sparkles, Wand2, Plus, Globe, Users, Music, HelpCircle, BarChart3, Link2, Timer, Repeat, Star, Check, Smile, Box, Frame } from 'lucide-react';
import { SKRIM_REACTIONS } from '../lib/mock/mockData';
import { SPARK_MOODS } from '../lib/mock/skrimAlgorithm';
import { MusicPicker } from './MusicPicker';
import { getCloseFriends } from '../lib/privacyApi';
import type { SparkVisibility } from '../lib/pulseContentApi';
import { compressImage } from '../lib/services/mediaStorage';
import { uploadToS3 } from '../lib/services/s3Upload';
import { scanMedia } from '../lib/services/contentModeration';
import { useModerationLogStore } from '../store/moderationLogStore';
import { useSignalStore } from '../store/signalStore';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { triggerGalleryPicker } from '../lib/permissions/galleryPermission';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { ensureUploadedMusic } from '../lib/musicUpload';
import { moodInfo } from '../lib/moods';
import { readSparkPrefs, saveSparkPrefs } from '../lib/pulse/round6';
import { getFollowing, getFollowers } from '../lib/userProfileApi';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import { STICKER_3D_IDS, STICKER_3D_META, STICKER_SPOTS, MAX_STICKERS_3D, type Sticker3DId } from '../lib/three/stickerList';
import { Sticker3DLayer } from './three/Sticker3DLayer';
import { FRAME_3D_META } from './three/Frame3D';
import { FRAME_3D_IDS, type Frame3D as Frame3DId } from '../lib/sparkDecorations';

// Resolves raw @handles typed into a Spark against mockUsers so a mention
// signal can carry a real display name and avatar. Dedupes by handle
// and drops the poster's own handle so self-mentions don't self-notify.
function resolveSparkMentions(rawHandles: string[], selfUsername?: string) {
  const self = (selfUsername || '').replace('@', '').toLowerCase();
  const seen = new Set<string>();
  const resolved: { user: string; handle: string; avatar: string }[] = [];

  rawHandles.forEach((raw) => {
    const clean = raw.replace('@', '').toLowerCase();
    if (!clean || clean === self || seen.has(clean)) return;
    seen.add(clean);

    const match: any = null;
    resolved.push({
      user: match?.displayName || raw.replace('@', ''),
      handle: `@${clean}`,
      avatar: match?.avatar || DEFAULT_AVATAR,
    });
  });

  return resolved;
}

/** A video's real length in seconds (undefined if the browser can't tell). */
function readVideoDuration(url: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    try {
      const v = document.createElement('video');
      v.preload = 'metadata';
      const done = (d?: number) => { v.removeAttribute('src'); resolve(d && isFinite(d) && d > 0 ? Math.round(d * 10) / 10 : undefined); };
      v.onloadedmetadata = () => done(v.duration);
      v.onerror = () => done(undefined);
      setTimeout(() => done(undefined), 4000);
      v.src = url;
    } catch { resolve(undefined); }
  });
}

interface SparkCreatorProps {
  isOpen: boolean;
  onClose: () => void;
  /** Resolves false when the Spark couldn't be posted — the composer then stays open. */
  onPost: (sparkData: any) => boolean | void | Promise<boolean | void>;
  /** When opened to respond to a Challenge sticker, who challenged + what they said. */
  respondingToChallenge?: { challengerHandle: string; challengeText: string } | null;
  /** When opened to respond to an "Add Yours" chain, the prompt text + chain id to link under. */
  respondingToChain?: { prompt: string; chainId: string } | null;
}

export function SparkCreator({ isOpen, onClose, onPost, respondingToChallenge, respondingToChain }: SparkCreatorProps) {
  const currentUser = useCurrentUser();
  const sparkThemes = [
    { id: "theme_1", gradient: `linear-gradient(135deg, #8B5CF6, ${COLORS.semantic.info})` },
    { id: "theme_2", gradient: "linear-gradient(135deg, #7F1D1D, #991B1B)" },
    { id: "theme_3", gradient: "linear-gradient(135deg, #1F2937, #111827)" },
    { id: "theme_4", gradient: "linear-gradient(135deg, #EA580C, #C2410C)" },
    { id: "theme_5", gradient: "linear-gradient(135deg, #1D4ED8, #1E40AF)" },
    { id: "theme_6", gradient: "linear-gradient(135deg, #16A34A, #15803D)" },
    { id: "theme_7", gradient: "linear-gradient(135deg, #9333EA, #7E22CE)" },
    { id: "theme_8", gradient: "linear-gradient(135deg, #DB2777, #BE185D)" }
  ];

  const [mode, setMode] = useState<'select' | 'text' | 'media'>('select');
  const [text, setText] = useState('');
  const [caption, setCaption] = useState('');
  const [selectedTheme, setSelectedTheme] = useState(sparkThemes[0]);
  const [isChallenge, setIsChallenge] = useState(false);
  const [isCollab, setIsCollab] = useState(false);
  const [collabPartner, setCollabPartner] = useState<any>(null);
  const [asyncMockUsers, setAsyncMockUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  // Your real people (who you follow + who follows you) for Collab and
  // @mention suggestions — this used to be a list of sample users, which is
  // empty in the real app, so the Collab picker showed nobody.
  useEffect(() => {
    let active = true;
    const fetchUsers = async () => {
      setLoadingUsers(true);
      const me = resolveMyUserId();
      const [a, b] = await Promise.all([
        getFollowing(me, { limit: 200 }).catch(() => []),
        getFollowers(me, { limit: 200 }).catch(() => []),
      ]);
      const seen = new Set<string>();
      const people: any[] = [];
      for (const p of [...a, ...b] as any[]) {
        if (!p?.userId || p.userId === me || seen.has(p.userId)) continue;
        seen.add(p.userId);
        people.push({ id: p.userId, username: p.username || '', displayName: p.displayName || p.username || 'SkrimChat user', avatar: p.avatarUrl || DEFAULT_AVATAR });
      }
      if (active) {
        setAsyncMockUsers(people.filter((u) => u.username));
        setLoadingUsers(false);
      }
    };
    if (isOpen) fetchUsers();
    return () => { active = false; };
  }, [isOpen]);

  const [searchQuery, setSearchQuery] = useState('');
  const [isPosting, setIsPosting] = useState(false);

  // Optional, from the shared mood set ('' = no mood). Saved as the mood's id, e.g. 'hype'.
  const [mood, setMood] = useState('');
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showAdjustPanel, setShowAdjustPanel] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('none');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [audience, setAudience] = useState<'Everyone' | 'Followers' | 'Close Friends'>('Everyone');
  const [showAudiencePicker, setShowAudiencePicker] = useState(false);
  // Real Close Friends count (privacyApi.ts's `close_friends` table, keyed
  // by real userId) — gates the "you haven't starred anyone yet" warning
  // below. Best-effort: an unconfigured/offline backend just shows no
  // warning rather than blocking the composer.
  const [closeFriendsCount, setCloseFriendsCount] = useState<number | null>(null);
  // Low round 6 (SPK-B12): only ask while the composer is open.
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    getCloseFriends()
      .then((rows) => { if (active) setCloseFriendsCount(rows.length); })
      .catch(() => { if (active) setCloseFriendsCount(null); });
    return () => { active = false; };
  }, [isOpen]);
  // Low round 6 (SPK-B12): a short note at the top in place of a blocking notify().
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<number | null>(null);
  const notify = (msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 3000);
  };
  const [selectedMedia, setSelectedMedia] = useState<{ type: string, url: string, file?: File } | null>(null);

  // ── New sticker state ──────────────────────────────────────────────────
  const [activeStickerPanel, setActiveStickerPanel] = useState<
    'qna' | 'quiz' | 'slider' | 'link' | 'countdown' | 'addYours' | 'threeD' | 'frame' | null
  >(null);
  // 3D round S2: a frame with depth around the Spark.
  const [frame3d, setFrame3d] = useState<Frame3DId | null>(null);

  // 3D round S1: up to 3 of SkrimChat's own 3D stickers.
  const [stickers3d, setStickers3d] = useState<Sticker3DId[]>([]);

  // Q&A sticker
  const [qnaPrompt, setQnaPrompt] = useState('Ask me anything!');
  const [qnaEnabled, setQnaEnabled] = useState(false);

  // Quiz sticker
  const [quizEnabled, setQuizEnabled] = useState(false);
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState<string[]>(['', '']);
  const [quizCorrectIndex, setQuizCorrectIndex] = useState(0);

  // Emoji slider sticker
  const [sliderEnabled, setSliderEnabled] = useState(false);
  const [sliderEmoji, setSliderEmoji] = useState('🔥');
  const [sliderPrompt, setSliderPrompt] = useState('Rate this!');

  // Link sticker
  const [linkEnabled, setLinkEnabled] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('Tap to view');

  // Countdown sticker
  const [countdownEnabled, setCountdownEnabled] = useState(false);
  const [countdownLabel, setCountdownLabel] = useState('Countdown');
  const [countdownTarget, setCountdownTarget] = useState(''); // datetime-local string

  // Add Yours chain sticker
  const [addYoursEnabled, setAddYoursEnabled] = useState(false);
  const [addYoursPrompt, setAddYoursPrompt] = useState('');
  // Kept up here with the other hooks: a hook below the `if (!isOpen) return null`
  // early exit made opening the creator crash (React error #310).
  const [stickerError, setStickerError] = useState<string | null>(null);


  // Media Tagging State
  const [imageTaggedUsers, setImageTaggedUsers] = useState<any[]>([]);
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [textOverlay, setTextOverlay] = useState<any>(null);
  const [showTextOverlay, setShowTextOverlay] = useState(false);
  const [overlayText, setOverlayText] = useState("");
  const [overlayColor, setOverlayColor] = useState("white");
  const [overlayPos, setOverlayPos] = useState({ x: 50, y: 50 });
  
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [showTrimSlider, setShowTrimSlider] = useState(false);
  const [showMusicPicker, setShowMusicPicker] = useState(false);
  const [selectedMusic, setSelectedMusic] = useState<{ url: string; title: string; start_ms: number; duration_s?: number } | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const mediaVideoRef = useRef<HTMLVideoElement>(null);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleVideoLoad = () => {
    if (mediaVideoRef.current) {
      const d = mediaVideoRef.current.duration;
      if (!isNaN(d) && d > 0) {
        setVideoDuration(d);
        if (trimEnd === 0) setTrimEnd(Math.min(d, 30));
      }
    }
  };

  const handleTimeUpdate = () => {
    if (mediaVideoRef.current && trimEnd > 0) {
      if (mediaVideoRef.current.currentTime >= trimEnd) {
        mediaVideoRef.current.currentTime = trimStart;
        mediaVideoRef.current.play().catch(() => {});
      }
    }
  };

  React.useEffect(() => {
    if (isOpen) {
      // Round 6 (SPK-I01): open straight on the Text tab (Photo or video is the
      // other tab), with the mood and audience used last time.
      setMode('text');
      setText('');
      setCaption('');
      setSelectedTheme(sparkThemes[0]);
      setSelectedMedia(null);
      setIsChallenge(false);
      setIsCollab(false);
      setCollabPartner(null);
      setSearchQuery('');
      setSelectedMusic(null);
      {
        const prefs = readSparkPrefs();
        setAudience(prefs.visibility === 'Followers' || prefs.visibility === 'Close Friends' ? prefs.visibility : 'Everyone');
        setMood(prefs.mood || '');
      }
      setActiveStickerPanel(null);
      setQnaEnabled(false);
      setQnaPrompt('Ask me anything!');
      setQuizEnabled(false);
      setQuizQuestion('');
      setQuizOptions(['', '']);
      setQuizCorrectIndex(0);
      setSliderEnabled(false);
      setSliderEmoji('🔥');
      setSliderPrompt('Rate this!');
      setLinkEnabled(false);
      setLinkUrl('');
      setLinkLabel('Tap to view');
      setCountdownEnabled(false);
      setCountdownLabel('Countdown');
      setCountdownTarget('');
      setAddYoursEnabled(false);
      setAddYoursPrompt('');

      // Pre-fill caption context when opened to respond to something
      if (respondingToChain) {
        setCaption(`Adding mine to "${respondingToChain.prompt}" 🔗`);
      }
    }
  }, [isOpen, respondingToChallenge, respondingToChain]);

  // A picture handed over by another screen (Skrim Rail's travel card) when the creator opens.
  useEffect(() => {
    if (!isOpen) return;
    const handed = takePendingPostFile('spark');
    if (!handed) return;
    takeFile(handed.file);
    if (handed.caption) setCaption(handed.caption);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  }, [isOpen]);

  const [cursorPos, setCursorPos] = useState(0);
  const [suggestionType, setSuggestionType] = useState<'mention' | 'hashtag' | null>(null);
  const [suggestionQuery, setSuggestionQuery] = useState('');

  React.useEffect(() => {
    const val = mode === 'text' ? text : caption;
    const lastAt = val.lastIndexOf('@', cursorPos - 1);
    const lastHash = val.lastIndexOf('#', cursorPos - 1);

    if (lastAt !== -1 && (lastAt > lastHash || lastHash === -1)) {
      const spaceAfterAt = val.slice(lastAt, cursorPos).includes(' ');
      const newlineAfterAt = val.slice(lastAt, cursorPos).includes('\n');
      if (!spaceAfterAt && !newlineAfterAt) {
        setSuggestionType('mention');
        setSuggestionQuery(val.slice(lastAt + 1, cursorPos).toLowerCase());
        return;
      }
    }

    if (lastHash !== -1 && (lastHash > lastAt || lastAt === -1)) {
      const spaceAfterHash = val.slice(lastHash, cursorPos).includes(' ');
      const newlineAfterHash = val.slice(lastHash, cursorPos).includes('\n');
      if (!spaceAfterHash && !newlineAfterHash) {
        setSuggestionType('hashtag');
        setSuggestionQuery(val.slice(lastHash + 1, cursorPos).toLowerCase());
        return;
      }
    }

    setSuggestionType(null);
  }, [text, caption, cursorPos, mode]);

  if (!isOpen) return null;

  const handlePost = async () => {
    if (isPosting) return;
    if (mode === 'text' && !text.trim()) {
      notify("Type something first!");
      return;
    }

    // Auto-moderation gate: scan attached media before this Spark is ever
    // posted. Flagged media blocks the post automatically — no confirmation
    // from the poster and no manual team review is required.
    if (mode !== 'text' && selectedMedia?.url && (selectedMedia.type === 'image' || selectedMedia.type === 'video')) {
      const result = await scanMedia(selectedMedia.url, selectedMedia.type as 'image' | 'video');
      if (result.flagged) {
        useModerationLogStore.getState().logAutoBlock({
          surface: 'spark',
          mediaKind: selectedMedia.type as 'image' | 'video',
          score: result.score,
          categories: result.categories,
          source: result.source,
          userHandle: currentUser?.username,
        });
        notify("This Spark can't be posted because it breaks our adult-content rules.");
        return;
      }
    }
    if (quizEnabled && (!quizQuestion.trim() || quizOptions.filter(o => o.trim()).length < 2)) {
      notify("Add a poll question and at least 2 choices first.");
      return;
    }
    if (linkEnabled && !linkUrl.trim()) {
      notify("Add a link URL first!");
      return;
    }
    if (countdownEnabled && !countdownTarget) {
      notify("Pick a countdown date/time first!");
      return;
    }
    if (addYoursEnabled && !addYoursPrompt.trim()) {
      notify("Add a prompt for people to add their own Spark to!");
      return;
    }

    const textMentions = (mode === 'text' ? text : caption).match(/@[\w_]+/g) || [];
    const mediaMentions = mode !== 'text' ? imageTaggedUsers.map(u => u.username) : [];
    const newSparkId = `spark_${Date.now()}`;

    // A song from "My Audio" only exists on this device until it's uploaded.
    let sparkMusic = selectedMusic;
    try {
      sparkMusic = await ensureUploadedMusic(selectedMusic, 'spark-media', newSparkId);
    } catch (err) {
      console.warn("Spark music upload failed", err);
      notify("Your song couldn't be uploaded, please try again.");
      return;
    }

    let imageUrl = mode !== 'text' && selectedMedia?.type === 'image' ? selectedMedia.url : undefined;
    let videoUrl = mode !== 'text' && selectedMedia?.type === 'video' ? selectedMedia.url : undefined;

    if (mode !== 'text' && selectedMedia?.file) {
      try {
        const uploadResult = await uploadToS3(
          selectedMedia.file,
          'spark-media',
          newSparkId,
          selectedMedia.file.name
        );
        if (selectedMedia.type === 'image') {
          imageUrl = uploadResult.url;
        } else if (selectedMedia.type === 'video') {
          videoUrl = uploadResult.url;
        }
      } catch (err) {
        console.warn("Spark media upload failed", err);
        notify('Upload failed, please try again.');
        return;
      }
    }

    const postData: any = {
      id: newSparkId,
      type: mode === 'text' ? 'text' : selectedMedia?.type || 'image',
      text: mode === 'text' ? text : caption,
      caption: caption,
      mentions: Array.from(new Set([...textMentions, ...mediaMentions])),
      hashtags: (mode === 'text' ? text : caption).match(/#[\p{L}\p{M}\p{N}_]+/gu) || [],
      backgroundTheme: selectedTheme.gradient,
      image: imageUrl,
      video: videoUrl,
      hasAudio: mode !== 'text' && selectedMedia?.type === 'video' ? !isVideoMuted : undefined,
      // The video's real length (it used to be a random 10–24 seconds).
      duration: mode !== 'text' && selectedMedia?.type === 'video' ? (videoDuration > 0 ? Math.round(videoDuration * 10) / 10 : await readVideoDuration(selectedMedia.url)) : undefined,
      textOverlay: mode !== 'text' && selectedMedia?.type === 'image' && overlayText.trim() ? { text: overlayText, position: overlayPos, color: overlayColor, fontSize: 32 } : undefined,
      taggedUsers: mode !== 'text' && selectedMedia?.type === 'image' ? imageTaggedUsers : imageTaggedUsers.map(u => u.username),
      // SPK-B01: saved with the Spark so viewers see the same filter and trim.
      imageFilter: mode !== 'text' && selectedMedia?.type === 'image' ? { preset: activeFilter, brightness, contrast, saturation } : undefined,
      trim: mode !== 'text' && selectedMedia?.type === 'video' && trimEnd > trimStart && (trimStart > 0 || (videoDuration > 0 && trimEnd < videoDuration - 0.5)) ? { startS: Math.round(trimStart * 10) / 10, endS: Math.round(trimEnd * 10) / 10 } : undefined,
      mood: mood || undefined,
      audience: audience,
      // Real server-side enforced visibility (pulseContentApi.ts's
      // SparkVisibility) — `audience` above is kept as the pre-existing
      // display-label field the composer's own UI reads.
      visibility: (audience === 'Close Friends' ? 'close_friends' : audience === 'Followers' ? 'followers' : 'everyone') as SparkVisibility,
      isChallenge: isChallenge,
      challengeText: isChallenge ? 'Try this challenge!' : '',
      // Linkage back to the Challenge sticker this Spark is responding to, if any
      challengeResponseTo: respondingToChallenge ? respondingToChallenge.challengerHandle : undefined,
      // Linkage into an "Add Yours" chain, either because this Spark IS the
      // prompt (addYoursEnabled) or because it's a response to one
      addYoursPrompt: addYoursEnabled ? addYoursPrompt.trim() : undefined,
      addYoursChainId: addYoursEnabled
        ? undefined // the prompt spark's own id becomes the chain id after creation (set by caller)
        : (respondingToChain ? respondingToChain.chainId : undefined),
      isCollab: isCollab,
      collabPartner: collabPartner,
      status: isCollab ? 'pending' : 'accepted',
      music_url: sparkMusic?.url || undefined,
      music_start_ms: sparkMusic?.start_ms ?? undefined,
      music_title: sparkMusic?.title || undefined,
      music_duration_s: sparkMusic?.duration_s ?? undefined,
      audioUrl: sparkMusic?.url || undefined,
      // New interactive stickers
      qnaSticker: qnaEnabled ? { prompt: qnaPrompt.trim() || 'Ask me anything!' } : undefined,
      quizSticker: quizEnabled ? {
        question: quizQuestion.trim(),
        options: quizOptions.filter(o => o.trim()),
        correctIndex: Math.min(quizCorrectIndex, quizOptions.filter(o => o.trim()).length - 1),
      } : undefined,
      // Round 6 (SPK-I03): sent to the server as decorations.question / decorations.poll.
      questionSticker: qnaEnabled ? { prompt: qnaPrompt.trim() || 'Ask me anything!' } : undefined,
      pollSticker: quizEnabled ? { question: quizQuestion.trim(), options: quizOptions.map(o => o.trim()).filter(Boolean).slice(0, 4) } : undefined,
      sliderSticker: sliderEnabled ? { emoji: sliderEmoji, prompt: sliderPrompt.trim() || 'Rate this!' } : undefined,
      linkSticker: linkEnabled ? { url: linkUrl.trim(), label: linkLabel.trim() || 'Tap to view' } : undefined,
      // 3D round S1: sent to the server as decorations.sticker3d.
      frame3d: frame3d || undefined,
      stickers3d: stickers3d.length ? stickers3d.map((id, i) => ({ id, x: STICKER_SPOTS[i][0], y: STICKER_SPOTS[i][1], size: 1, spin: true })) : undefined,
      countdownSticker: countdownEnabled ? {
        label: countdownLabel.trim() || 'Countdown',
        targetMs: new Date(countdownTarget).getTime(),
      } : undefined,
      energy: 0,
      views: 0,
      reactions: {
        pulse:0, blaze:0, vibe:0,
        nova:0, slay:0, haunt:0,
        dead:0, wave:0
      },
      replies: 0,
      shares: 0,
      saves: 0,
      timeAgo: 'Just now',
      isOwn: true,
      hasViewed: false
    };

    setIsPosting(true);
    let ok: boolean | void = true;
    try {
      ok = await onPost(postData);
    } finally {
      setIsPosting(false);
    }
    if (ok === false) return; // keep everything so they can try again
    saveSparkPrefs({ mood: mood || undefined, visibility: audience });

    // @mentions are notified by the server when the Spark is saved (this
    // used to add a fake "mentioned you" note to YOUR OWN notifications).

    // Reset state
    setText('');
    setCaption('');
    setSelectedMedia(null);
    setIsChallenge(false);
    setIsCollab(false);
    setCollabPartner(null);
    setSelectedMusic(null);
    setAudience('Everyone');
    setQnaEnabled(false);
    setQuizEnabled(false);
    setSliderEnabled(false);
    setLinkEnabled(false);
    setCountdownEnabled(false);
    setAddYoursEnabled(false);
    setActiveStickerPanel(null);
    setMode('select');
    
    onClose();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    takeFile(file);
    e.target.value = '';
  };

  function takeFile(file: File) {
    const isVideo = file.type.startsWith('video');

    const reader = new FileReader();
    reader.onload = async (event) => {
      let rawUrl = event.target?.result as string;
      if (!isVideo) {
        try {
          rawUrl = await compressImage(rawUrl);
        } catch (err) {
          console.error("Failed to compress image:", err);
        }
      }
      setSelectedMedia({
        type: isVideo ? 'video' : 'image',
        url: rawUrl,
        file: file
      });
      setMode('media');
    };
    reader.readAsDataURL(file);
  }


  const trendingHashtags = [
    'GymLife', 'Cricket', 'Food', 'Bollywood', 'Gaming', 
    'Travel', 'Study', 'JEE', 'NEET', 'Fashion', 
    'Music', 'Dance', 'Comedy', 'Tech', 'Startup', 'India'
  ];

  const handleSelectSuggestion = (tag: string) => {
    const prefix = suggestionType === 'mention' ? '@' : '#';
    const tagStr = prefix + tag;

    const val = mode === 'text' ? text : caption;
    const currentMatches = prefix === '@' ? (val.match(/@[\w_]+/g) || []) : (val.match(/#[\w_]+/g) || []);
    if (prefix === '@' && currentMatches.length >= 3) {
      notify("You can mention up to 3 people in a Spark.");
      setSuggestionType(null);
      return;
    }
    if (prefix === '#' && currentMatches.length >= 5) {
      notify("You can add up to 5 hashtags to a Spark.");
      setSuggestionType(null);
      return;
    }

    const lastIdx = val.lastIndexOf(prefix, cursorPos - 1);
    const newVal = val.slice(0, lastIdx) + tagStr + ' ' + val.slice(cursorPos);
    
    if (mode === 'text') {
      setText(newVal);
      setTimeout(() => {
         const input = document.getElementById('spark-text-input') as HTMLTextAreaElement;
         if (input) {
           input.selectionStart = lastIdx + tagStr.length + 1;
           input.selectionEnd = lastIdx + tagStr.length + 1;
           input.focus();
           setCursorPos(input.selectionStart);
         }
      }, 10);
    } else {
      setCaption(newVal);
      setTimeout(() => {
         const input = document.getElementById('spark-caption-input') as HTMLInputElement;
         if (input) {
           input.selectionStart = lastIdx + tagStr.length + 1;
           input.selectionEnd = lastIdx + tagStr.length + 1;
           input.focus();
           setCursorPos(input.selectionStart!);
         }
      }, 10);
    }
    setSuggestionType(null);
  };

  const filteredMentions = suggestionType === 'mention' 
    ? asyncMockUsers.filter(u => u.username?.toLowerCase().includes(suggestionQuery) || (u.displayName || '').toLowerCase().includes(suggestionQuery)).slice(0, 5)
    : [];

  const filteredHashtags = suggestionType === 'hashtag'
    ? trendingHashtags.filter(h => h?.toLowerCase().includes(suggestionQuery)).slice(0, 5)
    : [];

  const renderTextWithTags = (t: string) => {
    const parts = t.split(/(@[\w_]+|#[\w_]+)/g);
    return parts.map((part, i) => {
      if (part.startsWith('@')) {
        return <span key={i} style={{ color: COLORS.primary.neonPurple, fontWeight: 'bold' }}>{part}</span>;
      }
      if (part.startsWith('#')) {
        return <span key={i} style={{ color: COLORS.semantic.info, fontWeight: 'bold' }}>{part}</span>;
      }
      return <span key={i}>{part}</span>;
    });
  };

  const getFontSize = (txt: string) => {
    const len = txt.length;
    if (len <= 20) return 32;
    if (len <= 50) return 26;
    if (len <= 80) return 20;
    if (len <= 120) return 16;
    return 14;
  };

  // ── Medium round 5 (SPK-B02): sticker buttons and their edit panel ─────
  // The sticker state above existed but nothing ever opened a panel, so
  // Q&A, quiz, slider, link and countdown stickers could never be added.
  const stickerButtons: Array<{ id: 'qna' | 'quiz' | 'slider' | 'link' | 'countdown' | 'addYours' | 'threeD' | 'frame'; label: string; Icon: any; on: boolean }> = [
    { id: 'threeD', label: 'Pop-out', Icon: Box, on: stickers3d.length > 0 },
    { id: 'frame', label: 'Frame', Icon: Frame, on: !!frame3d },
    { id: 'qna', label: 'Question', Icon: HelpCircle, on: qnaEnabled },
    { id: 'quiz', label: 'Poll', Icon: BarChart3, on: quizEnabled },
    { id: 'slider', label: 'Slider', Icon: Smile, on: sliderEnabled },
    { id: 'link', label: 'Link', Icon: Link2, on: linkEnabled },
    { id: 'countdown', label: 'Countdown', Icon: Timer, on: countdownEnabled },
    { id: 'addYours', label: 'Add Yours', Icon: Repeat, on: addYoursEnabled },
  ];
  const stickerRow = (
    <div className="flex flex-col gap-2">
      <span className="text-[10px] text-white/50 font-bold uppercase tracking-widest pl-1">Stickers</span>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {stickerButtons.map(({ id, label, Icon, on }) => (
          <button key={id} type="button" aria-pressed={on} aria-label={`${label} sticker${on ? ' (added)' : ''}`}
            onClick={() => { setStickerError(null); setActiveStickerPanel(id); }}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-full text-[11px] font-bold border transition-all ${on ? 'border-neon-purple bg-neon-purple/25 text-white' : 'border-white/10 bg-black/40 text-white/70 hover:bg-white/10'}`}>
            <Icon className="w-3.5 h-3.5" />{label}{on && <Check className="w-3 h-3" />}
          </button>
        ))}
      </div>
    </div>
  );
  const audienceRow = (
    <div className="flex flex-col gap-2">
      <span className="text-[10px] text-white/50 font-bold uppercase tracking-widest pl-1">Who can see this</span>
      <div className="flex gap-2">
        {(['Everyone', 'Followers', 'Close Friends'] as const).map(opt => (
          <button key={opt} type="button" onClick={() => setAudience(opt)} aria-pressed={audience === opt}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-full text-[11px] font-bold transition-all ${audience === opt ? (opt === 'Close Friends' ? 'bg-green-500 text-black' : 'bg-neon-purple text-white') : 'bg-black/50 border border-white/10 text-white/70 hover:bg-white/10'}`}>
            {opt === 'Everyone' && <Globe className="w-3 h-3" />}
            {opt === 'Followers' && <Users className="w-3 h-3" />}
            {opt === 'Close Friends' && <Star className="w-3 h-3" />}
            {opt}
          </button>
        ))}
      </div>
      {audience === 'Close Friends' && closeFriendsCount === 0 && (
        <p className="text-[10px] text-amber-400/80 pl-1">You haven't added any Close Friends yet. Manage your list from Privacy &amp; Safety settings.</p>
      )}
    </div>
  );
  const applySticker = () => {
    setStickerError(null);
    switch (activeStickerPanel) {
      case 'qna': setQnaEnabled(true); break;
      case 'quiz': {
        const opts = quizOptions.map(o => o.trim()).filter(Boolean);
        if (!quizQuestion.trim() || opts.length < 2) { setStickerError('Add a question and at least two answers.'); return; }
        if (!quizOptions[quizCorrectIndex]?.trim()) { setStickerError('Pick which answer is right.'); return; }
        setQuizEnabled(true); break;
      }
      case 'slider': setSliderEnabled(true); break;
      case 'link': {
        let ok = false;
        try { ok = new URL(linkUrl.trim()).protocol === 'https:'; } catch { ok = false; }
        if (!ok) { setStickerError('Enter a full link that starts with https://'); return; }
        setLinkEnabled(true); break;
      }
      case 'countdown': {
        const t = countdownTarget ? new Date(countdownTarget).getTime() : NaN;
        if (!Number.isFinite(t) || t <= Date.now()) { setStickerError('Pick a date and time in the future.'); return; }
        setCountdownEnabled(true); break;
      }
      case 'addYours': {
        if (!addYoursPrompt.trim()) { setStickerError('Write a prompt for others to add to.'); return; }
        setAddYoursEnabled(true); break;
      }
      case 'threeD': break;
      case 'frame': break;
    }
    setActiveStickerPanel(null);
  };
  const removeSticker = () => {
    switch (activeStickerPanel) {
      case 'qna': setQnaEnabled(false); break;
      case 'quiz': setQuizEnabled(false); break;
      case 'slider': setSliderEnabled(false); break;
      case 'link': setLinkEnabled(false); break;
      case 'countdown': setCountdownEnabled(false); break;
      case 'addYours': setAddYoursEnabled(false); break;
      case 'threeD': setStickers3d([]); break;
      case 'frame': setFrame3d(null); break;
    }
    setStickerError(null);
    setActiveStickerPanel(null);
  };
  const activeStickerOn = stickerButtons.find(b => b.id === activeStickerPanel)?.on ?? false;
  const inputCls = 'w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-white/55 outline-none focus:border-neon-purple';
  const stickerPanel = activeStickerPanel && (
    <div className="absolute inset-0 z-[60] bg-black/70 flex items-end" onClick={() => setActiveStickerPanel(null)}>
      <div role="dialog" aria-label="Sticker" onClick={e => e.stopPropagation()} className="sheet-panel w-full bg-[#141414] border-t border-white/10 rounded-t-3xl p-5 flex flex-col gap-3 max-h-[80%] overflow-y-auto">
        <h3 className="text-white font-bold text-sm">{stickerButtons.find(b => b.id === activeStickerPanel)?.label} sticker</h3>
        {activeStickerPanel === 'qna' && (<>
          <input className={inputCls} maxLength={100} value={qnaPrompt} onChange={e => setQnaPrompt(e.target.value)} placeholder="Ask me anything!" aria-label="Question prompt" />
          <p className="text-[10px] text-white/40">People type an answer. Only you see the answers.</p>
        </>)}
        {activeStickerPanel === 'quiz' && (<>
          <input className={inputCls} maxLength={100} value={quizQuestion} onChange={e => setQuizQuestion(e.target.value)} placeholder="Your question" aria-label="Poll question" />
          {quizOptions.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={inputCls} maxLength={40} value={o} onChange={e => setQuizOptions(prev => prev.map((x, j) => j === i ? e.target.value : x))} placeholder={`Choice ${i + 1}`} aria-label={`Choice ${i + 1}`} />
            </div>
          ))}
          {quizOptions.length < 4 && (
            <button type="button" onClick={() => setQuizOptions(prev => [...prev, ''])} className="min-h-11 text-neon-blue text-xs font-bold self-start">+ Add choice</button>
          )}
          <p className="text-[10px] text-white/40">People pick one choice. You see how many picked each.</p>
        </>)}
        {activeStickerPanel === 'slider' && (<>
          <input className={inputCls} maxLength={60} value={sliderPrompt} onChange={e => setSliderPrompt(e.target.value)} placeholder="Rate this!" aria-label="Slider prompt" />
          <div className="flex gap-2">
            {['🔥', '😍', '😂', '💯', '😮', '👏'].map(em => (
              <button key={em} type="button" onClick={() => setSliderEmoji(em)} aria-pressed={sliderEmoji === em} aria-label={`Use ${em}`}
                className={`w-10 h-10 rounded-full text-xl ${sliderEmoji === em ? 'bg-neon-purple/40 border border-neon-purple' : 'bg-black/40 border border-white/10'}`}>{em}</button>
            ))}
          </div>
        </>)}
        {activeStickerPanel === 'link' && (<>
          <input className={inputCls} type="url" inputMode="url" maxLength={2048} value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="https://example.com" aria-label="Link address" />
          <input className={inputCls} maxLength={60} value={linkLabel} onChange={e => setLinkLabel(e.target.value)} placeholder="Tap to view" aria-label="Link label" />
        </>)}
        {activeStickerPanel === 'countdown' && (<>
          <input className={inputCls} maxLength={60} value={countdownLabel} onChange={e => setCountdownLabel(e.target.value)} placeholder="Countdown" aria-label="Countdown name" />
          <input className={inputCls} type="datetime-local" value={countdownTarget} onChange={e => setCountdownTarget(e.target.value)} aria-label="Countdown ends" />
        </>)}
        {activeStickerPanel === 'threeD' && (<>
          <div role="group" aria-label="Pop-out stickers, pick up to 3" className="grid grid-cols-4 gap-2">
            {STICKER_3D_IDS.map((id) => {
              const picked = stickers3d.includes(id);
              const full = !picked && stickers3d.length >= MAX_STICKERS_3D;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={full}
                  aria-pressed={picked}
                  onClick={() => setStickers3d((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, MAX_STICKERS_3D)))}
                  className={`min-h-16 rounded-2xl flex flex-col items-center justify-center gap-0.5 border text-white disabled:opacity-40 ${picked ? 'bg-neon-purple/30 border-neon-purple' : 'bg-black/40 border-white/10'}`}
                >
                  <span className="text-2xl" aria-hidden="true">{STICKER_3D_META[id].emoji}</span>
                  <span className="text-[10px] font-bold">{STICKER_3D_META[id].label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-white/40">Pick up to 3. They stand out from your Spark with a cut edge and a shadow, and bob or turn gently for everyone who watches.</p>
        </>)}
        {activeStickerPanel === 'frame' && (<>
          <div role="radiogroup" aria-label="Frame" className="grid grid-cols-2 gap-2">
            {FRAME_3D_IDS.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={frame3d === id}
                onClick={() => setFrame3d(frame3d === id ? null : id)}
                className={`min-h-12 rounded-2xl px-3 text-sm font-bold border text-white ${frame3d === id ? 'bg-neon-purple/30 border-neon-purple' : 'bg-black/40 border-white/10'}`}
              >
                {FRAME_3D_META[id].label}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-white/40">Viewers see your Spark inside the frame, leaning a little as they tilt the phone.</p>
        </>)}
        {activeStickerPanel === 'addYours' && (
          <input className={inputCls} maxLength={150} value={addYoursPrompt} onChange={e => setAddYoursPrompt(e.target.value)} placeholder="Show your workspace" aria-label="Add Yours prompt" />
        )}
        {stickerError && <p role="alert" className="text-xs text-red-400">{stickerError}</p>}
        <div className="flex gap-2 pt-1">
          {activeStickerOn && (
            <button type="button" onClick={removeSticker} className="min-h-11 flex-1 py-2.5 rounded-full bg-white/10 text-white text-sm font-bold">Remove</button>
          )}
          <button type="button" onClick={applySticker} className="min-h-11 flex-1 py-2.5 rounded-full bg-neon-purple text-white text-sm font-bold">{activeStickerOn ? 'Update' : 'Add sticker'}</button>
        </div>
      </div>
    </div>
  );

  const renderContent = () => {
    if (mode === 'select') {
      return (
        <div className="flex-1 flex flex-col items-start justify-start overflow-y-auto no-scrollbar p-6 bg-skrim-bg">
          <input type="file" accept="image/*,video/*" capture="environment" style={{ display: 'none' }} ref={cameraInputRef} onChange={handleFileSelect} />
          <input type="file" accept="image/*,video/*" style={{ display: 'none' }} ref={galleryInputRef} onChange={handleFileSelect} />
          
          <div className="w-full flex flex-col gap-4">
            <button onClick={() => cameraInputRef.current?.click()} className="w-full flex items-center gap-4 bg-white/5 hover:bg-white/10 active:scale-[0.98] transition-all p-5 rounded-2xl border border-white/5 shadow-sm">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-neon-purple/20 to-neon-blue/20 flex items-center justify-center shadow-inner">
                <Camera className="w-6 h-6 text-neon-blue" />
              </div>
              <div className="text-left flex-1">
                <h3 className="font-bold text-white text-lg">Camera</h3>
                <p className="text-xs text-white/50 mt-0.5">Capture a new photo or video</p>
              </div>
            </button>
            
            <button onClick={() => setMode('text')} className="w-full flex items-center gap-4 bg-white/5 hover:bg-white/10 active:scale-[0.98] transition-all p-5 rounded-2xl border border-white/5 shadow-sm">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-neon-purple/20 to-neon-pink/20 flex items-center justify-center shadow-inner">
                <Type className="w-6 h-6 text-neon-purple" />
              </div>
              <div className="text-left flex-1">
                <h3 className="font-bold text-white text-lg">Text Spark</h3>
                <p className="text-xs text-white/50 mt-0.5">Share your thoughts beautifully</p>
              </div>
            </button>

            <button onClick={async () => {
              const files = await triggerGalleryPicker();
              if (files && files.length > 0) {
                const file = files[0];
                const isVideo = file.type.startsWith('video');
                const reader = new FileReader();
                reader.onload = async (event) => {
                  let rawUrl = event.target?.result as string;
                  if (!isVideo) {
                    try {
                      rawUrl = await compressImage(rawUrl);
                    } catch (err) {
                      console.error("Failed to compress image:", err);
                    }
                  }
                  setSelectedMedia({
                    type: isVideo ? 'video' : 'image',
                    url: rawUrl,
                    file: file
                  });
                  setMode('media');
                };
                reader.readAsDataURL(file);
              }
            }} className="w-full flex items-center gap-4 bg-white/5 hover:bg-white/10 active:scale-[0.98] transition-all p-5 rounded-2xl border border-white/5 shadow-sm">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-neon-pink/20 to-[#FF8A00]/20 flex items-center justify-center shadow-inner">
                <ImageIcon className="w-6 h-6 text-neon-pink" />
              </div>
              <div className="text-left flex-1">
                <h3 className="font-bold text-white text-lg">Gallery</h3>
                <p className="text-xs text-white/50 mt-0.5">Upload existing media</p>
              </div>
            </button>
          </div>
        </div>
      );
    }

    if (mode === 'text') {
      const fontSize = getFontSize(text);
      return (
        <div className="flex-1 flex flex-col bg-black">
          {/* Canvas Container */}
          <div 
            className="flex-1 relative m-4 rounded-[16px] overflow-hidden shadow-lg cursor-text"
            style={{ background: selectedTheme.gradient }}
            onClick={() => document.getElementById('spark-text-input')?.focus()}
          >
            {/* Tag Suggestions Dropdown */}
            {(suggestionType === 'mention' || suggestionType === 'hashtag') && (filteredMentions.length > 0 || filteredHashtags.length > 0) && (
              <div 
                className="absolute bottom-4 left-4 right-4 bg-black/90 backdrop-blur-xl border border-white/20 rounded-2xl overflow-hidden shadow-2xl z-50 max-h-[220px] overflow-y-auto"
                style={{ zIndex: 100 }}
              >
                {suggestionType === 'mention' && filteredMentions.map(user => (
                  <button
                    key={user.id}
                    onClick={(e) => {
                       e.preventDefault();
                       e.stopPropagation();
                       handleSelectSuggestion(user.username);
                    }}
                    className="w-full flex items-center gap-3 p-3 text-left hover:bg-white/10 transition-colors border-b border-white/5 active:bg-white/20"
                  >
                    <img src={user.avatar || null} alt={user.displayName} className="w-10 h-10 rounded-full border border-white/20" />
                    <div className="flex flex-col">
                      <span className="text-white font-bold leading-tight flex items-center gap-1">
                        @{user.username}
                        {user.isVerified && <span className="text-[10px]">✨</span>}
                      </span>
                      <span className="text-white/50 text-[11px] font-medium mt-0.5">
                        {user.displayName} • {(user.followers || 0).toLocaleString()} followers
                      </span>
                    </div>
                  </button>
                ))}
                
                {suggestionType === 'hashtag' && filteredHashtags.map(tag => (
                  <button
                     key={tag}
                     onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleSelectSuggestion(tag);
                     }}
                     className="w-full flex items-center gap-3 p-3 text-left hover:bg-white/10 transition-colors border-b border-white/5 active:bg-white/20"
                  >
                     <div className="w-10 h-10 rounded-full bg-blue-500/20 text-blue-500 border border-blue-500/30 flex items-center justify-center font-black text-xl shrink-0">
                       #
                     </div>
                     <div className="flex flex-col">
                       <span className="text-white font-bold leading-tight">
                         #{tag}
                       </span>
                       <span className="text-white/50 text-[11px] font-medium mt-0.5">
                         Trending
                       </span>
                     </div>
                  </button>
                ))}
              </div>
            )}

            <textarea
              id="spark-text-input"
              value={text}
              onChange={e => {
                setText(e.target.value);
                setCursorPos(e.target.selectionStart);
              }}
              onClick={e => setCursorPos((e.target as HTMLTextAreaElement).selectionStart)}
              onKeyUp={e => setCursorPos((e.target as HTMLTextAreaElement).selectionStart)}
              autoFocus
              className="absolute inset-0 w-full h-full z-10 resize-none outline-none border-none bg-transparent"
              style={{
                color: 'transparent',
                caretColor: 'transparent'
              }}
            />
            
            <div 
              className="pointer-events-none"
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: '85%',
                maxWidth: 'calc(100% - 32px)',
                minWidth: '80px',
                padding: '12px 16px',
                textAlign: 'center',
                wordBreak: 'break-word',
                whiteSpace: 'pre-wrap',
                overflowWrap: 'break-word',
                overflow: 'visible',
                fontSize: `${fontSize}px`,
                color: 'white',
                fontWeight: 'bold',
                textShadow: '0 2px 8px rgba(0,0,0,0.5)',
                lineHeight: 1.3,
                zIndex: 20
              }}
            >
              {text.length === 0 ? (
                <span className="opacity-60 font-medium">Type your spark...</span>
              ) : (
                renderTextWithTags(text)
              )}
              <motion.span 
                 animate={{ opacity: [1, 0, 1] }} 
                 transition={{ repeat: Infinity, duration: 0.6 }}
                 className="inline-block bg-white align-middle shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
                 style={{ 
                   width: `${Math.max(2, fontSize * 0.1)}px`, 
                   height: `${fontSize * 0.9}px`, 
                   marginLeft: '4px',
                   marginTop: `-${fontSize * 0.1}px`
                 }}
              />
            </div>
          </div>
           
           <div className="bg-black/40 backdrop-blur-xl border-t border-white/10 p-5 sm:p-6 flex flex-col gap-6 rounded-t-[32px] sm:rounded-none z-20 pb-safe-bottom">
              <div className="flex flex-col gap-3">
                <span className="text-[10px] text-white/70 font-bold uppercase tracking-widest pl-1">Background Theme</span>
                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 px-1">
                  {sparkThemes.map(theme => (
                    <button 
                      key={theme.id} 
                      onClick={() => setSelectedTheme(theme)}
                      className="min-h-11 relative shrink-0"
                      style={{ width: '40px', height: '40px' }}
                    >
                      <span
                        className="absolute rounded-full"
                        style={{
                          top: '4px', left: '4px', right: '4px', bottom: '4px',
                          background: theme.gradient
                        }}
                      />
                      {selectedTheme.id === theme.id && (
                        <span
                          className="absolute rounded-full pointer-events-none"
                          style={{
                            top: 0, left: 0, right: 0, bottom: 0,
                            border: '2px solid white'
                          }}
                        />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 pb-2 w-full">
                 {/* Mood (text Sparks had none, so they never showed under the mood filters) */}
                 <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" data-testid="text-spark-moods">
                   <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest shrink-0 mr-1">Mood</span>
                   {SPARK_MOODS.map(({ id, emoji, label }) => {
                     const selected = mood === id;
                     return (
                       <button key={id} type="button" onClick={() => setMood(selected ? '' : id)} aria-pressed={selected}
                         className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-all ${selected ? 'border-neon-purple bg-neon-purple/25 text-white' : 'border-white/10 bg-black/40 text-white/70 hover:bg-white/10'}`}>
                         <span>{emoji}</span><span>{label}</span>
                       </button>
                     );
                   })}
                 </div>
                 {selectedMusic && (
                   <div className="flex items-center gap-2 px-3 py-2 bg-neon-purple/10 border border-neon-purple/30 rounded-xl">
                     <Music className="w-3 h-3 text-neon-purple shrink-0" />
                     <span className="text-white text-[11px] font-bold flex-1 truncate">{selectedMusic.title}</span>
                     <button aria-label="Close" onClick={() => setSelectedMusic(null)} className="min-h-11 p-0.5 hover:bg-white/10 rounded-full min-w-11 inline-flex items-center justify-center">
                       <X className="w-3 h-3 text-white/50" />
                     </button>
                   </div>
                 )}
                 <div className="flex items-center gap-2 w-full">
                   <button onClick={() => setIsChallenge(!isChallenge)} className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-full text-[11px] font-bold transition-all ${isChallenge ? 'bg-neon-purple text-white shadow-[0_0_15px_rgba(176,38,255,0.4)]' : 'bg-black/50 border border-white/10 text-white/70 hover:bg-white/10 hover:text-white'}`}>
                     🎯 Challenge
                   </button>
                   <button onClick={() => setIsCollab(!isCollab)} className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-full text-[11px] font-bold transition-all ${isCollab ? 'bg-skrim-info text-white shadow-[0_0_15px_rgba(59,130,246,0.4)]' : 'bg-black/50 border border-white/10 text-white/70 hover:bg-white/10 hover:text-white'}`}>
                     👥 Collab
                   </button>
                   <button onClick={() => setShowMusicPicker(true)} className={`flex items-center justify-center gap-1 px-2 py-2.5 rounded-full text-[11px] font-bold transition-all ${selectedMusic ? 'bg-neon-purple text-white' : 'bg-black/50 border border-white/10 text-white/70 hover:bg-white/10 hover:text-white'}`}>
                     🎵
                   </button>
                   
                   <button onClick={handlePost} disabled={!text.trim() || isPosting} className={`font-bold px-4 py-2.5 rounded-full flex-1 max-w-[80px] h-[40px] transition-all shadow-lg flex items-center justify-center text-sm ${text.trim() ? 'bg-gradient-to-r from-neon-purple to-neon-blue text-white hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(176,38,255,0.4)]' : 'bg-white/10 text-white/40 cursor-not-allowed'}`}>
                     {isPosting ? '…' : 'Post ⚡'}
                   </button>
                 </div>

                 {/* Medium round 5 (SPK-B03): text Sparks get "who can see" too. */}
                 {audienceRow}
                 {stickerRow}

                 {isCollab && (
                   <div className="bg-black/40 rounded-xl border border-white/10 p-3 mt-2">
                     <div className="flex items-center justify-between mb-2">
                       <span className="text-[11px] text-white/70 font-bold uppercase">👥 Collab with:</span>
                       {collabPartner && (
                         <button onClick={() => setCollabPartner(null)} className="min-h-11 text-neon-blue text-xs font-bold px-2 py-1 bg-neon-blue/10 rounded-full">
                           {collabPartner.username} ✕
                         </button>
                       )}
                     </div>
                     {!collabPartner && (
                       <>
                         <input 
                           type="text" 
                           placeholder="@Search user..." 
                           value={searchQuery}
                           onChange={(e) => setSearchQuery(e.target.value)}
                           className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-neon-purple/50 transition-colors mb-3"
                         />
                         <div className="flex flex-col gap-1 max-h-[120px] overflow-y-auto no-scrollbar">
                           <span className="text-[10px] text-white/50 font-bold mb-1">Suggestions</span>
                           {asyncMockUsers.filter(u => u.username?.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 3).map(u => (
                             <button 
                               key={u.id}
                               onClick={() => setCollabPartner(u)}
                               className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-white/5 transition-colors text-left"
                             >
                                <div className="flex items-center gap-2">
                                  <img src={u.avatar || null} alt="avatar" className="w-6 h-6 rounded-full object-cover" />
                                  <span className="text-xs font-semibold text-white">{u.username}</span>
                                </div>
                                <Plus className="w-4 h-4 text-white/50" />
                             </button>
                           ))}
                         </div>
                       </>
                     )}
                   </div>
                 )}
              </div>
           </div>
        </div>
      );
    }

    return (
      <div className="flex-1 flex flex-col bg-skrim-bg w-full relative overflow-hidden">
        {/* Media Preview Header */}
        <div className="flex justify-between items-center p-4 absolute top-0 w-full z-50 bg-gradient-to-b from-black/80 to-transparent">
          <button aria-label="Close" onClick={() => setMode('select')} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white border border-white/10 hover:bg-white/10">
            <X className="w-5 h-5"/>
          </button>
          <span className="font-bold text-white tracking-widest text-sm shadow-sm drop-shadow-md">NEW SPARK</span>
          {/* A real Post button up top too (this used to be just a label). */}
          <button
            onClick={handlePost}
            disabled={isPosting}
            data-testid="spark-post-top"
            className="px-4 h-10 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-white text-sm font-bold shadow-[0_0_15px_rgba(176,38,255,0.4)] active:scale-95 transition-all disabled:opacity-60"
          >
            {isPosting ? 'Posting…' : 'Post ⚡'}
          </button>
        </div>

        {/* Media Preview */}
        <div className={`w-full relative bg-black flex items-center justify-center overflow-hidden shrink-0 ${selectedMedia?.type === 'video' ? 'h-[45vh]' : 'h-[48vh]'}`}>
          {selectedMedia?.type === 'video' ? (
             <>
               <video 
                 ref={mediaVideoRef} 
                 src={selectedMedia.url || null} 
                 className="w-full h-full object-cover" 
                 autoPlay 
                 playsInline 
                 muted={isVideoMuted} 
                 controls={false}
                 onLoadedMetadata={handleVideoLoad}
                 onTimeUpdate={handleTimeUpdate}
                 onError={() => console.log('SparkCreator preview error')}
               />
               <Sticker3DLayer stickers={stickers3d.map((id, i) => ({ id, x: STICKER_SPOTS[i][0], y: STICKER_SPOTS[i][1], size: 1, spin: true }))} />
               <div className="absolute top-[80px] right-4 bg-black/60 backdrop-blur-md px-2 py-1 rounded flex items-center border border-white/10 z-10 shadow-lg">
                 <span className="text-[10px] uppercase font-bold text-white tracking-wider">{isVideoMuted ? '🔇 Muted' : '🔊 Audio On'}</span>
               </div>
             </>
          ) : (
             <>
               <img src={selectedMedia?.url || null} alt="Selected" className="w-full h-full object-cover" style={{
                 filter: [
                   activeFilter === 'vivid' ? 'saturate(1.8) contrast(1.1)' : '',
                   activeFilter === 'fade' ? 'brightness(1.1) saturate(0.7) contrast(0.9)' : '',
                   activeFilter === 'noir' ? 'grayscale(1) contrast(1.2)' : '',
                   activeFilter === 'warm' ? 'sepia(0.4) saturate(1.3) brightness(1.05)' : '',
                   activeFilter === 'cool' ? 'hue-rotate(20deg) saturate(1.2) brightness(0.95)' : '',
                   activeFilter === 'glow' ? 'brightness(1.15) saturate(1.4) contrast(1.05)' : '',
                   `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`
                 ].filter(Boolean).join(' ')
               }} />
               {/* 3D round S1: preview of the picked 3D stickers. */}
               <Sticker3DLayer stickers={stickers3d.map((id, i) => ({ id, x: STICKER_SPOTS[i][0], y: STICKER_SPOTS[i][1], size: 1, spin: true }))} />
               {showTextOverlay && (
                 <motion.div 
                   drag 
                   dragMomentum={false} 
                   className="absolute bg-black/40 backdrop-blur-md rounded-xl p-2 min-w-[200px]"
                 >
                   <input 
                     type="text" 
                     autoFocus
                     value={overlayText} 
                     onChange={e => setOverlayText(e.target.value)} 
                     className={`w-full bg-transparent text-center font-bold text-2xl outline-none ${overlayColor === 'white' ? 'text-white' : overlayColor === 'black' ? 'text-black' : 'text-neon-purple'}`} 
                     placeholder="Type text..." 
                   />
                   <div className="flex gap-2 justify-center mt-2">
                     <button onClick={() => setOverlayColor('white')} className="w-4 h-4 rounded-full bg-white" />
                     <button onClick={() => setOverlayColor('black')} className="w-4 h-4 rounded-full bg-black border border-white/50" />
                     <button onClick={() => setOverlayColor('purple')} className="w-4 h-4 rounded-full bg-neon-purple" />
                   </div>
                 </motion.div>
               )}
               {imageTaggedUsers.map((u, i) => (
                 <motion.div 
                   key={u.username}
                   drag
                   dragMomentum={false}
                   className="absolute bg-black/40 border border-neon-purple backdrop-blur-md pl-1 pr-3 py-1 flex items-center gap-2 rounded-full text-xs font-bold shadow-lg shadow-neon-purple/20"
                   style={{ left: u.position.x + '%', top: u.position.y + '%' }}
                 >
                   <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center overflow-hidden">
                     {u.avatar ? <img src={u.avatar || null} className="w-full h-full object-cover"/> : '👤'}
                   </div>
                   <span className="text-white">{u.username.replace('@', '')}</span>
                   <span role="button" tabIndex={0} className="ml-1 cursor-pointer opacity-50 hover:opacity-100 text-white/50" onClick={() => setImageTaggedUsers(prev => prev.filter(x => x.username !== u.username))}>✕</span>
                 </motion.div>
               ))}
             </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar pb-8">
          {/* TOOLBAR */}
          <div className="w-full overflow-x-auto no-scrollbar py-3 px-4 flex gap-4 border-b border-white/5">
            <button onClick={() => setShowTextOverlay(!showTextOverlay)} className={`flex flex-col items-center gap-1 shrink-0 group`}>
              <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all ${showTextOverlay ? 'bg-neon-purple/30 border-2 border-neon-purple scale-110' : 'bg-white/5 border border-white/10 group-hover:bg-white/10'}`}>
                <span className="text-xl">✏️</span>
              </div>
              <span className={`text-[10px] font-bold ${showTextOverlay ? 'text-white' : 'text-white/60'}`}>Text</span>
            </button>
            <button onClick={() => setShowUserSearch(!showUserSearch)} className={`flex flex-col items-center gap-1 shrink-0 group`}>
              <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all ${showUserSearch ? 'bg-neon-purple/30 border-2 border-neon-purple scale-110' : 'bg-white/5 border border-white/10 group-hover:bg-white/10'}`}>
                <span className="text-xl">🏷️</span>
              </div>
              <span className={`text-[10px] font-bold ${showUserSearch ? 'text-white' : 'text-white/60'}`}>Tag</span>
            </button>
            <button onClick={() => { setSuggestionType('hashtag'); setSuggestionQuery(''); document.getElementById('spark-caption-input')?.focus(); }} className={`flex flex-col items-center gap-1 shrink-0 group`}>
              <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all bg-white/5 border border-white/10 group-hover:bg-white/10`}>
                <span className="text-xl">#</span>
              </div>
              <span className="text-[10px] font-bold text-white/60">#Tag</span>
            </button>
            <button onClick={() => { setShowMoodPicker(!showMoodPicker); setShowFilterPanel(false); setShowAdjustPanel(false); }} className={`flex flex-col items-center gap-1 shrink-0 group relative`}>
              <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all ${showMoodPicker ? 'bg-neon-purple/30 border-2 border-neon-purple scale-110' : 'bg-white/5 border border-white/10 group-hover:bg-white/10'} text-xl`}>
                {moodInfo(mood)?.emoji || '🎭'}
              </div>
              <span className={`text-[10px] font-bold ${showMoodPicker ? 'text-white' : 'text-white/60'}`}>Mood</span>
            </button>
            <button onClick={() => setShowMusicPicker(true)} className={`flex flex-col items-center gap-1 shrink-0 group`}>
              <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all ${selectedMusic ? 'bg-neon-purple/30 border-2 border-neon-purple scale-110' : 'bg-white/5 border border-white/10 group-hover:bg-white/10'}`}>
                <Music className={`w-5 h-5 ${selectedMusic ? 'text-neon-purple' : 'text-white/60'}`} />
              </div>
              <span className={`text-[10px] font-bold ${selectedMusic ? 'text-white' : 'text-white/60'}`}>Music</span>
            </button>
            
            {selectedMedia?.type === 'video' ? (
              <>
                <button onClick={() => setShowTrimSlider(!showTrimSlider)} className={`flex flex-col items-center gap-1 shrink-0 group`}>
                  <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all ${showTrimSlider ? 'bg-neon-purple/30 border-2 border-neon-purple scale-110' : 'bg-white/5 border border-white/10 group-hover:bg-white/10'}`}>
                    <span className="text-xl">✂️</span>
                  </div>
                  <span className={`text-[10px] font-bold ${showTrimSlider ? 'text-white' : 'text-white/60'}`}>Trim</span>
                </button>
                <button onClick={() => { setIsVideoMuted(!isVideoMuted); if(mediaVideoRef.current) mediaVideoRef.current.muted = !isVideoMuted; }} className={`flex flex-col items-center gap-1 shrink-0 group`}>
                  <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all ${isVideoMuted ? 'bg-red-500/20 border-2 border-red-500 scale-110' : 'bg-white/5 border border-white/10 group-hover:bg-white/10'}`}>
                    <span className="text-xl">🔊</span>
                  </div>
                  <span className={`text-[10px] font-bold ${isVideoMuted ? 'text-red-400' : 'text-white/60'}`}>Audio</span>
                </button>
              </>
            ) : (
             <>
                <button onClick={() => { setShowFilterPanel(!showFilterPanel); setShowMoodPicker(false); setShowAdjustPanel(false); }} className={`flex flex-col items-center gap-1 shrink-0 group`}>
                  <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all ${showFilterPanel ? 'bg-neon-purple/30 border-2 border-neon-purple scale-110' : 'bg-white/5 border border-white/10 group-hover:bg-white/10'}`}>
                    <span className="text-xl">🎨</span>
                  </div>
                  <span className={`text-[10px] font-bold ${showFilterPanel ? 'text-white' : 'text-white/60'}`}>Filter</span>
                </button>
                <button onClick={() => { setShowAdjustPanel(!showAdjustPanel); setShowMoodPicker(false); setShowFilterPanel(false); }} className={`flex flex-col items-center gap-1 shrink-0 group`}>
                  <div className={`w-[50px] h-[50px] rounded-full flex items-center justify-center transition-all ${showAdjustPanel ? 'bg-neon-purple/30 border-2 border-neon-purple scale-110' : 'bg-white/5 border border-white/10 group-hover:bg-white/10'}`}>
                    <span className="text-xl">🔆</span>
                  </div>
                  <span className={`text-[10px] font-bold ${showAdjustPanel ? 'text-white' : 'text-white/60'}`}>Adjust</span>
                </button>
             </>
            )}
          </div>

          <div className="flex flex-col p-4 gap-6">

            {/* MOOD PICKER */}
            {showMoodPicker && (
              <div className="flex flex-col gap-3 p-4 bg-[#111] border border-white/10 rounded-2xl">
                <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">😊 SELECT MOOD</span>
                <div className="grid grid-cols-4 gap-2">
                  {SPARK_MOODS.map(({ id, emoji, label }) => {
                    const selected = mood === id;
                    return (
                      <button key={id} onClick={() => { setMood(selected ? '' : id); setShowMoodPicker(false); }}
                        className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition-all ${selected ? 'border-neon-purple bg-neon-purple/20' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
                        <span className="text-2xl">{emoji}</span>
                        <span className="text-[10px] text-white/60 font-bold">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* FILTER PANEL */}
            {showFilterPanel && selectedMedia?.type !== 'video' && (
              <div className="flex flex-col gap-3 p-4 bg-[#111] border border-white/10 rounded-2xl">
                <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">🎨 FILTERS</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'none', label: 'Original', preview: 'none' },
                    { id: 'vivid', label: 'Vivid', preview: 'saturate(1.8)' },
                    { id: 'fade', label: 'Fade', preview: 'brightness(1.1) saturate(0.7)' },
                    { id: 'noir', label: 'Noir', preview: 'grayscale(1)' },
                    { id: 'warm', label: 'Warm', preview: 'sepia(0.4) saturate(1.3)' },
                    { id: 'cool', label: 'Cool', preview: 'hue-rotate(20deg) saturate(1.2)' },
                    { id: 'glow', label: 'Glow', preview: 'brightness(1.15) saturate(1.4)' },
                  ].map(f => (
                    <button key={f.id} onClick={() => setActiveFilter(f.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-1 overflow-hidden transition-all ${activeFilter === f.id ? 'border-neon-purple scale-105' : 'border-white/10 hover:border-white/30'}`}>
                      <div className="w-full h-14 rounded-lg overflow-hidden bg-white/5">
                        <img src={selectedMedia?.url || null} alt={f.label} className="w-full h-full object-cover" style={{ filter: f.preview }} />
                      </div>
                      <span className="text-[10px] text-white/60 font-bold pb-1">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ADJUST PANEL */}
            {showAdjustPanel && selectedMedia?.type !== 'video' && (
              <div className="flex flex-col gap-4 p-4 bg-[#111] border border-white/10 rounded-2xl">
                <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">🔆 ADJUSTMENTS</span>
                {[
                  { label: '☀️ Brightness', value: brightness, set: setBrightness, min: 50, max: 150 },
                  { label: '◑ Contrast', value: contrast, set: setContrast, min: 50, max: 150 },
                  { label: '🎨 Saturation', value: saturation, set: setSaturation, min: 0, max: 200 },
                ].map(({ label, value, set, min, max }) => (
                  <div key={label} className="flex flex-col gap-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] text-white/70 font-bold">{label}</span>
                      <span className="text-[11px] text-neon-purple font-mono font-bold">{value}%</span>
                    </div>
                    <input type="range" min={min} max={max} value={value}
                      onChange={e => set(Number(e.target.value))}
                      className="w-full h-1 rounded-full appearance-none bg-white/20 accent-neon-purple cursor-pointer" />
                  </div>
                ))}
                <button onClick={() => { setBrightness(100); setContrast(100); setSaturation(100); }}
                  className="min-h-11 text-[11px] text-white/40 hover:text-white/70 font-bold mt-1 text-center transition-colors">
                  Reset to Default
                </button>
              </div>
            )}

            {showTrimSlider && selectedMedia?.type === 'video' && (
              <div className="flex flex-col gap-2 p-4 bg-[#111] border border-white/10 rounded-2xl">
                <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest flex items-center gap-2">
                   ✂️ TRIM TIMELINE
                </span>
                <div className="relative mt-2 pb-6">
                  {/* Fake thumbnails */}
                  <div className="w-full h-12 bg-black/50 rounded-lg flex overflow-hidden opacity-50">
                    <div className="flex-1 bg-white/5 border-r border-black" />
                    <div className="flex-1 bg-white/10 border-r border-black" />
                    <div className="flex-1 bg-white/5 border-r border-black" />
                    <div className="flex-1 bg-white/10 border-r border-black" />
                    <div className="flex-1 bg-white/5 border-r border-black" />
                    <div className="flex-1 bg-white/10 border-r border-black" />
                  </div>
                  
                  {/* timeline highlight */}
                  <div 
                    className="absolute top-0 bottom-6 bg-neon-purple/40 border-y-2 border-neon-purple z-10" 
                    style={{ left: `${(trimStart / Math.max(videoDuration, 1)) * 100}%`, right: `${100 - (trimEnd / Math.max(videoDuration, 1)) * 100}%` }}
                  />

                  {/* handles */}
                  <input
                    type="range"
                    min="0"
                    max={videoDuration || 30}
                    step="0.1"
                    value={trimStart}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (val <= trimEnd - 1) {
                         setTrimStart(val);
                         if (mediaVideoRef.current) { mediaVideoRef.current.currentTime = val; mediaVideoRef.current.play().catch(()=>{}); }
                      }
                    }}
                    className="absolute top-1/2 -translate-y-1/2 w-full h-12 opacity-0 cursor-pointer z-20 pointer-events-auto"
                  />
                  <div className="absolute top-1/2 -translate-y-[calc(50%+12px)] w-5 h-5 rounded-full bg-neon-purple border-2 border-white shadow-[0_0_10px_rgba(176,38,255,0.8)] z-30 pointer-events-none" style={{ left: `calc(${(trimStart / Math.max(videoDuration, 1)) * 100}% - 10px)` }} />
                  
                  <input
                    type="range"
                    min="0"
                    max={videoDuration || 30}
                    step="0.1"
                    value={trimEnd}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (val >= trimStart + 1 && val - trimStart <= 30) {
                         setTrimEnd(val);
                      }
                    }}
                    className="absolute top-1/2 -translate-y-1/2 w-full h-12 opacity-0 cursor-pointer z-20 pointer-events-auto"
                  />
                  <div className="absolute top-1/2 -translate-y-[calc(50%+12px)] w-5 h-5 rounded-full bg-neon-purple border-2 border-white shadow-[0_0_10px_rgba(176,38,255,0.8)] z-30 pointer-events-none" style={{ left: `calc(${(trimEnd / Math.max(videoDuration, 1)) * 100}% - 10px)` }} />
                </div>
                
                <div className="flex justify-between items-center text-[10px] font-bold font-mono uppercase">
                  <span className="text-white/60">0:{Math.floor(trimStart).toString().padStart(2, '0')}</span>
                  <span className={`${trimEnd - trimStart > 30 ? 'text-red-400' : 'text-white/40'}`}>Duration: {Math.floor(trimEnd - trimStart)}s / Max 30s</span>
                  <span className="text-white/60">0:{Math.floor(trimEnd).toString().padStart(2, '0')}</span>
                </div>
              </div>
            )}

            {/* Responding-to context banner */}
            {respondingToChallenge && (
              <div className="flex items-center gap-3 px-4 py-3 bg-neon-purple/10 border border-neon-purple/30 rounded-2xl">
                <span className="text-xl">🎯</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] text-neon-purple font-bold uppercase tracking-wider">Responding to {respondingToChallenge.challengerHandle}'s challenge</p>
                  <p className="text-white text-xs truncate">{respondingToChallenge.challengeText}</p>
                </div>
              </div>
            )}
            {respondingToChain && (
              <div className="flex items-center gap-3 px-4 py-3 bg-neon-purple/10 border border-neon-purple/30 rounded-2xl">
                <Repeat className="w-5 h-5 text-neon-purple shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] text-neon-purple font-bold uppercase tracking-wider">Adding yours to</p>
                  <p className="text-white text-xs truncate">"{respondingToChain.prompt}"</p>
                </div>
              </div>
            )}

            {/* Caption Area */}
            <div className="relative">
              <textarea 
                id="spark-caption-input"
                name="spark_caption"
                value={caption}
                onChange={e => {
                  setCaption(e.target.value);
                  setCursorPos(e.target.selectionStart || 0);
                }}
                onKeyUp={e => setCursorPos(e.currentTarget.selectionStart || 0)}
                onClick={e => setCursorPos(e.currentTarget.selectionStart || 0)}
                placeholder="Add caption, @mention or #hashtag..."
                className="w-full bg-[#111] border border-[#222] rounded-2xl px-4 py-4 text-white placeholder-white/40 focus:outline-none focus:border-neon-purple transition-all min-h-[100px] resize-none focus:bg-skrim-surface-7 shadow-inner"
              />
              {suggestionType && (
                <div className="absolute bottom-full left-0 right-0 mb-2 bg-skrim-surface-7 border border-[#333] rounded-2xl shadow-2xl overflow-hidden z-50">
                  {suggestionType === 'mention' && filteredMentions.length > 0 && (
                    <div className="flex flex-col">
                      <span className="text-[10px] text-neon-purple font-bold px-4 py-2 uppercase bg-black/40 border-b border-[#333] tracking-wider">Mentions</span>
                      {filteredMentions.map(user => (
                        <button 
                          key={user.id}
                          onClick={() => handleSelectSuggestion(user.username.replace('@', ''))}
                          className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors text-left"
                        >
                          <img src={user.avatar || null} className="w-8 h-8 rounded-full border border-neon-purple/30 object-cover" />
                          <span className="text-sm font-bold text-white">{user.username}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {suggestionType === 'hashtag' && filteredHashtags.length > 0 && (
                    <div className="flex flex-col">
                      <span className="text-[10px] text-skrim-info font-bold px-4 py-2 uppercase bg-black/40 border-b border-[#333] tracking-wider">Trending</span>
                      {filteredHashtags.map(tag => (
                        <button 
                          key={tag}
                          onClick={() => handleSelectSuggestion(tag)}
                          className="text-left px-4 py-3 hover:bg-white/5 transition-colors text-sm font-bold text-white flex items-center gap-2"
                        >
                          <span className="text-skrim-info">#</span>
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Audience selector */}
            <div className="flex flex-col gap-2">
              <span className="text-[10px] text-white/50 font-bold uppercase tracking-widest pl-1">Who can see this</span>
              <div className="flex gap-2">
                {(['Everyone', 'Followers', 'Close Friends'] as const).map(opt => (
                  <button
                    key={opt}
                    onClick={() => setAudience(opt)}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-full text-[11px] font-bold transition-all ${audience === opt ? (opt === 'Close Friends' ? 'bg-green-500 text-black' : 'bg-neon-purple text-white') + ' shadow-lg' : 'bg-[#111] border border-[#222] text-white/60 hover:bg-skrim-surface-7'}`}
                  >
                    {opt === 'Everyone' && <Globe className="w-3 h-3" />}
                    {opt === 'Followers' && <Users className="w-3 h-3" />}
                    {opt === 'Close Friends' && <Star className="w-3 h-3" />}
                    {opt}
                  </button>
                ))}
              </div>
              {audience === 'Close Friends' && closeFriendsCount === 0 && (
                <p className="text-[10px] text-amber-400/80 pl-1">You haven't added any Close Friends yet — manage your list from Privacy &amp; Safety settings.</p>
              )}
            </div>

            {stickerRow}

            {/* Quick Toggles */}
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => setIsCollab(!isCollab)} 
                className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition-all ${isCollab ? 'bg-skrim-info/20 border-skrim-info/50 shadow-[0_0_15px_rgba(59,130,246,0.3)]' : 'bg-[#111] border-[#222] hover:bg-skrim-surface-7'}`}
              >
                <span className="text-2xl mb-2">👥</span>
                <span className="font-bold text-xs text-white">Collab</span>
              </button>
              <button 
                onClick={() => setIsChallenge(!isChallenge)} 
                className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition-all ${isChallenge ? 'bg-neon-purple/20 border-neon-purple/50 shadow-[0_0_15px_rgba(176,38,255,0.3)]' : 'bg-[#111] border-[#222] hover:bg-skrim-surface-7'}`}
              >
                <span className="text-2xl mb-2">🎯</span>
                <span className="font-bold text-xs text-white">Challenge</span>
              </button>
            </div>



            {isCollab && (
              <div className="bg-[#111] rounded-2xl border border-[#222] p-4">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold text-white/50 uppercase tracking-widest">Select Partner</span>
                  {collabPartner && (
                    <button onClick={() => setCollabPartner(null)} className="min-h-11 text-neon-blue text-xs font-bold px-2 py-1 bg-neon-blue/10 rounded-full flex items-center gap-1">
                      {collabPartner.username} ✕
                    </button>
                  )}
                </div>
                {!collabPartner && (
                  <>
                    <input 
                      type="text" 
                      placeholder="Search user..." 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-black border border-[#222] rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-skrim-info/50 transition-colors mb-3 shadow-inner"
                    />
                    <div className="flex flex-col gap-1 max-h-[160px] overflow-y-auto no-scrollbar">
                      {asyncMockUsers.filter(u => u.username?.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 4).map(u => (
                        <button 
                          key={u.id}
                          onClick={() => setCollabPartner(u)}
                          className="flex items-center justify-between w-full p-3 rounded-xl hover:bg-white/5 transition-colors text-left border border-transparent hover:border-white/5"
                        >
                           <div className="flex items-center gap-3">
                             <img src={u.avatar || null} alt="avatar" className="w-10 h-10 rounded-full object-cover shadow-sm bg-black border border-white/10" />
                             <span className="text-sm font-bold text-white">{u.username}</span>
                           </div>
                           <Plus className="w-5 h-5 text-skrim-info" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
            
            {selectedMusic && (
              <div className="flex items-center gap-3 px-4 py-3 bg-neon-purple/10 border border-neon-purple/30 rounded-2xl">
                <Music className="w-4 h-4 text-neon-purple shrink-0" />
                <span className="text-white text-xs font-bold flex-1 truncate">{selectedMusic.title}</span>
                <button aria-label="Close" onClick={() => setSelectedMusic(null)} className="min-h-11 p-1 hover:bg-white/10 rounded-full transition-colors min-w-11 inline-flex items-center justify-center">
                  <X className="w-3 h-3 text-white/50" />
                </button>
              </div>
            )}

            <button
              onClick={handlePost}
              disabled={isPosting}
              className="mt-2 w-full bg-gradient-to-r from-neon-purple to-neon-blue text-white font-bold py-4 rounded-2xl shadow-[0_0_20px_rgba(176,38,255,0.4)] hover:shadow-[0_0_30px_rgba(176,38,255,0.6)] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
                {isPosting ? 'POSTING…' : 'POST SPARK ⚡'}
            </button>
          </div>
        </div>

        {showUserSearch && (
          <div className="absolute inset-0 bg-skrim-bg/95 backdrop-blur-xl z-[100] flex flex-col p-5 pb-safe-bottom">
            <div className="flex justify-between items-center mb-6 pt-10 sm:pt-4 border-b border-[#333] pb-4">
              <span className="font-bold text-lg text-white tracking-wide">Tag People in Media</span>
              <button aria-label="Close" onClick={() => setShowUserSearch(false)} className="min-h-11 p-2 bg-[#222] hover:bg-[#333] rounded-full transition-colors border border-[#333] min-w-11 inline-flex items-center justify-center">
                <X className="w-5 h-5 text-white"/>
              </button>
            </div>
            <input type="text" placeholder="Search users..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full bg-[#111] border border-[#333] rounded-2xl px-4 py-4 text-white mb-6 focus:outline-none focus:border-neon-purple shadow-inner" />
            <div className="flex-1 overflow-y-auto flex flex-col gap-2 no-scrollbar">
              {asyncMockUsers.filter(u => u.username?.toLowerCase().includes(searchQuery.toLowerCase())).map(u => (
                <button key={u.id} onClick={() => {
                   if (!imageTaggedUsers.find(x => x.username === u.username)) {
                     setImageTaggedUsers([...imageTaggedUsers, { username: u.username, position: { x: 50, y: 50 }, avatar: u.avatar }]);
                   }
                   setShowUserSearch(false);
                }} className="min-h-11 flex items-center gap-4 p-4 hover:bg-white/5 rounded-2xl transition-colors text-left border border-transparent hover:border-white/5 min-w-11">
                  <img src={u.avatar || null} className="w-12 h-12 rounded-full border border-white/10 shadow-md bg-black object-cover" />
                  <span className="font-bold text-base text-white">{u.username}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/95 backdrop-blur-md sm:p-4 perspective-[1000px]">
        {notice && (
          <div role="status" aria-live="polite" className="fixed top-6 left-1/2 -translate-x-1/2 z-[320] max-w-[90vw] px-4 py-2.5 rounded-2xl bg-black/85 border border-white/15 text-white text-sm font-medium text-center shadow-lg">
            {notice}
          </div>
        )}
        <motion.div
           initial={{ opacity: 0, rotateX: 10, scale: 0.95 }}
           animate={{ opacity: 1, rotateX: 0, scale: 1 }}
           exit={{ opacity: 0, scale: 0.95, y: 20 }}
           transition={{ type: "spring", damping: 25, stiffness: 300 }}
           className="w-full h-full sm:w-[420px] sm:h-[90vh] sm:max-h-[900px] sm:rounded-[40px] bg-black text-white flex flex-col overflow-hidden sm:border sm:border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)] relative z-10"
        >
          <div className="flex items-center justify-between p-4 bg-black/40 backdrop-blur-xl absolute top-0 left-0 right-0 z-50 border-b border-white/5">
            <button aria-label="Close" onClick={onClose} className="min-h-11 p-2 hover:bg-white/10 transition-colors rounded-full text-white backdrop-blur-md cursor-pointer min-w-11 inline-flex items-center justify-center">
              <X className="w-6 h-6" />
            </button>
            <div role="tablist" aria-label="Spark type" className="flex items-center gap-1 p-1 rounded-full bg-white/[0.06] border border-white/10" data-testid="spark-type-tabs">
              {([['text', 'Text'], ['media', 'Photo or video']] as const).map(([id, label]) => {
                const on = id === 'text' ? mode === 'text' : mode !== 'text';
                return (
                  <button key={id} type="button" role="tab" aria-selected={on}
                    onClick={() => { if (id === 'text') setMode('text'); else setMode(selectedMedia ? 'media' : 'select'); }}
                    className={`min-h-11 px-4 rounded-full text-[13px] font-bold transition-colors ${on ? 'bg-neon-purple text-white' : 'text-white/60 hover:text-white'}`}>
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="w-10"></div>
          </div>
          
          <div className="flex-1 flex flex-col pt-[72px] relative z-0 min-h-0 overflow-hidden">
            {renderContent()}
            {stickerPanel}
          </div>
        </motion.div>
      </div>

      <MusicPicker
        isOpen={showMusicPicker}
        onClose={() => setShowMusicPicker(false)}
        onSelect={(music) => setSelectedMusic(music)}
        currentMusic={selectedMusic}
        context="Spark"
      />
    </AnimatePresence>
  );
}
