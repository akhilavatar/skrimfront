import { COLORS } from '../constants/colors';
import { profileLink, profileLinkLabel } from '../lib/profileLink';
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Share, X, Download, Copy, MessageCircle, Twitter, Facebook, Send, Linkedin, Mail, MoreHorizontal, Zap, ChevronLeft } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { AvatarWithRing } from './ui';
import { Tilt3D } from './three/Tilt3D';
import { prefers3D, setPrefers3D, reducedMotion, IDENTITY_3D_KEY } from '../lib/threeD';

export interface ShareProfileSheetProps {
  isOpen: boolean;
  onClose: () => void;
  user: {
    username: string;
    displayName: string;
    avatar: string;
    bio?: string;
    followers: number;
    score?: string | number;
    posts?: number;
  };
}

const THEMES = [
  { id: 'neon', name: '🔮 Neon', gradient: 'from-neon-purple to-neon-blue', colors: [COLORS.primary.neonPurple, COLORS.primary.neonBlue], qr: COLORS.primary.neonPurple, qrBg: 'transparent', glow: 'shadow-[0_0_20px_rgba(176,38,255,0.4)]' },
  { id: 'ocean', name: '🌊 Ocean', gradient: 'from-neon-blue to-[#0066FF]', colors: [COLORS.primary.neonBlue, '#0066FF'], qr: COLORS.primary.neonBlue, qrBg: 'transparent', glow: 'shadow-[0_0_20px_rgba(0,240,255,0.4)]' },
  { id: 'blaze', name: '🔥 Blaze', gradient: 'from-[#FF3366] to-[#FF9933]', colors: ['#FF3366', '#FF9933'], qr: '#FF3366', qrBg: 'transparent', glow: 'shadow-[0_0_20px_rgba(255,51,102,0.4)]' },
  { id: 'vibe', name: '💜 Vibe', gradient: 'from-[#8A2BE2] to-[#FF69B4]', colors: ['#8A2BE2', '#FF69B4'], qr: '#8A2BE2', qrBg: 'transparent', glow: 'shadow-[0_0_20px_rgba(138,43,226,0.4)]' },
  { id: 'nova', name: '⭐ Nova', gradient: 'from-gold to-[#FF8C00]', colors: [COLORS.gold, '#FF8C00'], qr: COLORS.gold, qrBg: 'transparent', glow: 'shadow-[0_0_20px_rgba(255,215,0,0.4)]' },
  { id: 'dark', name: '🌙 Dark', gradient: 'from-[#222] to-[#111]', colors: ['#222222', '#111111'], qr: COLORS.text.primary, qrBg: 'transparent', glow: 'shadow-[0_0_20px_rgba(255,255,255,0.1)]' },
];

const MORE_PLATFORMS = [
  { id: 'arattai', icon: MessageCircle, label: 'Arattai', textClass: 'text-[#FF9933] group-hover:text-white', bgClass: 'bg-[#FF9933]/10 group-hover:bg-[#FF9933]/20 border-2 border-neon-purple shadow-[0_0_15px_rgba(176,38,255,0.4)]', isFeatured: true },
  { id: 'whatsapp', icon: MessageCircle, label: 'WhatsApp', textClass: 'group-hover:text-[#25D366]', bgClass: 'bg-white/5 border border-white/10 group-hover:bg-[#25D366]/20' },
  { id: 'twitter', icon: Twitter, label: 'Twitter/X', textClass: 'group-hover:text-[#1DA1F2]', bgClass: 'bg-white/5 border border-white/10 group-hover:bg-[#1DA1F2]/20' },
  { id: 'facebook', icon: Facebook, label: 'Facebook', textClass: 'group-hover:text-[#1877F2]', bgClass: 'bg-white/5 border border-white/10 group-hover:bg-[#1877F2]/20' },
  { id: 'linkedin', icon: Linkedin, label: 'LinkedIn', textClass: 'group-hover:text-[#0A66C2]', bgClass: 'bg-white/5 border border-white/10 group-hover:bg-[#0A66C2]/20' },
  { id: 'telegram', icon: Send, label: 'Telegram', textClass: 'group-hover:text-[#0088cc]', bgClass: 'bg-white/5 border border-white/10 group-hover:bg-[#0088cc]/20' },
  { id: 'email', icon: Mail, label: 'Email', textClass: 'group-hover:text-[#EA4335]', bgClass: 'bg-white/5 border border-white/10 group-hover:bg-[#EA4335]/20' },
  { id: 'copy', icon: Copy, label: 'Copy Link', textClass: 'group-hover:text-white', bgClass: 'bg-white/5 border border-white/10 group-hover:bg-white/20' }
];

export function ShareProfileSheet({ isOpen, onClose, user }: ShareProfileSheetProps) {
  const [activeTheme, setActiveTheme] = useState(THEMES[0]);
  const [copied, setCopied] = useState(false);
  const [arattaiToast, setArattaiToast] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [view, setView] = useState<'main' | 'more'>('main');
  const [isRevealed, setIsRevealed] = useState(false);
  // 3D round I1: the card leans in 3D unless the person chose a flat card (remembered).
  // 2.5D round 9: it's plain CSS, so the choice shows on every device except on reduced motion.
  const [card3D, setCard3D] = useState(() => prefers3D(IDENTITY_3D_KEY));
  const qrWrapRef = React.useRef<HTMLDivElement>(null);
  const profileUrl = profileLinkLabel(user.username);

  const flashToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 2500);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(profileLink(user.username));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Renders the SkrimCard to a canvas, returning a PNG blob. Falls back to an
  // avatar-less render if the avatar image is cross-origin tainted.
  const generateCardBlob = async (withAvatar = true): Promise<Blob> => {
    const W = 640, H = 800;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, activeTheme.colors[0]);
    grad.addColorStop(1, activeTheme.colors[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Round 14 (IDN-B27): darken light themes so the white text stays readable in the shared picture too.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, 0, W, H);

    // Avatar
    const cx = W / 2, avatarY = 200, avatarR = 90;
    if (withAvatar && user.avatar) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => resolve(im);
          im.onerror = reject;
          im.src = user.avatar;
        });
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, avatarY, avatarR, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, cx - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
        ctx.restore();
      } catch {
        withAvatar = false;
      }
    }
    if (!withAvatar || !user.avatar) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(cx, avatarY, avatarR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((user.displayName || '?').charAt(0).toUpperCase(), cx, avatarY + 4);
    }
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, avatarY, avatarR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = '900 38px sans-serif';
    ctx.fillText(user.displayName, cx, 340);

    ctx.font = '600 22px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(user.username.startsWith('@') ? user.username : `@${user.username}`, cx, 378);

    if (user.bio) {
      ctx.font = 'italic 500 18px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const words = user.bio.split(' ');
      let line = '';
      let y = 430;
      for (const w of words) {
        const test = line + w + ' ';
        if (ctx.measureText(test).width > W - 120 && line) {
          ctx.fillText(line.trim(), cx, y);
          line = w + ' ';
          y += 26;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line.trim(), cx, y);
    }

    const statY = 560;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(60, statY - 40);
    ctx.lineTo(W - 60, statY - 40);
    ctx.stroke();

    const stats: [string, string][] = [
      [String(user.score ?? 0), 'SCORE'],
      [String(user.followers ?? 0), 'FOLLOWERS'],
      [String(user.posts ?? 0), 'POSTS'],
    ];
    const colW = W / 3;
    stats.forEach(([val, label], i) => {
      const x = colW * i + colW / 2;
      ctx.font = '900 26px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(val, x, statY);
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(label, x, statY + 22);
    });

    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('⚡ SkrimChat', cx, H - 40);

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('toBlob failed'));
      }, 'image/png');
    });
  };

  const getCardBlobSafe = async (): Promise<Blob> => {
    try {
      return await generateCardBlob(true);
    } catch {
      return await generateCardBlob(false);
    }
  };

  const handleSaveCard = async () => {
    try {
      const blob = await getCardBlobSafe();
      downloadBlob(blob, `skrimcard-${user.username.replace('@', '')}.png`);
      flashToast('✓ Card saved!');
    } catch {
      flashToast('Could not save card');
    }
  };

  const handleShareCard = async () => {
    try {
      const blob = await getCardBlobSafe();
      const file = new File([blob], `skrimcard-${user.username.replace('@', '')}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'My SkrimChat Card',
          text: `Check out ${user.displayName}'s SkrimChat profile ⚡`,
        });
      } else {
        downloadBlob(blob, file.name);
        flashToast('✓ Card downloaded — share it from your gallery!');
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') flashToast('Could not share card');
    }
  };

  // Improvements round 2 (IDN-I06): a website can't post to Instagram
  // directly. On phones that can share pictures we open the share menu
  // (Instagram is listed there); otherwise we save the card for the story.
  const handleInstagramStory = async () => {
    try {
      const blob = await getCardBlobSafe();
      const file = new File([blob], `skrimcard-${user.username.replace('@', '')}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'My SkrimChat Card' });
      } else {
        downloadBlob(blob, file.name);
        flashToast('✓ Card saved. Open Instagram and add it to your story.');
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') flashToast('Could not prepare the card');
    }
  };

  const handleDownloadQR = () => {
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) {
      flashToast('Could not generate QR');
      return;
    }
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const pad = 24;
      const size = 320;
      const canvas = document.createElement('canvas');
      canvas.width = size + pad * 2;
      canvas.height = size + pad * 2;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = COLORS.background.surface;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, pad, pad, size, size);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(blob, `skrimchat-qr-${user.username.replace('@', '')}.png`);
          flashToast('✓ QR code saved!');
        }
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      flashToast('Could not generate QR');
    };
    img.src = url;
  };

  const handlePlatformShare = (platform: any) => {
    const fullUrl = profileLink(user.username);
    const shareText = `Check out ${user.displayName}'s SkrimChat profile ⚡`;

    if (platform.id === 'copy') {
      handleCopy();
    } else if (platform.id === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + fullUrl)}`, '_blank');
    } else if (platform.id === 'twitter') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(fullUrl)}&hashtags=SkrimChat`, '_blank');
    } else if (platform.id === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(fullUrl)}`, '_blank');
    } else if (platform.id === 'linkedin') {
      window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(fullUrl)}`, '_blank');
    } else if (platform.id === 'telegram') {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(fullUrl)}&text=${encodeURIComponent(shareText)}`, '_blank');
    } else if (platform.id === 'email') {
      window.open(`mailto:?subject=${encodeURIComponent('Check out my SkrimChat profile!')}&body=${encodeURIComponent(shareText + '\n\n' + fullUrl)}`, '_blank');
    } else if (platform.id === 'arattai') {
      navigator.clipboard.writeText(fullUrl).then(() => {
        setArattaiToast(true);
        setTimeout(() => setArattaiToast(false), 3000);
      });
    }
  };

  // Reset view when closing
  const handleClose = () => {
    onClose();
    setTimeout(() => {
      setView('main');
      setIsRevealed(false);
    }, 300);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[150] flex flex-col justify-end pointer-events-none">
        {/* Backdrop */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm pointer-events-auto"
        />

        {/* Sheet Content */}
        <motion.div 
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: "spring", bounce: 0, duration: 0.5 }}
          className="relative w-full max-w-md mx-auto bg-skrim-surface/90 backdrop-blur-xl border border-neon-purple/30 rounded-t-[28px] pointer-events-auto flex flex-col h-[85vh] overflow-hidden"
        >
          {/* Header */}
          <div className="flex flex-col items-center pt-4 pb-4 relative shrink-0 z-20 bg-skrim-surface/90">
            <div className="w-12 h-1.5 bg-white/20 rounded-full mb-4 cursor-grab active:cursor-grabbing" />
            
            {view === 'more' && (
              <button aria-label="Back" onClick={() => setView('main')} className="min-w-11 min-h-11 inline-flex items-center justify-center absolute left-4 top-4 p-2 rounded-full bg-white/5 hover:bg-white/10 transition">
                <ChevronLeft className="w-6 h-6 text-gray-400" />
              </button>
            )}

            <button aria-label="Close" onClick={handleClose} className="absolute right-4 top-4 p-2 rounded-full bg-white/5 hover:bg-white/10 transition">
              <X className="w-5 h-5 text-gray-400" />
            </button>
            
            <h3 className="text-white font-bold text-lg flex items-center gap-2">
              {view === 'main' ? 'Share Your Identity' : 'More Options'} <Zap className="w-4 h-4 text-neon-purple fill-neon-purple" />
            </h3>
          </div>

          {/* Scrollable Area */}
          <div className="flex-1 overflow-x-hidden overflow-y-auto no-scrollbar relative w-full">
            <AnimatePresence mode="wait">
              {view === 'main' && (
                <motion.div 
                  key="main-view"
                  initial={{ x: '-100%', opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: '-100%', opacity: 0 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                  className="px-5 pb-8 flex flex-col space-y-8 absolute w-full"
                >
                  
                  {/* Improvements round 2 (IDN-I06): the ways most people share, one tap each, first. */}
                  <div className="grid grid-cols-5 gap-2" data-testid="share-quick-row" role="group" aria-label="Share quickly">
                    {([
                      { id: 'copy', label: copied ? 'Copied ✓' : 'Copy link', emoji: '🔗', run: () => { handleCopy(); flashToast('✓ Link copied'); } },
                      { id: 'whatsapp', label: 'WhatsApp', emoji: '💬', run: () => handlePlatformShare({ id: 'whatsapp' }) },
                      { id: 'telegram', label: 'Telegram', emoji: '✈️', run: () => handlePlatformShare({ id: 'telegram' }) },
                      { id: 'instagram', label: 'Instagram story', emoji: '📸', run: () => { void handleInstagramStory(); } },
                      { id: 'save', label: 'Save image', emoji: '⬇️', run: () => { void handleSaveCard(); } },
                    ]).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={b.run}
                        data-testid={`share-quick-${b.id}`}
                        className="flex flex-col items-center gap-1.5 min-h-[72px] rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 px-1 py-2 transition"
                      >
                        <span className="text-2xl leading-none" aria-hidden="true">{b.emoji}</span>
                        <span className="text-[11px] font-semibold text-white/80 text-center leading-tight">{b.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Themes Selector */}
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 hide-scroll-bar">
                    {THEMES.map(theme => (
                      <button
                        key={theme.id}
                        onClick={() => setActiveTheme(theme)}
                        className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all border ${
                          activeTheme.id === theme.id 
                          ? 'border-white/50 bg-white/20 text-white' 
                          : 'border-white/10 bg-white/5 text-gray-400 hover:bg-white/10'
                        }`}
                      >
                        {theme.name}
                      </button>
                    ))}
                  </div>

                  {/* SEC 1: SKRIMCARD */}
                  <div className="flex flex-col gap-4 relative">
                    <AnimatePresence mode="wait">
                      {!isRevealed ? (
                        <motion.div
                          key="slider-gate"
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, y: -20, scale: 1.02 }}
                          className="w-full h-[360px] rounded-[24px] bg-skrim-bg border border-neon-purple/35 p-6 flex flex-col justify-between items-center relative overflow-hidden shadow-[0_0_25px_rgba(176,38,255,0.15)]"
                        >
                          {/* Holographic grid lines and particle beams */}
                          <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f192e_1px,transparent_1px),linear-gradient(to_bottom,#1f192e_1px,transparent_1px)] bg-[size:16px_16px] opacity-35 pointer-events-none" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent z-0 pointer-events-none" />
                          
                          {/* Futuristic holographic circle rings */}
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border border-neon-blue/20 rounded-full animate-ping [animation-duration:3s] pointer-events-none" />
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 border-2 border-dashed border-neon-purple/20 rounded-full animate-spin [animation-duration:12s] pointer-events-none" />

                          <div className="relative z-10 text-center flex flex-col items-center mt-6">
                            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-neon-purple/20 to-neon-blue/20 border border-neon-blue/40 flex items-center justify-center mb-4 shadow-[0_0_15px_rgba(0,240,255,0.2)]">
                              <Zap className="w-8 h-8 text-neon-blue animate-pulse" />
                            </div>
                            <h4 className="text-white font-black text-base tracking-wide uppercase">Share your profile card</h4>
                            <p className="text-gray-400 text-xs mt-1 px-4">Slide to share a picture of your profile card</p>
                          </div>

                          {/* Futuristic Slider Track */}
                          <div className="w-full bg-white/5 border border-white/10 h-14 rounded-2xl relative p-1 flex items-center z-10 overflow-hidden">
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <span className="text-xs font-bold tracking-wider text-white/85 select-none">
                                Slide to share
                              </span>
                            </div>
                            <motion.div
                              drag="x"
                              dragConstraints={{ left: 0, right: 300 }}
                              dragElastic={0.05}
                              onDragEnd={(e, info) => {
                                if (info.offset.x > 180) {
                                  setIsRevealed(true);
                                }
                              }}
                              whileDrag={{ scale: 1.05 }}
                              // Round 14 (IDN-B27): keyboard and screen-reader users can press it instead of sliding.
                              role="button"
                              tabIndex={0}
                              aria-label="Show my profile card"
                              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsRevealed(true); } }}
                              className="w-12 h-12 rounded-xl bg-gradient-to-r from-neon-purple to-neon-blue shadow-[0_0_15px_var(--color-neon-blue)] flex items-center justify-center cursor-grab active:cursor-grabbing z-20"
                            >
                              <Share className="w-5 h-5 text-black stroke-[3px]" />
                            </motion.div>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="profile-hologram"
                          initial={{ opacity: 0, y: 30, scale: 0.9, filter: "brightness(2) contrast(1.2)" }}
                          animate={{ opacity: 1, y: 0, scale: 1, filter: "brightness(1) contrast(1)" }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ duration: 0.6, ease: "easeOut" }}
                          className="w-full relative group"
                        >
                          {/* Animated Scanline Overlay */}
                          <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden rounded-[24px]">
                            <motion.div
                              animate={{ y: ["-100%", "200%"] }}
                              transition={{ repeat: Infinity, duration: 2.2, ease: "linear" }}
                              className="w-full h-1/2 bg-gradient-to-b from-transparent via-neon-blue/35 to-transparent shadow-[0_0_30px_var(--color-neon-blue)]"
                            />
                          </div>

                          {/* Tech Grid Background Overlay */}
                          <div className="absolute inset-0 pointer-events-none z-20 bg-[linear-gradient(to_right,rgba(0,240,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,240,255,0.05)_1px,transparent_1px)] bg-[size:12px_12px] opacity-40 rounded-[24px]" />

                          {/* 3D round I1: the card leans in 3D with the phone, a finger or the mouse, with a moving shine.
                              The saved and shared picture is drawn separately and stays flat. */}
                          <Tilt3D still={!card3D} radius={24} maxDeg={12} ariaLabel="Your SkrimChat card">
                          <motion.div 
                            layoutId="skrimcard"
                            className={`w-full rounded-[24px] p-6 bg-gradient-to-br ${activeTheme.gradient} border border-white/20 relative overflow-hidden ${activeTheme.glow}`}
                          >
                            {/* Texture overlay */}
                            <div className="absolute inset-0 opacity-20 mix-blend-overlay pointer-events-none bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiLz48cmVjdCB3aWR0aD0iMSIgaGVpZ2h0PSIxIiBmaWxsPSIjMDAwIi8+PC9zdmc+')]"></div>
                            
                            {/* Round 14 (IDN-B27): a dark layer keeps white text readable on light themes. */}
                            <div className="absolute inset-0 bg-black/40 pointer-events-none" />

                            {/* Visual Shimmer effect */}
                            <div className="absolute inset-0 w-[200%] h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-[100%] animate-[shimmer_3s_infinite]" />

                            <div className="relative z-10 flex flex-col items-center text-center">
                              <AvatarWithRing src={user.avatar} size="xl" className="mb-4 ring-2 ring-white shadow-xl" />
                              {/* Round 14 (IDN-B27): no "Creator" badge — the app has no creator flag, so it showed on every account. */}
                              <h2 className="text-2xl font-black text-white tracking-tight drop-shadow-md">{user.displayName}</h2>
                              <p className="text-white font-semibold text-sm mb-4 drop-shadow-md">{user.username.startsWith('@') ? user.username : '@'+user.username}</p>
                              
                              {user.bio && (
                                <p className="text-white text-sm font-medium mb-6 drop-shadow-md leading-relaxed px-4 text-center line-clamp-3">"{user.bio}"</p>
                              )}

                              <div className="flex items-center justify-center gap-6 w-full py-4 border-t border-white/20">
                                <div className="flex flex-col items-center">
                                  <span className="text-white font-black text-lg drop-shadow-md">{user.score ?? 0}</span>
                                  <span className="text-white/90 text-xs font-bold">Score</span>
                                </div>
                                <div className="flex flex-col items-center">
                                  <span className="text-white font-black text-lg drop-shadow-md">{user.followers}</span>
                                  <span className="text-white/90 text-xs font-bold">Followers</span>
                                </div>
                                <div className="flex flex-col items-center">
                                  <span className="text-white font-black text-lg drop-shadow-md">{user.posts ?? 0}</span>
                                  <span className="text-white/90 text-xs font-bold">Posts</span>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                          </Tilt3D>
                          
                          {/* Close/Reset Presentation button */}
                          <button
                            onClick={() => setIsRevealed(false)}
                            className="absolute top-3 right-3 z-30 p-1.5 rounded-lg bg-black/60 border border-white/10 text-white/70 hover:text-white hover:bg-black/80 transition-all text-[10px] uppercase font-mono tracking-widest flex items-center gap-1 animate-pulse"
                          >
                            <span>Reset Hologram</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {isRevealed && (
                      <div className="flex gap-3">
                        <button onClick={handleSaveCard} className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 transition-colors">
                          <Download className="w-4 h-4" /> Save Card
                        </button>
                        <button onClick={handleShareCard} className="flex-1 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 transition-colors">
                          <Share className="w-4 h-4" /> Share Card
                        </button>
                      </div>
                    )}
                    {isRevealed && !reducedMotion() && (
                      <button
                        type="button"
                        onClick={() => { const next = !card3D; setCard3D(next); setPrefers3D(next, IDENTITY_3D_KEY); }}
                        aria-pressed={card3D}
                        className="self-end min-h-9 px-3 rounded-full bg-white/5 text-[11px] font-bold text-white/70"
                      >
                        {card3D ? 'Flat card' : 'Card with depth'}
                      </button>
                    )}
                  </div>

                  {/* SEC 2: QR CODE */}
                  <div className="flex flex-col items-center justify-center py-6 px-4 bg-white/5 border border-white/10 rounded-3xl relative overflow-hidden">
                    {/* Background Glow */}
                    <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 blur-[60px] opacity-40 rounded-full transition-colors`} style={{ backgroundColor: activeTheme.qr }} />
                    
                    <div className="bg-transparent p-4 rounded-2xl relative z-10 flex flex-col items-center group">
                      {/* TRM-B36: the theme colours the frame; the code itself is always dark on white with a quiet border, so every phone camera can read it. */}
                      <div ref={qrWrapRef} className={`p-3 bg-white rounded-2xl transition-shadow relative ${activeTheme.glow}`}>
                        <QRCodeSVG 
                          value={profileLink(user.username)} 
                          size={160}
                          bgColor="#FFFFFF"
                          fgColor="#111111"
                          level="H"
                          includeMargin={true}
                          imageSettings={{
                            // Low round 4 (IDN-B09): no outside icon request; the zap badge is drawn on top below.
                            src: 'data:image/svg+xml;utf8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2232%22 height=%2232%22%3E%3Crect width=%2232%22 height=%2232%22 fill=%22white%22/%3E%3C/svg%3E',
                            x: undefined,
                            y: undefined,
                            height: 32,
                            width: 32,
                            excavate: true,
                          }}
                        />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-skrim-bg rounded-lg border-2 border-white/20 flex items-center justify-center shadow-lg">
                            <Zap className="w-6 h-6 text-white fill-white" />
                        </div>
                      </div>
                      <p className="mt-6 text-sm font-bold text-white tracking-wide">Scan to visit my SkrimChat</p>
                      <button onClick={handleDownloadQR} className="mt-4 px-6 py-2.5 bg-white/10 hover:bg-white/20 rounded-full text-xs font-bold text-white flex items-center gap-2 transition-colors border border-white/10">
                        <Download className="w-3.5 h-3.5" /> Download QR
                      </button>
                    </div>
                  </div>

                  {/* SEC 5: SKRIMCHAT EXCLUSIVE SHARE */}
                  <div className="flex flex-col gap-3 pt-2">
                    <button 
                      onClick={() => setView('more')}
                      className="w-full flex items-center gap-4 bg-white/5 border border-white/10 hover:bg-white/10 p-4 rounded-2xl transition-all group"
                    >
                      <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <MoreHorizontal className="w-5 h-5 text-gray-300" />
                      </div>
                      <div className="flex flex-col items-start">
                        <span className="text-white font-bold">More Options</span>
                        <span className="text-xs text-gray-400">Share to other social platforms</span>
                      </div>
                    </button>
                  </div>
                  
                  <div className="h-20" />
                </motion.div>
              )}

              {view === 'more' && (
                <motion.div 
                  key="more-view"
                  initial={{ x: '100%', opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: '100%', opacity: 0 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                  className="px-5 pb-8 flex flex-col space-y-6 absolute w-full"
                >
                  
                  <div className="flex flex-col bg-white/5 border border-white/10 rounded-3xl p-6 relative overflow-hidden">
                     {/* Glow for featured app */}
                     <div className="absolute top-0 right-0 w-32 h-32 bg-neon-purple/20 blur-[50px] pointer-events-none rounded-full" />
                     
                     <div className="grid grid-cols-4 gap-y-8 gap-x-2 relative z-10">
                        {MORE_PLATFORMS.map((platform, i) => (
                          <button 
                            key={i}
                            onClick={() => handlePlatformShare(platform)}
                            className="flex flex-col items-center gap-3 group relative"
                          >
                            <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 group-hover:scale-110 ${platform.bgClass}`}>
                              <platform.icon className={`w-6 h-6 text-gray-300 transition-colors ${platform.textClass}`} />
                            </div>
                            <div className="flex flex-col items-center gap-1">
                               <span className="text-[11px] font-bold text-gray-300 group-hover:text-white transition-colors text-center w-full truncate px-1">
                                 {platform.id === 'arattai' ? '🇮🇳 Arattai' : platform.label}
                               </span>
                               {copied && platform.id === 'copy' && (
                                 <span className="text-[9px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded-full absolute -bottom-5 whitespace-nowrap">✓ Copied!</span>
                               )}
                            </div>
                          </button>
                        ))}
                     </div>
                  </div>

                  <AnimatePresence>
                    {arattaiToast && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="bg-skrim-surface-7 border border-[#333] p-3 rounded-2xl flex items-center justify-center mt-2"
                      >
                        <p className="text-sm font-medium text-white text-center">
                          🔗 Link copied! Open Arattai and paste to share
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Quick Copy Link Bar */}
                  <div className="flex flex-col gap-2 pt-4">
                     <span className="text-xs font-bold text-gray-400 px-1">Profile Link</span>
                     <div className="flex items-center gap-2 bg-skrim-surface-7 border border-[#333] p-1.5 rounded-2xl">
                        <div className="flex-1 px-4 text-sm text-gray-300 font-medium truncate">
                          🔗 {profileUrl}
                        </div>
                        <motion.button 
                          whileTap={{ scale: 0.95 }}
                          onClick={handleCopy}
                          className={`px-4 py-3 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors ${copied ? 'bg-green-500/20 text-green-400' : 'bg-white/10 text-white hover:bg-white/20'}`}
                        >
                          {copied ? <>✓ Copied!</> : <><Copy className="w-4 h-4" /> Copy</>}
                        </motion.button>
                     </div>
                  </div>
                  
                  <div className="h-20" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <AnimatePresence>
          {actionToast && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-skrim-surface-7 border border-[#333] px-4 py-2.5 rounded-2xl pointer-events-none z-[160]"
            >
              <p className="text-sm font-medium text-white text-center whitespace-nowrap">{actionToast}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AnimatePresence>
  );
}

