import React from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { motion, AnimatePresence } from 'motion/react';
import { Type, Zap, Eye, Check, Feather, Bold, Palette, Vibrate, Box } from 'lucide-react';
import { useSettingsStore, FontScale } from '../store/settingsStore';
import { SettingSwitch } from './ui/SettingSwitch';
import { SettingsHeader } from './settings/SettingsHeader';
import { threeDBlock, type ThreeDBlock } from '../lib/threeD';

// 2.5D round 1: the depth views (charts, wheels, maps, chests, rings…) now
// show on every device. What changes with the device is motion: when it asks
// for less motion, nothing spins, drifts or tilts by itself. A few views also
// have an optional "3D" button, which needs WebGL and a faster device.
const THREE_D_OFF: Record<ThreeDBlock, string> = {
  'reduced-motion':
    'This device asks for less motion, so nothing spins, drifts or tilts by itself; you can still drag and tap. To turn motion on: on Windows, Settings > Accessibility > Visual effects > Animation effects. On a Mac, System Settings > Accessibility > Display > turn off Reduce motion. On a phone, turn off Reduce motion (iPhone) or Remove animations (Android). Then reload the app.',
  'few-cores': 'Motion is on. The optional "3D" buttons are hidden, because this device looks too slow for 3D (2 or fewer processor cores).',
  'low-memory': 'Motion is on. The optional "3D" buttons are hidden, because this device has 2 GB of memory or less.',
  'no-webgl':
    'Motion is on. The optional "3D" buttons are hidden, because this browser can\'t draw 3D (WebGL is off). In Chrome: Settings > System > turn on "Use graphics acceleration when available", then restart Chrome.',
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onBack?: () => void;
}

const FONT_SCALES: { id: FontScale; label: string; preview: string }[] = [
  { id: 'small', label: 'Small', preview: 'Aa' },
  { id: 'normal', label: 'Normal', preview: 'Aa' },
  { id: 'large', label: 'Large', preview: 'Aa' },
  { id: 'xl', label: 'XL', preview: 'Aa' },
];

const FONT_SCALE_CLASS: Record<FontScale, string> = {
  small: 'text-xs',
  normal: 'text-base',
  large: 'text-xl',
  xl: 'text-2xl',
};

export function AccessibilitySettingsSheet({ isOpen, onClose, onBack }: Props) {
  // Round 14 (IDN-B23): Esc goes back, the same as the header button.
  useEscapeKey(isOpen, () => (onBack ?? onClose)());
  const { fontScale, setFontScale, reduceMotion, setReduceMotion, highContrast, setHighContrast, liteMode, boldText, colorBlindAccents, hapticsEnabled, setExtraA11y } = useSettingsStore();
  // Checked each time the sheet opens, so a changed device setting shows after a reload.
  const block3D = React.useMemo(() => (isOpen ? threeDBlock() : null), [isOpen]);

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
            role="dialog" aria-modal="true" aria-label="Accessibility"
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden"
          >
            <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
            <SettingsHeader
              title="Accessibility"
              icon={<Eye className="w-5 h-5 text-neon-blue" />}
              onBack={onBack}
              onDone={onClose}
            />

            <div className="p-5 flex flex-col gap-6 overflow-y-auto pb-12">

              {/* Font Scale */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Type className="w-4 h-4 text-neon-purple" />
                  <p className="text-sm font-bold text-white tracking-wide">Font Size</p>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {FONT_SCALES.map((fs) => (
                    <button
                      key={fs.id}
                      type="button"
                      aria-pressed={fontScale === fs.id}
                      aria-label={`Text size ${fs.label}`}
                      onClick={() => setFontScale(fs.id)}
                      className={`flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all ${
                        fontScale === fs.id
                          ? 'border-neon-purple bg-neon-purple/10'
                          : 'border-white/10 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <span className={`font-black text-white leading-none ${FONT_SCALE_CLASS[fs.id]}`}>
                        {fs.preview}
                      </span>
                      <span className="text-[10px] font-semibold text-gray-400">{fs.label}</span>
                      {fontScale === fs.id && (
                        <Check className="w-3 h-3 text-neon-purple" />
                      )}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-2 px-1">
                  Preview: <span className={`text-gray-300 font-medium ${FONT_SCALE_CLASS[fontScale]}`}>SkrimChat</span>
                </p>
              </div>

              {/* Improvements round 2 (SET-I21, SET-I23): every on/off choice is
                  one big row you can tap anywhere. */}
              <div className="flex flex-col gap-3">
                <SettingSwitch
                  testId="a11y-lite-mode"
                  title="Lite mode"
                  icon={<Feather className="w-5 h-5 text-neon-purple" />}
                  description="No blur or glow and fewer moving parts. Smoother on older phones and easier on the battery."
                  checked={liteMode}
                  onChange={(v) => setExtraA11y({ liteMode: v })}
                />
                <SettingSwitch
                  testId="a11y-reduce-motion"
                  title="Reduce motion"
                  icon={<Zap className="w-5 h-5 text-[#FF9933]" />}
                  description="Turn off animations and slide-ins"
                  checked={reduceMotion}
                  onChange={setReduceMotion}
                  onClassName="bg-[#FF9933]"
                />
                <SettingSwitch
                  testId="a11y-bold-text"
                  title="Bold text"
                  icon={<Bold className="w-5 h-5 text-white" />}
                  description="Makes everyday text heavier and easier to read"
                  checked={boldText}
                  onChange={(v) => setExtraA11y({ boldText: v })}
                />
                <SettingSwitch
                  testId="a11y-high-contrast"
                  title="High contrast"
                  icon={<Eye className="w-5 h-5 text-white" />}
                  description="Brighter text and clearer edges on buttons and boxes"
                  checked={highContrast}
                  onChange={setHighContrast}
                  onClassName="bg-neon-blue"
                />
                <SettingSwitch
                  testId="a11y-colour-blind"
                  title="Colour-blind friendly colours"
                  icon={<Palette className="w-5 h-5 text-[#4ea8ff]" />}
                  description="Green and red signs (like online or errors) show as blue and orange"
                  checked={colorBlindAccents}
                  onChange={(v) => setExtraA11y({ colorBlindAccents: v })}
                />
                <SettingSwitch
                  testId="a11y-haptics"
                  title="Vibration"
                  icon={<Vibrate className="w-5 h-5 text-neon-purple" />}
                  description="Short buzzes on taps, reactions and game moments"
                  checked={hapticsEnabled}
                  onChange={(v) => setExtraA11y({ hapticsEnabled: v })}
                />
              </div>

              {/* 2.5D round 1: depth and motion, and why motion or the 3D buttons are off here. */}
              <div data-testid="a11y-3d-status" className="p-4 bg-white/5 border border-white/10 rounded-2xl flex gap-3">
                <Box className="w-5 h-5 text-neon-blue shrink-0" aria-hidden />
                <div>
                  <p className="text-sm font-bold text-white">Depth and motion</p>
                  <p className="text-xs text-white/60 leading-relaxed mt-0.5">
                    {block3D ? THREE_D_OFF[block3D] : 'On for this device. Charts, wheels and maps have depth and gentle motion, and a few views also have a "3D" button.'}
                  </p>
                </div>
              </div>

              {/* Theme note */}
              <div className="p-4 bg-neon-purple/10 border border-neon-purple/20 rounded-2xl">
                <p className="text-xs text-neon-purple font-medium leading-relaxed">
                  💡 High contrast works best with the <span className="font-bold">Dark Space</span> or <span className="font-bold">Midnight</span> chat themes.
                  Switch themes in any chat via the chat customization menu.
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
