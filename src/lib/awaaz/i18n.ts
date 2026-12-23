/**
 * Awaaz Uchhal — game text in English, Hindi, Telugu, Tamil and Kannada.
 * The Hindi, Telugu, Tamil and Kannada lines were written for this game and
 * still need a native speaker's check before release.
 * Place names and level names stay as they are (they are Indian names).
 */
import { useEffect, useState } from 'react';

export const LANGS = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'te', name: 'తెలుగు' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'kn', name: 'ಕನ್ನಡ' },
] as const;
export type Lang = (typeof LANGS)[number]['code'];

type Row = [string, string, string, string, string];
const T: Record<string, Row> = {
  play: ['Play', 'खेलें', 'ఆడండి', 'விளையாடு', 'ಆಡಿ'],
  level: ['Level', 'लेवल', 'లెవెల్', 'நிலை', 'ಹಂತ'],
  levels: ['Levels', 'लेवल', 'లెవెల్స్', 'நிலைகள்', 'ಹಂತಗಳು'],
  nextUp: ['Next up', 'अगला', 'తర్వాత', 'அடுத்தது', 'ಮುಂದಿನದು'],
  stars: ['stars', 'सितारे', 'నక్షత్రాలు', 'நட்சத்திரங்கள்', 'ನಕ್ಷತ್ರಗಳು'],
  tapToStart: ['Tap to start', 'शुरू करने के लिए टैप करें', 'ప్రారంభించడానికి నొక్కండి', 'தொடங்க தட்டவும்', 'ಪ್ರಾರಂಭಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ'],
  tapToStartMic: ['Tap to start · mic on', 'टैप करें · माइक चालू', 'నొక్కండి · మైక్ ఆన్', 'தட்டவும் · மைக் ஆன்', 'ಟ್ಯಾಪ್ ಮಾಡಿ · ಮೈಕ್ ಆನ್'],
  readyTouch: ['Tap to jump. Hold for a higher jump, keep holding to glide.', 'कूदने के लिए टैप करें। ऊँची छलांग के लिए दबाए रखें, उड़ने के लिए दबाए ही रखें।', 'దూకడానికి నొక్కండి. ఎత్తుగా దూకడానికి పట్టుకోండి, గాలిలో తేలడానికి పట్టుకునే ఉండండి.', 'குதிக்க தட்டவும். உயரமாக குதிக்க அழுத்திப் பிடிக்கவும், மிதக்க பிடித்தே இருங்கள்.', 'ಜಿಗಿಯಲು ಟ್ಯಾಪ್ ಮಾಡಿ. ಎತ್ತರಕ್ಕೆ ಜಿಗಿಯಲು ಒತ್ತಿ ಹಿಡಿಯಿರಿ, ತೇಲಲು ಹಿಡಿದೇ ಇರಿ.'],
  readyVoice: ['Soft sound to walk, louder to run, shout to jump. Keep shouting to glide.', 'धीमी आवाज़ से चलें, तेज़ से दौड़ें, चिल्लाकर कूदें। उड़ने के लिए चिल्लाते रहें।', 'మెల్లగా శబ్దం చేస్తే నడక, గట్టిగా చేస్తే పరుగు, అరిస్తే దూకు. తేలడానికి అరుస్తూనే ఉండండి.', 'மெதுவான சத்தம் நடக்க, சத்தமாக ஓட, கத்தினால் குதிக்க. மிதக்க கத்திக்கொண்டே இருங்கள்.', 'ಮೆದುವಾದ ಶಬ್ದಕ್ಕೆ ನಡಿಗೆ, ಜೋರಾಗಿ ಓಟ, ಕೂಗಿದರೆ ಜಿಗಿತ. ತೇಲಲು ಕೂಗುತ್ತಲೇ ಇರಿ.'],
  readyBlow: ['Blow (or make any loud sound) to jump. Keep it going to glide.', 'कूदने के लिए फूँक मारें (या कोई तेज़ आवाज़ करें)। उड़ने के लिए जारी रखें।', 'దూకడానికి ఊదండి (లేదా ఏదైనా గట్టి శబ్దం చేయండి). తేలడానికి కొనసాగించండి.', 'குதிக்க ஊதுங்கள் (அல்லது ஏதாவது சத்தம் செய்யுங்கள்). மிதக்க தொடருங்கள்.', 'ಜಿಗಿಯಲು ಊದಿ (ಅಥವಾ ಯಾವುದೇ ಜೋರಾದ ಶಬ್ದ ಮಾಡಿ). ತೇಲಲು ಮುಂದುವರಿಸಿ.'],
  voiceStays: ['🎤 Your voice stays on your phone. Nothing is recorded.', '🎤 आपकी आवाज़ आपके फ़ोन पर ही रहती है। कुछ भी रिकॉर्ड नहीं होता।', '🎤 మీ గొంతు మీ ఫోన్‌లోనే ఉంటుంది. ఏదీ రికార్డ్ చేయబడదు.', '🎤 உங்கள் குரல் உங்கள் போனிலேயே இருக்கும். எதுவும் பதிவு செய்யப்படாது.', '🎤 ನಿಮ್ಮ ಧ್ವನಿ ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲೇ ಉಳಿಯುತ್ತದೆ. ಏನನ್ನೂ ರೆಕಾರ್ಡ್ ಮಾಡಲಾಗುವುದಿಲ್ಲ.'],
  chaseBull: ['Run! A runaway bull is behind you.', 'भागो! पीछे एक बेकाबू सांड है।', 'పరుగెత్తండి! వెనుక ఒక ఎద్దు పరుగెత్తుకొస్తోంది.', 'ஓடுங்கள்! பின்னால் ஒரு காளை ஓடி வருகிறது.', 'ಓಡಿ! ಹಿಂದೆ ಒಂದು ಗೂಳಿ ಓಡಿ ಬರುತ್ತಿದೆ.'],
  chaseGoats: ['Run! A herd of goats is right behind you.', 'भागो! पीछे बकरियों का झुंड है।', 'పరుగెత్తండి! వెనుక మేకల మంద వస్తోంది.', 'ஓடுங்கள்! பின்னால் ஆடுகள் கூட்டம் வருகிறது.', 'ಓಡಿ! ಹಿಂದೆ ಮೇಕೆಗಳ ಹಿಂಡು ಬರುತ್ತಿದೆ.'],
  chaseOther: ['Run! Something is chasing you.', 'भागो! कोई पीछा कर रहा है।', 'పరుగెత్తండి! ఏదో వెంటాడుతోంది.', 'ஓடுங்கள்! ஏதோ துரத்துகிறது.', 'ಓಡಿ! ಏನೋ ಬೆನ್ನಟ್ಟುತ್ತಿದೆ.'],
  cleared: ['Level cleared!', 'लेवल पूरा!', 'లెవెల్ పూర్తి!', 'நிலை முடிந்தது!', 'ಹಂತ ಮುಗಿಯಿತು!'],
  runComplete: ['Run complete!', 'दौड़ पूरी!', 'పరుగు పూర్తి!', 'ஓட்டம் முடிந்தது!', 'ಓಟ ಮುಗಿಯಿತು!'],
  outOfHearts: ['Out of hearts', 'दिल खत्म', 'హృదయాలు అయిపోయాయి', 'இதயங்கள் தீர்ந்தன', 'ಹೃದಯಗಳು ಮುಗಿದವು'],
  caught: ['It caught up!', 'पकड़ लिया!', 'పట్టుకుంది!', 'பிடித்துவிட்டது!', 'ಹಿಡಿದುಬಿಟ್ಟಿತು!'],
  replay: ['Replay', 'फिर खेलें', 'మళ్లీ ఆడండి', 'மீண்டும்', 'ಮತ್ತೆ ಆಡಿ'],
  tryAgain: ['Try again', 'फिर कोशिश करें', 'మళ్లీ ప్రయత్నించండి', 'மீண்டும் முயலுங்கள்', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ'],
  next: ['Next', 'अगला', 'తదుపరి', 'அடுத்து', 'ಮುಂದೆ'],
  todaysBoard: ["Today's board", 'आज का बोर्ड', 'నేటి బోర్డ్', 'இன்றைய பட்டியல்', 'ಇಂದಿನ ಪಟ್ಟಿ'],
  makingLevel: ['Making the level…', 'लेवल बन रहा है…', 'లెవెల్ తయారవుతోంది…', 'நிலை உருவாகிறது…', 'ಹಂತ ತಯಾರಾಗುತ್ತಿದೆ…'],
  dailyLine: ['Same level for everyone, new every day at 6 AM', 'सबके लिए एक ही लेवल, हर दिन सुबह 6 बजे नया', 'అందరికీ ఒకే లెవెల్, ప్రతి రోజు ఉదయం 6 గంటలకు కొత్తది', 'அனைவருக்கும் ஒரே நிலை, தினமும் காலை 6 மணிக்கு புதியது', 'ಎಲ್ಲರಿಗೂ ಒಂದೇ ಹಂತ, ಪ್ರತಿದಿನ ಬೆಳಿಗ್ಗೆ 6ಕ್ಕೆ ಹೊಸದು'],
  todaysRun: ["today's run", 'आज की दौड़', 'నేటి పరుగు', 'இன்றைய ஓட்டம்', 'ಇಂದಿನ ಓಟ'],
  voice: ['Voice', 'आवाज़', 'గొంతు', 'குரல்', 'ಧ್ವನಿ'],
  touch: ['Touch', 'टच', 'టచ్', 'தொடு', 'ಸ್ಪರ್ಶ'],
  voiceSettings: ['Voice settings', 'आवाज़ सेटिंग', 'గొంతు సెట్టింగ్‌లు', 'குரல் அமைப்புகள்', 'ಧ್ವನಿ ಸೆಟ್ಟಿಂಗ್‌ಗಳು'],
  gameSettings: ['Game settings', 'गेम सेटिंग', 'ఆట సెట్టింగ్‌లు', 'விளையாட்டு அமைப்புகள்', 'ಆಟದ ಸೆಟ್ಟಿಂಗ್‌ಗಳು'],
  hero: ['Hero', 'हीरो', 'హీరో', 'நாயகன்', 'ನಾಯಕ'],
  music: ['Music', 'संगीत', 'సంగీతం', 'இசை', 'ಸಂಗೀತ'],
  effects: ['Sound effects', 'आवाज़ें', 'శబ్దాలు', 'ஒலிகள்', 'ಶಬ್ದಗಳು'],
  musicVoice: ['Music in voice mode (use earphones)', 'आवाज़ मोड में संगीत (ईयरफ़ोन लगाएँ)', 'గొంతు మోడ్‌లో సంగీతం (ఇయర్‌ఫోన్లు వాడండి)', 'குரல் முறையில் இசை (இயர்போன் பயன்படுத்துங்கள்)', 'ಧ್ವನಿ ಮೋಡ್‌ನಲ್ಲಿ ಸಂಗೀತ (ಇಯರ್‌ಫೋನ್ ಬಳಸಿ)'],
  language: ['Language', 'भाषा', 'భాష', 'மொழி', 'ಭಾಷೆ'],
  picture: ['Picture', 'तस्वीर', 'చిత్రం', 'படம்', 'ಚಿತ್ರ'],
  qAuto: ['Automatic', 'अपने आप', 'ఆటోమేటిక్', 'தானியங்கி', 'ಸ್ವಯಂಚಾಲಿತ'],
  qLow: ['Performance', 'तेज़', 'వేగం', 'வேகம்', 'ವೇಗ'],
  qMed: ['Balanced', 'संतुलित', 'సమతుల్యం', 'சமநிலை', 'ಸಮತೋಲನ'],
  qHigh: ['Cinematic', 'सिनेमाई', 'సినిమాటిక్', 'சினிமா', 'ಸಿನಿಮೀಯ'],
  duck: ['Duck', 'झुको', 'వంగు', 'குனி', 'ಬಗ್ಗು'],
  jump: ['Jump', 'कूदो', 'దూకు', 'குதி', 'ಜಿಗಿ'],
  hintTouch: ['Tap the picture to jump · hold to go higher', 'कूदने के लिए तस्वीर पर टैप करें · ऊँचा जाने के लिए दबाए रखें', 'దూకడానికి చిత్రంపై నొక్కండి · ఎత్తుకు పట్టుకోండి', 'குதிக்க படத்தைத் தட்டவும் · உயர பிடிக்கவும்', 'ಜಿಗಿಯಲು ಚಿತ್ರವನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ · ಎತ್ತರಕ್ಕೆ ಹಿಡಿಯಿರಿ'],
  hintVoice: ['Shout to jump · touch works too', 'कूदने के लिए चिल्लाएँ · टच भी चलता है', 'దూకడానికి అరవండి · టచ్ కూడా పనిచేస్తుంది', 'குதிக்க கத்துங்கள் · தொடுதலும் வேலை செய்யும்', 'ಜಿಗಿಯಲು ಕೂಗಿ · ಸ್ಪರ್ಶವೂ ಕೆಲಸ ಮಾಡುತ್ತದೆ'],
  moreSoon: ['More levels coming soon', 'और लेवल जल्द आ रहे हैं', 'మరిన్ని లెవెల్స్ త్వరలో', 'மேலும் நிலைகள் விரைவில்', 'ಇನ್ನಷ್ಟು ಹಂತಗಳು ಶೀಘ್ರದಲ್ಲಿ'],
  mapNote: ['Every 100th level is a big chase · every 10th is an easy one', 'हर 100वाँ लेवल बड़ी दौड़ है · हर 10वाँ आसान है', 'ప్రతి 100వ లెవెల్ పెద్ద వేట · ప్రతి 10వది సులభం', 'ஒவ்வொரு 100வது நிலையும் பெரிய துரத்தல் · ஒவ்வொரு 10வதும் எளிது', 'ಪ್ರತಿ 100ನೇ ಹಂತ ದೊಡ್ಡ ಬೆನ್ನಟ್ಟುವಿಕೆ · ಪ್ರತಿ 10ನೇದು ಸುಲಭ'],
  openAfter: ['Clear level {n} to open', 'खोलने के लिए लेवल {n} पूरा करें', 'తెరవడానికి లెవెల్ {n} పూర్తి చేయండి', 'திறக்க நிலை {n} முடிக்கவும்', 'ತೆರೆಯಲು ಹಂತ {n} ಮುಗಿಸಿ'],
  kaudi: ['kaudi', 'कौड़ी', 'గవ్వలు', 'சோழிகள்', 'ಕವಡೆ'],
  points: ['points', 'अंक', 'పాయింట్లు', 'புள்ளிகள்', 'ಅಂಕಗಳು'],
  coins: ['coins', 'सिक्के', 'నాణేలు', 'நாணயங்கள்', 'ನಾಣ್ಯಗಳು'],
  saving: ['Saving…', 'सेव हो रहा है…', 'సేవ్ అవుతోంది…', 'சேமிக்கிறது…', 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…'],
  needStars: ['{n} stars to open', 'खोलने के लिए {n} सितारे', 'తెరవడానికి {n} నక్షత్రాలు', 'திறக்க {n} நட்சத்திரங்கள்', 'ತೆರೆಯಲು {n} ನಕ್ಷತ್ರಗಳು'],
  close: ['Close', 'बंद करें', 'మూసివేయి', 'மூடு', 'ಮುಚ್ಚಿ'],
  done: ['Done', 'हो गया', 'పూర్తి', 'முடிந்தது', 'ಮುಗಿಯಿತು'],
  lockedLevel: ['Level {n} is locked', 'लेवल {n} बंद है', 'లెవెల్ {n} లాక్ అయింది', 'நிலை {n} பூட்டப்பட்டுள்ளது', 'ಹಂತ {n} ಲಾಕ್ ಆಗಿದೆ'],
  playBefore: ['Play the levels before it first.', 'पहले इससे पहले के लेवल खेलें।', 'ముందుగా దానికి ముందున్న లెవెల్స్ ఆడండి.', 'முதலில் அதற்கு முந்தைய நிலைகளை விளையாடுங்கள்.', 'ಮೊದಲು ಅದರ ಹಿಂದಿನ ಹಂತಗಳನ್ನು ಆಡಿ.'],
  noScores: ['No scores yet today. Be the first!', 'आज अभी कोई स्कोर नहीं। पहले बनें!', 'ఈరోజు ఇంకా స్కోర్లు లేవు. మొదటివారు అవ్వండి!', 'இன்று இன்னும் மதிப்பெண்கள் இல்லை. முதலில் நீங்கள் வாருங்கள்!', 'ಇಂದು ಇನ್ನೂ ಸ್ಕೋರ್‌ಗಳಿಲ್ಲ. ಮೊದಲಿಗರಾಗಿ!'],
  you: ['You', 'आप', 'మీరు', 'நீங்கள்', 'ನೀವು'],
  playWithVoice: ['Play with your voice', 'अपनी आवाज़ से खेलें', 'మీ గొంతుతో ఆడండి', 'உங்கள் குரலால் விளையாடுங்கள்', 'ನಿಮ್ಮ ಧ್ವನಿಯಿಂದ ಆಡಿ'],
  privacyLine: ['Your voice controls the game. It stays on your phone and is never recorded or sent.', 'आपकी आवाज़ गेम चलाती है। यह आपके फ़ोन पर ही रहती है और कभी रिकॉर्ड या भेजी नहीं जाती।', 'మీ గొంతు ఆటను నడిపిస్తుంది. అది మీ ఫోన్‌లోనే ఉంటుంది, ఎప్పుడూ రికార్డ్ చేయబడదు లేదా పంపబడదు.', 'உங்கள் குரல் விளையாட்டை இயக்குகிறது. அது உங்கள் போனிலேயே இருக்கும், ஒருபோதும் பதிவு செய்யப்படவோ அனுப்பப்படவோ மாட்டாது.', 'ನಿಮ್ಮ ಧ್ವನಿ ಆಟವನ್ನು ನಡೆಸುತ್ತದೆ. ಅದು ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲೇ ಉಳಿಯುತ್ತದೆ, ಎಂದಿಗೂ ರೆಕಾರ್ಡ್ ಮಾಡಲಾಗುವುದಿಲ್ಲ ಅಥವಾ ಕಳುಹಿಸಲಾಗುವುದಿಲ್ಲ.'],
  turnOnMic: ['Turn on the mic', 'माइक चालू करें', 'మైక్ ఆన్ చేయండి', 'மைக்கை இயக்குங்கள்', 'ಮೈಕ್ ಆನ್ ಮಾಡಿ'],
  useTouch: ['Use touch instead', 'टच से खेलें', 'టచ్‌తో ఆడండి', 'தொடுதலைப் பயன்படுத்துங்கள்', 'ಸ್ಪರ್ಶ ಬಳಸಿ'],
  stepSilence: ['Stay quiet for a second', 'एक पल चुप रहें', 'ఒక్క క్షణం నిశ్శబ్దంగా ఉండండి', 'ஒரு நொடி அமைதியாக இருங்கள்', 'ಒಂದು ಕ್ಷಣ ಸುಮ್ಮನಿರಿ'],
  stepNormal: ['Say "Hey!" in your normal voice', 'अपनी सामान्य आवाज़ में "हे!" कहें', 'మామూలు గొంతుతో "హే!" అనండి', 'சாதாரண குரலில் "ஹே!" என்று சொல்லுங்கள்', 'ಸಾಮಾನ್ಯ ಧ್ವನಿಯಲ್ಲಿ "ಹೇ!" ಎನ್ನಿ'],
  stepShout: ['Now one big shout!', 'अब एक ज़ोरदार आवाज़!', 'ఇప్పుడు ఒక్కసారి గట్టిగా అరవండి!', 'இப்போது ஒரு பெரிய கத்தல்!', 'ಈಗ ಒಮ್ಮೆ ಜೋರಾಗಿ ಕೂಗಿ!'],
  share: ['Share', 'शेयर करें', 'షేర్ చేయండి', 'பகிரவும்', 'ಹಂಚಿಕೊಳ್ಳಿ'],
  addVoice: ['Add my voice to the replay clip (this level only; kept on this phone unless you share the clip)', 'रीप्ले क्लिप में मेरी आवाज़ जोड़ें (सिर्फ़ इस लेवल के लिए; क्लिप शेयर न करें तो फ़ोन पर ही रहेगी)', 'రీప్లే క్లిప్‌లో నా గొంతు జోడించండి (ఈ లెవెల్‌కు మాత్రమే; క్లిప్ షేర్ చేయకపోతే ఫోన్‌లోనే ఉంటుంది)', 'ரீப்ளே கிளிப்பில் என் குரலைச் சேர் (இந்த நிலைக்கு மட்டும்; பகிராவிட்டால் போனிலேயே இருக்கும்)', 'ರೀಪ್ಲೇ ಕ್ಲಿಪ್‌ಗೆ ನನ್ನ ಧ್ವನಿ ಸೇರಿಸಿ (ಈ ಹಂತಕ್ಕೆ ಮಾತ್ರ; ಹಂಚಿಕೊಳ್ಳದಿದ್ದರೆ ಫೋನ್‌ನಲ್ಲೇ ಉಳಿಯುತ್ತದೆ)'],
  allSet: ['All set! 🐔', 'सब तैयार! 🐔', 'అంతా సిద్ధం! 🐔', 'எல்லாம் தயார்! 🐔', 'ಎಲ್ಲಾ ಸಿದ್ಧ! 🐔'],
};

const KEY = 'awaaz_lang_v1';
const EVENT = 'awaaz-lang';
const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function getLang(): Lang {
  try { const v = localStorage.getItem(KEY) as Lang | null; if (v && v in IDX) return v; } catch { /* ignore */ }
  const nav = typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [];
  for (const tag of nav) { const b = String(tag || '').toLowerCase().split('-')[0] as Lang; if (b in IDX) return b; }
  return 'en';
}
export function setLang(l: Lang) {
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  try { window.dispatchEvent(new CustomEvent(EVENT, { detail: l })); } catch { /* not in a browser */ }
}
/** The text for `key` in language `lang`, with {n}-style values filled in. */
export function tr(lang: Lang, key: keyof typeof T | string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang]] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
/** React: t(key) in the chosen language; re-renders when the language changes. */
export function useAwaazT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
export const TEXT_KEYS = Object.keys(T);
export function rowOf(key: string): Row | undefined { return T[key]; }
