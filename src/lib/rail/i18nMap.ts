/**
 * Skrim Rail live-map rounds — text for the demo label, the all-trains map,
 * the 3D stations and ride, "which train just passed?", the travel log, train
 * facts and Station Khoj, in English, Hindi, Telugu, Tamil and Kannada (the
 * four for a native speaker to check). Joined into lib/rail/i18n.ts.
 */
import type { Row } from '../arcade/i18n';

export const MAP_TEXT: Record<string, Row> = {
  // round 1: the demo network
  demo: ['Demo', 'डेमो', 'డెమో', 'டெமோ', 'ಡೆಮೊ'],
  demoLine: ['Made-up train for testing. Don\'t plan a trip with it.', 'जाँच के लिए बनाई गई नकली ट्रेन। इससे यात्रा की योजना न बनाएँ।', 'పరీక్ష కోసం సృష్టించిన రైలు. దీనితో ప్రయాణం ప్లాన్ చేయకండి.', 'சோதனைக்காக உருவாக்கப்பட்ட ரயில். இதை வைத்துப் பயணம் திட்டமிட வேண்டாம்.', 'ಪರೀಕ್ಷೆಗಾಗಿ ರಚಿಸಿದ ರೈಲು. ಇದನ್ನು ನಂಬಿ ಪ್ರಯಾಣ ಯೋಜಿಸಬೇಡಿ.'],
  demoTry: ['Try the demo train', 'डेमो ट्रेन देखें', 'డెమో రైలు చూడండి', 'டெமோ ரயிலைப் பாருங்கள்', 'ಡೆಮೊ ರೈಲು ನೋಡಿ'],
  demoTryLine: ['Nellore to Hyderabad, with 12 stations', 'नेल्लोर से हैदराबाद, 12 स्टेशन', 'నెల్లూరు నుండి హైదరాబాద్, 12 స్టేషన్లు', 'நெல்லூர் முதல் ஹைதராபாத், 12 நிலையங்கள்', 'ನೆಲ್ಲೂರಿನಿಂದ ಹೈದರಾಬಾದ್, 12 ನಿಲ್ದಾಣಗಳು'],
};
