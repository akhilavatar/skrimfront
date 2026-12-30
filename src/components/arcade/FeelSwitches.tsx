/**
 * Music and vibration switches for the arcade 3D games (one choice for all
 * of them). The Hindi, Telugu, Tamil and Kannada words need a native
 * speaker's check before release.
 */
import { useFeel } from '../../lib/feel/switches';

type Five = [string, string, string, string, string];
const TEXT: Record<'music' | 'vibrate' | 'vibrateLine', Five> = {
  music: ['Music', 'संगीत', 'సంగీతం', 'இசை', 'ಸಂಗೀತ'],
  vibrate: ['Vibration', 'कंपन', 'వైబ్రేషన్', 'அதிர்வு', 'ಕಂಪನ'],
  vibrateLine: ['Short buzzes on bumps and wins (Android phones).', 'टक्कर और जीत पर छोटा कंपन (Android फ़ोन)।', 'ఢీకొట్టినప్పుడు, గెలిచినప్పుడు చిన్న వైబ్రేషన్ (Android ఫోన్లు).', 'மோதும்போதும் வெல்லும்போதும் சிறு அதிர்வு (Android போன்கள்).', 'ಡಿಕ್ಕಿ ಮತ್ತು ಗೆಲುವಿನಲ್ಲಿ ಸಣ್ಣ ಕಂಪನ (Android ಫೋನ್‌ಗಳು).'],
};
const IDX: Record<string, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function FeelSwitches({ lang, accent }: { lang: string; accent: string }) {
  const [feel, setFeel] = useFeel();
  const tx = (k: keyof typeof TEXT) => TEXT[k][IDX[lang] ?? 0] || TEXT[k][0];
  const row = (label: string, on: boolean, flip: () => void, line?: string) => (
    <button onClick={flip} role="switch" aria-checked={on} aria-label={label} className="w-full flex items-center gap-3 rounded-2xl bg-white/5 p-3 text-left">
      <span className="flex-1"><span className="block text-white text-sm font-bold">{label}</span>{line && <span className="block text-white/55 text-[11px]">{line}</span>}</span>
      <span className="w-11 h-6 rounded-full relative transition-colors" style={{ background: on ? accent : 'rgba(255,255,255,0.15)' }}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
  return (
    <div className="mt-4 space-y-2">
      {row(tx('music'), feel.music, () => setFeel({ ...feel, music: !feel.music }))}
      {row(tx('vibrate'), feel.vibrate, () => setFeel({ ...feel, vibrate: !feel.vibrate }), tx('vibrateLine'))}
    </div>
  );
}
