/**
 * Bhagavad Gita, chapter 7. Sanskrit text (public domain) from the gita/gita
 * data set (Unlicense). Meanings written for Skrim in plain English, our own
 * words, verse by verse, to be checked by a Sanskrit scholar. Edit them here.
 */
import type { GitaVerse } from '../types';

const VERSES: GitaVerse[] = [
  {"n": 1, "sp": "K", "h": true, "sa": ["मय्यासक्तमनाः पार्थ योगं युञ्जन्मदाश्रयः", "असंशयं समग्रं मां यथा ज्ञास्यसि तच्छृणु"], "en": "Hear, son of Pritha, how with your mind fixed on me, practising yoga and taking shelter in me, you will know me fully and without doubt."},
  {"n": 2, "sp": "K", "h": false, "sa": ["ज्ञानं तेऽहं सविज्ञानमिदं वक्ष्याम्यशेषतः", "यज्ज्ञात्वा नेह भूयोऽन्यज्ज्ञातव्यमवशिष्यते"], "en": "I will tell you this knowledge along with wisdom, completely. Knowing it, nothing more remains to be known here."},
  {"n": 3, "sp": "K", "h": false, "sa": ["मनुष्याणां सहस्रेषु कश्िचद्यतति सिद्धये", "यततामपि सिद्धानां कश्िचन्मां वेत्ति तत्त्वतः"], "en": "Among thousands of people, hardly one strives for perfection, and among those who strive and succeed, hardly one knows me as I truly am."},
  {"n": 4, "sp": "K", "h": false, "sa": ["भूमिरापोऽनलो वायुः खं मनो बुद्धिरेव च", "अहङ्कार इतीयं मे भिन्ना प्रकृतिरष्टधा"], "en": "Earth, water, fire, air, space, mind, understanding and ego: these are the eight parts of my nature."},
  {"n": 5, "sp": "K", "h": false, "sa": ["अपरेयमितस्त्वन्यां प्रकृतिं विद्धि मे पराम्", "जीवभूतां महाबाहो ययेदं धार्यते जगत्"], "en": "This is my lower nature. But know my other, higher nature, strong-armed one: the life that holds up this world."},
  {"n": 6, "sp": "K", "h": false, "sa": ["एतद्योनीनि भूतानि सर्वाणीत्युपधारय", "अहं कृत्स्नस्य जगतः प्रभवः प्रलयस्तथा"], "en": "Know that all beings come from these two. I am the origin of the whole world and also its dissolution."},
  {"n": 7, "sp": "K", "h": false, "sa": ["मत्तः परतरं नान्यत्किञ्चिदस्ति धनञ्जय", "मयि सर्वमिदं प्रोतं सूत्रे मणिगणा इव"], "en": "There is nothing higher than me, Arjuna. All this is strung on me like pearls on a thread."},
  {"n": 8, "sp": "K", "h": false, "sa": ["रसोऽहमप्सु कौन्तेय प्रभास्मि शशिसूर्ययोः", "प्रणवः सर्ववेदेषु शब्दः खे पौरुषं नृषु"], "en": "I am the taste in water, son of Kunti, the light of the moon and the sun, Om in all the Vedas, the sound in space and the strength in people."},
  {"n": 9, "sp": "K", "h": false, "sa": ["पुण्यो गन्धः पृथिव्यां च तेजश्चास्मि विभावसौ", "जीवनं सर्वभूतेषु तपश्चास्मि तपस्विषु"], "en": "I am the pure fragrance of the earth and the brightness in fire. I am the life in all beings and the self-discipline of ascetics."},
  {"n": 10, "sp": "K", "h": false, "sa": ["बीजं मां सर्वभूतानां विद्धि पार्थ सनातनम्", "बुद्धिर्बुद्धिमतामस्मि तेजस्तेजस्विनामहम्"], "en": "Know me, Arjuna, as the eternal seed of all beings. I am the understanding of the wise and the brilliance of the brilliant."},
  {"n": 11, "sp": "K", "h": false, "sa": ["बलं बलवतां चाहं कामरागविवर्जितम्", "धर्माविरुद्धो भूतेषु कामोऽस्मि भरतर्षभ"], "en": "I am the strength of the strong, free from desire and attachment. In beings I am desire that does not go against dharma, best of the Bharatas."},
  {"n": 12, "sp": "K", "h": false, "sa": ["ये चैव सात्त्विका भावा राजसास्तामसाश्च ये", "मत्त एवेति तान्विद्धि नत्वहं तेषु ते मयि"], "en": "Whatever states of goodness, passion and darkness exist, know that they come from me alone. But I am not in them; they are in me."},
  {"n": 13, "sp": "K", "h": false, "sa": ["त्रिभिर्गुणमयैर्भावैरेभिः सर्वमिदं जगत्", "मोहितं नाभिजानाति मामेभ्यः परमव्ययम्"], "en": "Confused by these three qualities, the whole world does not know me, who am beyond them and unchanging."},
  {"n": 14, "sp": "K", "h": false, "sa": ["दैवी ह्येषा गुणमयी मम माया दुरत्यया", "मामेव ये प्रपद्यन्ते मायामेतां तरन्ति ते"], "en": "This divine illusion of mine, made of the qualities, is hard to cross. But those who take shelter in me cross beyond it."},
  {"n": 15, "sp": "K", "h": false, "sa": ["न मां दुष्कृतिनो मूढाः प्रपद्यन्ते नराधमाः", "माययापहृतज्ञाना आसुरं भावमाश्रिताः"], "en": "Wrongdoers, the confused and the lowest of people, whose knowledge is taken away by illusion and who follow the nature of the demonic, do not take shelter in me."},
  {"n": 16, "sp": "K", "h": false, "sa": ["चतुर्विधा भजन्ते मां जनाः सुकृतिनोऽर्जुन", "आर्तो जिज्ञासुरर्थार्थी ज्ञानी च भरतर्षभ"], "en": "Four kinds of good people worship me, Arjuna: the suffering, the seeker of knowledge, the seeker of wealth, and the wise."},
  {"n": 17, "sp": "K", "h": false, "sa": ["तेषां ज्ञानी नित्ययुक्त एकभक्ितर्विशिष्यते", "प्रियो हि ज्ञानिनोऽत्यर्थमहं स च मम प्रियः"], "en": "Of these the wise one, always joined and devoted to one alone, is the best. I am very dear to the wise, and the wise are dear to me."},
  {"n": 18, "sp": "K", "h": false, "sa": ["उदाराः सर्व एवैते ज्ञानी त्वात्मैव मे मतम्", "आस्थितः स हि युक्तात्मा मामेवानुत्तमां गतिम्"], "en": "All these are noble, but I consider the wise one to be my very self, for, steady in mind, they rest in me as the highest goal."},
  {"n": 19, "sp": "K", "h": false, "sa": ["बहूनां जन्मनामन्ते ज्ञानवान्मां प्रपद्यते", "वासुदेवः सर्वमिति स महात्मा सुदुर्लभः"], "en": "At the end of many births, the wise person takes shelter in me, knowing \"Vasudeva is everything.\" Such a great soul is very rare."},
  {"n": 20, "sp": "K", "h": false, "sa": ["कामैस्तैस्तैर्हृतज्ञानाः प्रपद्यन्तेऽन्यदेवताः", "तं तं नियममास्थाय प्रकृत्या नियताः स्वया"], "en": "Those whose knowledge is carried away by desires take shelter in other gods, following various practices, led by their own nature."},
  {"n": 21, "sp": "K", "h": false, "sa": ["यो यो यां यां तनुं भक्तः श्रद्धयार्चितुमिच्छति", "तस्य तस्याचलां श्रद्धां तामेव विदधाम्यहम्"], "en": "Whatever form any devotee wishes to worship with faith, I make that faith of theirs steady."},
  {"n": 22, "sp": "K", "h": false, "sa": ["स तया श्रद्धया युक्तस्तस्याराधनमीहते", "लभते च ततः कामान्मयैव विहितान् हि तान्"], "en": "Joined with that faith, they worship that form and gain their wishes, which are in truth given by me alone."},
  {"n": 23, "sp": "K", "h": false, "sa": ["अन्तवत्तु फलं तेषां तद्भवत्यल्पमेधसाम्", "देवान्देवयजो यान्ति मद्भक्ता यान्ति मामपि"], "en": "But the results gained by those of small understanding do not last. Those who worship the gods go to the gods; my devotees come to me."},
  {"n": 24, "sp": "K", "h": false, "sa": ["अव्यक्तं व्यक्ितमापन्नं मन्यन्ते मामबुद्धयः", "परं भावमजानन्तो ममाव्ययमनुत्तमम्"], "en": "The unwise think of me, the unseen, as having taken a visible form, not knowing my higher nature, which is unchanging and supreme."},
  {"n": 25, "sp": "K", "h": false, "sa": ["नाहं प्रकाशः सर्वस्य योगमायासमावृतः", "मूढोऽयं नाभिजानाति लोको मामजमव्ययम्"], "en": "Covered by my power of illusion, I am not revealed to everyone. This confused world does not know me, the unborn and unchanging."},
  {"n": 26, "sp": "K", "h": false, "sa": ["वेदाहं समतीतानि वर्तमानानि चार्जुन", "भविष्याणि च भूतानि मां तु वेद न कश्चन"], "en": "I know the beings of the past, the present and the future, Arjuna, but no one knows me."},
  {"n": 27, "sp": "K", "h": false, "sa": ["इच्छाद्वेषसमुत्थेन द्वन्द्वमोहेन भारत", "सर्वभूतानि संमोहं सर्गे यान्ति परन्तप"], "en": "All beings are born into confusion, scorcher of foes, through the opposites of liking and disliking."},
  {"n": 28, "sp": "K", "h": false, "sa": ["येषां त्वन्तगतं पापं जनानां पुण्यकर्मणाम्", "ते द्वन्द्वमोहनिर्मुक्ता भजन्ते मां दृढव्रताः"], "en": "But people of good deeds, whose wrongs have come to an end, are freed from the confusion of opposites and worship me with firm resolve."},
  {"n": 29, "sp": "K", "h": false, "sa": ["जरामरणमोक्षाय मामाश्रित्य यतन्ति ये", "ते ब्रह्म तद्विदुः कृत्स्नमध्यात्मं कर्म चाखिलम्"], "en": "Those who take shelter in me and strive for freedom from old age and death know Brahman, the whole of the self, and all of action."},
  {"n": 30, "sp": "K", "h": false, "sa": ["साधिभूताधिदैवं मां साधियज्ञं च ये विदुः", "प्रयाणकालेऽपि च मां ते विदुर्युक्तचेतसः"], "en": "Those who know me as the basis of beings, of the gods and of sacrifice, with minds joined in yoga, know me even at the time of death."},
];

export default VERSES;
