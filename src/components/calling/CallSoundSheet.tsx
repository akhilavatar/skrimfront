/**
 * Improvement round 5 (CALL-I03, CALL-I07): the call's Sound sheet — where
 * the other person's voice plays (phone, speaker, Bluetooth, headphones),
 * which microphone you use, and, on video calls, low-data mode.
 */
import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useCallStore } from "../../store/callStore";
import { canPickOutput, useAudioDevices, type AudioChoice } from "../../lib/calling/audioDevices";
import { CALL_THEME } from "../../lib/calling/callTheme";
import { flashToast } from "../../lib/flashToast";
import { Bluetooth, Check, Headphones, Mic, Smartphone, Volume2, Wifi, X } from "../ui/icons";
import { Switch } from "../ui/Switch";

const KIND_ICON = { bluetooth: Bluetooth, headphones: Headphones, speaker: Volume2, earpiece: Smartphone, other: Volume2 } as const;

function Row({ icon: Icon, label, selected, onPick }: { icon: React.ComponentType<{ className?: string }>; label: string; selected: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      className={`w-full min-h-12 flex items-center gap-3 px-3 rounded-2xl text-left transition-colors ${selected ? "bg-neon-blue/10 border border-neon-blue/40" : "hover:bg-white/5 border border-transparent"}`}
    >
      <Icon className={`w-5 h-5 ${selected ? "text-neon-blue" : "text-white/70"}`} />
      <span className="flex-1 text-white text-sm truncate">{label}</span>
      {selected && <Check className="w-4 h-4 text-neon-blue" />}
    </button>
  );
}

export function CallSoundSheet({ open, onClose, video }: { open: boolean; onClose: () => void; video: boolean }) {
  const { outputs, inputs } = useAudioDevices(open);
  const outputId = useCallStore((s) => s.audioOutputId);
  const inputId = useCallStore((s) => s.audioInputId);
  const lowData = useCallStore((s) => s.lowDataMode);
  const pickOutput = canPickOutput();

  const chooseInput = async (d: AudioChoice) => {
    const ok = await useCallStore.getState().setAudioInput(d.deviceId);
    if (!ok) flashToast("Couldn't switch to that microphone. Try another one.");
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[10002] flex items-end sm:items-center justify-center" onClick={onClose}>
          <div className="absolute inset-0 bg-black/50" />
          <motion.div
            role="dialog"
            aria-label="Sound"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] max-h-[80vh] overflow-y-auto ${CALL_THEME.panel}`}
            data-testid="call-sound-sheet"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-white font-bold">Sound</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full flex items-center justify-center text-white/70 hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-white/50 text-xs font-semibold uppercase tracking-wider mt-2 mb-1 px-1">Play sound on</p>
            {pickOutput ? (
              <div role="radiogroup" aria-label="Play sound on" className="flex flex-col gap-1">
                <Row icon={Smartphone} label="This phone (default)" selected={outputId === ""} onPick={() => useCallStore.getState().setAudioOutput("")} />
                {outputs.map((d) => (
                  <Row key={d.deviceId} icon={KIND_ICON[d.kind]} label={d.label} selected={outputId === d.deviceId} onPick={() => useCallStore.getState().setAudioOutput(d.deviceId)} />
                ))}
              </div>
            ) : (
              <p className="text-white/60 text-sm px-1">This browser picks the speaker itself. Connect Bluetooth or headphones and the call moves there.</p>
            )}

            {inputs.length > 1 && (
              <>
                <p className="text-white/50 text-xs font-semibold uppercase tracking-wider mt-4 mb-1 px-1">Microphone</p>
                <div role="radiogroup" aria-label="Microphone" className="flex flex-col gap-1">
                  {inputs.map((d, i) => (
                    <Row key={d.deviceId} icon={KIND_ICON[d.kind] === Volume2 ? Mic : KIND_ICON[d.kind]} label={d.label} selected={inputId ? inputId === d.deviceId : i === 0} onPick={() => void chooseInput(d)} />
                  ))}
                </div>
              </>
            )}

            {video && (
              <div className="mt-4 flex items-center gap-3 px-1">
                <Wifi className="w-5 h-5 text-white/70" />
                <div className="flex-1">
                  <p className="text-white text-sm">Low-data mode</p>
                  <p className="text-white/50 text-xs">Sends smaller video to save mobile data.</p>
                </div>
                <Switch checked={lowData} onChange={(on: boolean) => useCallStore.getState().setLowDataMode(on)} label="Low-data mode" />
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default CallSoundSheet;
