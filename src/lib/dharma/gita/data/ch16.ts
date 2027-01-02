/**
 * Bhagavad Gita, chapter 16. Sanskrit text (public domain) from the gita/gita
 * data set (Unlicense). Meanings written for Skrim in plain English, our own
 * words, verse by verse, to be checked by a Sanskrit scholar. Edit them here.
 */
import type { GitaVerse } from '../types';

const VERSES: GitaVerse[] = [
  {"n": 1, "sp": "K", "h": true, "sa": ["अभयं सत्त्वसंशुद्धिः ज्ञानयोगव्यवस्थितिः", "दानं दमश्च यज्ञश्च स्वाध्यायस्तप आर्जवम्"], "en": "Fearlessness, purity of heart, steadiness in the yoga of knowledge, generosity, self-control, sacrifice, study of scripture, discipline and sincerity,"},
  {"n": 2, "sp": "K", "h": false, "sa": ["अहिंसा सत्यमक्रोधस्त्यागः शान्तिरपैशुनम्", "दया भूतेष्वलोलुप्त्वं मार्दवं ह्रीरचापलम्"], "en": "non-violence, truth, freedom from anger, renunciation, peace, not speaking ill of others, compassion for beings, freedom from greed, gentleness, modesty and steadiness,"},
  {"n": 3, "sp": "K", "h": false, "sa": ["तेजः क्षमा धृतिः शौचमद्रोहो नातिमानिता", "भवन्ति सम्पदं दैवीमभिजातस्य भारत"], "en": "vigour, forgiveness, fortitude, purity, freedom from malice and from excessive pride: these belong to one born with the divine nature, Arjuna."},
  {"n": 4, "sp": "K", "h": false, "sa": ["दम्भो दर्पोऽभिमानश्च क्रोधः पारुष्यमेव च", "अज्ञानं चाभिजातस्य पार्थ सम्पदमासुरीम्"], "en": "Hypocrisy, arrogance, excessive pride, anger, harshness and ignorance belong to one born with the demonic nature, son of Pritha."},
  {"n": 5, "sp": "K", "h": false, "sa": ["दैवी सम्पद्विमोक्षाय निबन्धायासुरी मता", "मा शुचः सम्पदं दैवीमभिजातोऽसि पाण्डव"], "en": "The divine nature leads to freedom and the demonic to bondage. Do not grieve, Arjuna; you are born with the divine nature."},
  {"n": 6, "sp": "K", "h": false, "sa": ["द्वौ भूतसर्गौ लोकेऽस्मिन् दैव आसुर एव च", "दैवो विस्तरशः प्रोक्त आसुरं पार्थ मे श्रृणु"], "en": "There are two kinds of beings in this world, the divine and the demonic. I have spoken at length of the divine; now hear from me of the demonic, son of Pritha."},
  {"n": 7, "sp": "K", "h": false, "sa": ["प्रवृत्तिं च निवृत्तिं च जना न विदुरासुराः", "न शौचं नापि चाचारो न सत्यं तेषु विद्यते"], "en": "Those of demonic nature do not know what to do and what to avoid. There is no purity in them, no good conduct and no truth."},
  {"n": 8, "sp": "K", "h": false, "sa": ["असत्यमप्रतिष्ठं ते जगदाहुरनीश्वरम्", "अपरस्परसम्भूतं किमन्यत्कामहैतुकम्"], "en": "They say the world is without truth, without foundation and without a God, born of mutual union and driven only by desire."},
  {"n": 9, "sp": "K", "h": false, "sa": ["एतां दृष्टिमवष्टभ्य नष्टात्मानोऽल्पबुद्धयः", "प्रभवन्त्युग्रकर्माणः क्षयाय जगतोऽहिताः"], "en": "Holding this view, these lost souls of small understanding and cruel deeds rise up as enemies of the world, for its destruction."},
  {"n": 10, "sp": "K", "h": false, "sa": ["काममाश्रित्य दुष्पूरं दम्भमानमदान्विताः", "मोहाद्गृहीत्वासद्ग्राहान्प्रवर्तन्तेऽशुचिव्रताः"], "en": "Clinging to desires that can never be satisfied, full of hypocrisy, pride and arrogance, holding wrong ideas through confusion, they act with impure resolve."},
  {"n": 11, "sp": "K", "h": false, "sa": ["चिन्तामपरिमेयां च प्रलयान्तामुपाश्रिताः", "कामोपभोगपरमा एतावदिति निश्िचताः"], "en": "Bound by endless anxieties that last until death, taking the enjoyment of desires as the highest goal, convinced that this is all,"},
  {"n": 12, "sp": "K", "h": false, "sa": ["आशापाशशतैर्बद्धाः कामक्रोधपरायणाः", "ईहन्ते कामभोगार्थमन्यायेनार्थसञ्चयान्"], "en": "bound by hundreds of hopes, given over to desire and anger, they strive to pile up wealth by unfair means to satisfy their desires."},
  {"n": 13, "sp": "K", "h": false, "sa": ["इदमद्य मया लब्धमिमं प्राप्स्ये मनोरथम्", "इदमस्तीदमपि मे भविष्यति पुनर्धनम्"], "en": "\"This I have gained today, this wish I will fulfil; this wealth is mine, and this too will be mine."},
  {"n": 14, "sp": "K", "h": false, "sa": ["असौ मया हतः शत्रुर्हनिष्ये चापरानपि", "ईश्वरोऽहमहं भोगी सिद्धोऽहं बलवान्सुखी"], "en": "That enemy has been slain by me, and I will slay others too. I am the lord, I enjoy, I am successful, strong and happy."},
  {"n": 15, "sp": "K", "h": false, "sa": ["आढ्योऽभिजनवानस्मि कोऽन्योऽस्ति सदृशो मया", "यक्ष्ये दास्यामि मोदिष्य इत्यज्ञानविमोहिताः"], "en": "I am rich and well-born. Who else is like me? I will sacrifice, I will give, I will rejoice.\" So they think, confused by ignorance."},
  {"n": 16, "sp": "K", "h": false, "sa": ["अनेकचित्तविभ्रान्ता मोहजालसमावृताः", "प्रसक्ताः कामभोगेषु पतन्ति नरकेऽशुचौ"], "en": "Led astray by many thoughts, caught in the net of confusion, addicted to the enjoyment of desires, they fall into a foul hell."},
  {"n": 17, "sp": "K", "h": false, "sa": ["आत्मसम्भाविताः स्तब्धा धनमानमदान्विताः", "यजन्ते नामयज्ञैस्ते दम्भेनाविधिपूर्वकम्"], "en": "Self-important, stubborn, full of the pride and intoxication of wealth, they perform sacrifices in name only, for show, without following the right way."},
  {"n": 18, "sp": "K", "h": false, "sa": ["अहङ्कारं बलं दर्पं कामं क्रोधं च संश्रिताः", "मामात्मपरदेहेषु प्रद्विषन्तोऽभ्यसूयकाः"], "en": "Given to ego, force, pride, desire and anger, these spiteful people hate me, who lives in their own bodies and in the bodies of others."},
  {"n": 19, "sp": "K", "h": false, "sa": ["तानहं द्विषतः क्रूरान्संसारेषु नराधमान्", "क्षिपाम्यजस्रमशुभानासुरीष्वेव योनिषु"], "en": "These cruel haters, the lowest of people, I cast again and again into demonic wombs in the cycles of the world."},
  {"n": 20, "sp": "K", "h": false, "sa": ["असुरीं योनिमापन्ना मूढा जन्मनि जन्मनि", "मामप्राप्यैव कौन्तेय ततो यान्त्यधमां गतिम्"], "en": "Falling into demonic wombs birth after birth, the confused, not reaching me, son of Kunti, go down to the lowest state."},
  {"n": 21, "sp": "K", "h": false, "sa": ["त्रिविधं नरकस्येदं द्वारं नाशनमात्मनः", "कामः क्रोधस्तथा लोभस्तस्मादेतत्त्रयं त्यजेत्"], "en": "Desire, anger and greed are the three gates of hell that destroy the self. So one should give up these three."},
  {"n": 22, "sp": "K", "h": false, "sa": ["एतैर्विमुक्तः कौन्तेय तमोद्वारैस्त्रिभिर्नरः", "आचरत्यात्मनः श्रेयस्ततो याति परां गतिम्"], "en": "A person freed from these three gates of darkness, son of Kunti, does what is good for the self and then reaches the highest goal."},
  {"n": 23, "sp": "K", "h": false, "sa": ["यः शास्त्रविधिमुत्सृज्य वर्तते कामकारतः", "न स सिद्धिमवाप्नोति न सुखं न परां गतिम्"], "en": "One who sets aside the guidance of scripture and acts on the impulse of desire reaches neither perfection, nor happiness, nor the highest goal."},
  {"n": 24, "sp": "K", "h": false, "sa": ["तस्माच्छास्त्रं प्रमाणं ते कार्याकार्यव्यवस्थितौ", "ज्ञात्वा शास्त्रविधानोक्तं कर्म कर्तुमिहार्हसि"], "en": "So let scripture be your guide in deciding what should and should not be done. Knowing what scripture teaches, you should do your work here."},
];

export default VERSES;
