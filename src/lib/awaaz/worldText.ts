/**
 * Awaaz Uchhal — each world's own words in English, Hindi, Telugu, Tamil and
 * Kannada: its line on the world card, the names of its 10 "new things" (one
 * per 100 levels; also the level names) and what each chaser's warning says.
 * The Hindi, Telugu, Tamil and Kannada lines still need a native speaker's check.
 *
 * Keys: w{world}_tag, w{world}_new{part}, chase_{skin}. i18n.ts adds these to
 * its table, so tr() and useAwaazT() find them like any other line.
 */
import type { ChaserSkin } from './skins';

type Row = [string, string, string, string, string];

export const WORLD_ROWS: Record<string, Row> = {
  // ---- world 1: Gaon ki Gali
  w1_tag: ['Village lanes, hay carts and sleeping dogs', 'गाँव की गलियाँ, भूसे की गाड़ियाँ और सोते कुत्ते', 'పల్లె సందులు, గడ్డి బండ్లు, నిద్రపోయే కుక్కలు', 'கிராமத் தெருக்கள், வைக்கோல் வண்டிகள், தூங்கும் நாய்கள்', 'ಹಳ್ಳಿಯ ಓಣಿಗಳು, ಹುಲ್ಲಿನ ಗಾಡಿಗಳು, ಮಲಗಿರುವ ನಾಯಿಗಳು'],
  w1_new0: ['Hay bales and drains', 'भूसे के गट्ठर और नालियाँ', 'గడ్డి మోపులు, కాలువలు', 'வைக்கோல் கட்டுகளும் வாய்க்கால்களும்', 'ಹುಲ್ಲಿನ ಕಂತೆಗಳು, ಚರಂಡಿಗಳು'],
  w1_new1: ['Village steps', 'गाँव की सीढ़ियाँ', 'పల్లె మెట్లు', 'கிராமப் படிகள்', 'ಹಳ್ಳಿಯ ಮೆಟ್ಟಿಲುಗಳು'],
  w1_new2: ['Big jumps over canals', 'नहरों पर लंबी छलांग', 'కాలువల మీద పెద్ద దూకులు', 'கால்வாய்களைத் தாண்டும் பெரிய தாவல்கள்', 'ಕಾಲುವೆಗಳ ಮೇಲೆ ದೊಡ್ಡ ಜಿಗಿತಗಳು'],
  w1_new3: ['Rolling tyres', 'लुढ़कते टायर', 'దొర్లే టైర్లు', 'உருளும் டயர்கள்', 'ಉರುಳುವ ಟೈರ್‌ಗಳು'],
  w1_new4: ['Planks over ditches', 'गड्ढों पर तख्ते', 'గుంటల మీద చెక్కలు', 'பள்ளங்களின் மேல் பலகைகள்', 'ಹಳ್ಳಗಳ ಮೇಲೆ ಹಲಗೆಗಳು'],
  w1_new5: ['Bouncy charpai', 'उछालने वाली चारपाई', 'ఎగరేసే నులక మంచం', 'துள்ளும் கயிற்றுக் கட்டில்', 'ಪುಟಿಯುವ ಹಗ್ಗದ ಮಂಚ'],
  w1_new6: ['Crows', 'कौवे', 'కాకులు', 'காக்கைகள்', 'ಕಾಗೆಗಳು'],
  w1_new7: ['Swinging planks and lifts', 'झूलते तख्ते और लिफ़्ट', 'ఊగే చెక్కలు, లిఫ్ట్‌లు', 'ஆடும் பலகைகளும் லிஃப்ட்களும்', 'ತೂಗಾಡುವ ಹಲಗೆಗಳು, ಲಿಫ್ಟ್‌ಗಳು'],
  w1_new8: ['Mud patches', 'कीचड़', 'బురద', 'சேறு', 'ಕೆಸರು'],
  w1_new9: ['Fast handcarts', 'तेज़ ठेले', 'వేగంగా వచ్చే తోపుడు బండ్లు', 'வேகமான தள்ளுவண்டிகள்', 'ವೇಗದ ತಳ್ಳುಗಾಡಿಗಳು'],

  // ---- world 2: Khet aur Nahar
  w2_tag: ['Green fields, canals and tractors', 'हरे खेत, नहरें और ट्रैक्टर', 'పచ్చని పొలాలు, కాలువలు, ట్రాక్టర్లు', 'பச்சை வயல்கள், கால்வாய்கள், டிராக்டர்கள்', 'ಹಸಿರು ಹೊಲಗಳು, ಕಾಲುವೆಗಳು, ಟ್ರ್ಯಾಕ್ಟರ್‌ಗಳು'],
  w2_new0: ['Sacks and canal planks', 'बोरे और नहर के तख्ते', 'బస్తాలు, కాలువ చెక్కలు', 'மூட்டைகளும் கால்வாய்ப் பலகைகளும்', 'ಮೂಟೆಗಳು, ಕಾಲುವೆ ಹಲಗೆಗಳು'],
  w2_new1: ['Wide canals', 'चौड़ी नहरें', 'వెడల్పాటి కాలువలు', 'அகலமான கால்வாய்கள்', 'ಅಗಲವಾದ ಕಾಲುವೆಗಳು'],
  w2_new2: ['Rolling pipes', 'लुढ़कते पाइप', 'దొర్లే పైపులు', 'உருளும் குழாய்கள்', 'ಉರುಳುವ ಪೈಪುಗಳು'],
  w2_new3: ['Sugarcane and scarecrows', 'गन्ना और बिजूका', 'చెరకు, దిష్టిబొమ్మలు', 'கரும்பும் சோளக்காட்டு பொம்மைகளும்', 'ಕಬ್ಬು, ಬೆದರುಬೊಂಬೆಗಳು'],
  w2_new4: ['Swinging planks', 'झूलते तख्ते', 'ఊగే చెక్కలు', 'ஆடும் பலகைகள்', 'ತೂಗಾಡುವ ಹಲಗೆಗಳು'],
  w2_new5: ['Parrots and crows', 'तोते और कौवे', 'చిలుకలు, కాకులు', 'கிளிகளும் காக்கைகளும்', 'ಗಿಳಿಗಳು, ಕಾಗೆಗಳು'],
  w2_new6: ['Bouncy charpai', 'उछालने वाली चारपाई', 'ఎగరేసే నులక మంచం', 'துள்ளும் கயிற்றுக் கட்டில்', 'ಪುಟಿಯುವ ಹಗ್ಗದ ಮಂಚ'],
  w2_new7: ['Lifts at the well', 'कुएँ की लिफ़्ट', 'బావి దగ్గర లిఫ్ట్‌లు', 'கிணற்றடி லிஃப்ட்கள்', 'ಬಾವಿಯ ಲಿಫ್ಟ್‌ಗಳು'],
  w2_new8: ['Wet paddy mud', 'धान के खेत का गीला कीचड़', 'వరి పొలం తడి బురద', 'நெல் வயல் ஈரச் சேறு', 'ಭತ್ತದ ಗದ್ದೆಯ ಹಸಿ ಕೆಸರು'],
  w2_new9: ['Fast tractors', 'तेज़ ट्रैक्टर', 'వేగంగా వచ్చే ట్రాక్టర్లు', 'வேகமான டிராக்டர்கள்', 'ವೇಗದ ಟ್ರ್ಯಾಕ್ಟರ್‌ಗಳು'],

  // ---- chasers (every 100th level)
  chase_bull: ['Run! A runaway bull is behind you.', 'भागो! पीछे एक बेकाबू सांड है।', 'పరుగెత్తండి! వెనుక ఒక ఎద్దు పరుగెత్తుకొస్తోంది.', 'ஓடுங்கள்! பின்னால் ஒரு காளை ஓடி வருகிறது.', 'ಓಡಿ! ಹಿಂದೆ ಒಂದು ಗೂಳಿ ಓಡಿ ಬರುತ್ತಿದೆ.'],
  chase_goats: ['Run! A herd of goats is right behind you.', 'भागो! पीछे बकरियों का झुंड है।', 'పరుగెత్తండి! వెనుక మేకల మంద వస్తోంది.', 'ஓடுங்கள்! பின்னால் ஆடுகள் கூட்டம் வருகிறது.', 'ಓಡಿ! ಹಿಂದೆ ಮೇಕೆಗಳ ಹಿಂಡು ಬರುತ್ತಿದೆ.'],
  chase_buffalo: ['Run! A buffalo has left the canal and is after you.', 'भागो! नहर से निकली भैंस पीछे पड़ी है।', 'పరుగెత్తండి! కాలువ నుంచి బయటికొచ్చిన గేదె వెంటపడింది.', 'ஓடுங்கள்! கால்வாயிலிருந்து வந்த எருமை துரத்துகிறது.', 'ಓಡಿ! ಕಾಲುವೆಯಿಂದ ಬಂದ ಎಮ್ಮೆ ಬೆನ್ನಟ್ಟಿದೆ.'],
  chase_ducks: ['Run! A flock of angry ducks is after you.', 'भागो! गुस्साई बत्तखों का झुंड पीछे है।', 'పరుగెత్తండి! కోపంగా ఉన్న బాతుల గుంపు వెంటపడింది.', 'ஓடுங்கள்! கோபமான வாத்துக் கூட்டம் துரத்துகிறது.', 'ಓಡಿ! ಸಿಟ್ಟಿನ ಬಾತುಕೋಳಿಗಳ ಹಿಂಡು ಬೆನ್ನಟ್ಟಿದೆ.'],
};

/** The emoji shown on the level map and the level card for each chaser. */
export const CHASER_EMOJI: Record<ChaserSkin, string> = { bull: '🐂', goats: '🐐', buffalo: '🐃', ducks: '🦆' };
export function chaseEmoji(skin: string): string { return (CHASER_EMOJI as Record<string, string>)[skin] ?? '🏃'; }

/** Text keys for a world's card line, a part's new thing and a chaser's warning. */
export const worldTagKey = (world: number) => `w${world}_tag`;
export const newThingKey = (world: number, part: number) => `w${world}_new${part}`;
export const chaseKey = (skin: string) => (WORLD_ROWS[`chase_${skin}`] ? `chase_${skin}` : 'chaseOther');
