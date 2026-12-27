/**
 * Awaaz Uchhal — game text added by the improvement rounds (December 2026),
 * in English, Hindi, Telugu, Tamil and Kannada. Kept apart from i18n.ts so the
 * other games that share i18n.ts's language picker aren't touched. The Hindi,
 * Telugu, Tamil and Kannada lines still need a native speaker's check.
 */
type Row = [string, string, string, string, string];

export const MORE_ROWS: Record<string, Row> = {
  // round 2: smooth on every phone
  showSpeed: ['Show speed (frames per second)', 'स्पीड दिखाएँ (फ़्रेम प्रति सेकंड)', 'వేగం చూపించు (సెకనుకు ఫ్రేమ్‌లు)', 'வேகம் காட்டு (ஒரு நொடிக்கு ஃபிரேம்கள்)', 'ವೇಗ ತೋರಿಸಿ (ಸೆಕೆಂಡಿಗೆ ಫ್ರೇಮ್‌ಗಳು)'],
  autoLighterNote: ['The game made the picture lighter on this phone to keep it smooth. Pick a picture setting to change it.', 'गेम को स्मूद रखने के लिए इस फ़ोन पर तस्वीर हल्की की गई है। बदलने के लिए कोई तस्वीर सेटिंग चुनें।', 'ఆట సాఫీగా సాగడానికి ఈ ఫోన్‌లో చిత్రాన్ని తేలిక చేశాం. మార్చడానికి ఒక చిత్ర సెట్టింగ్ ఎంచుకోండి.', 'விளையாட்டு சீராக ஓட இந்த போனில் படம் இலகுவாக்கப்பட்டது. மாற்ற ஒரு பட அமைப்பைத் தேர்ந்தெடுக்கவும்.', 'ಆಟ ಸರಾಗವಾಗಿ ನಡೆಯಲು ಈ ಫೋನ್‌ನಲ್ಲಿ ಚಿತ್ರವನ್ನು ಹಗುರಗೊಳಿಸಲಾಗಿದೆ. ಬದಲಾಯಿಸಲು ಒಂದು ಚಿತ್ರ ಸೆಟ್ಟಿಂಗ್ ಆರಿಸಿ.'],
  madeLighter: ['Picture made lighter to keep the game smooth', 'गेम स्मूद रखने के लिए तस्वीर हल्की की गई', 'ఆట సాఫీగా ఉండేలా చిత్రాన్ని తేలిక చేశాం', 'விளையாட்டு சீராக இருக்க படம் இலகுவாக்கப்பட்டது', 'ಆಟ ಸರಾಗವಾಗಿರಲು ಚಿತ್ರವನ್ನು ಹಗುರಗೊಳಿಸಲಾಗಿದೆ'],
};
