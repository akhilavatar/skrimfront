/**
 * Bhagavad Gita, chapter 12. Sanskrit text (public domain) from the gita/gita
 * data set (Unlicense). Meanings written for Skrim in plain English, our own
 * words, verse by verse, to be checked by a Sanskrit scholar. Edit them here.
 */
import type { GitaVerse } from '../types';

const VERSES: GitaVerse[] = [
  {"n": 1, "sp": "A", "h": true, "sa": ["एवं सततयुक्ता ये भक्तास्त्वां पर्युपासते", "येचाप्यक्षरमव्यक्तं तेषां के योगवित्तमाः"], "en": "Those devotees who are always joined with you and worship you, and those who worship the imperishable, the unseen: which of them know yoga best?"},
  {"n": 2, "sp": "K", "h": true, "sa": ["मय्यावेश्य मनो ये मां नित्ययुक्ता उपासते", "श्रद्धया परयोपेतास्ते मे युक्ततमा मताः"], "en": "Those who fix their minds on me and worship me, always joined, with supreme faith, I consider the most joined in yoga."},
  {"n": 3, "sp": "K", "h": false, "sa": ["ये त्वक्षरमनिर्देश्यमव्यक्तं पर्युपासते", "सर्वत्रगमचिन्त्यं च कूटस्थमचलं ध्रुवम्"], "en": "But those who worship the imperishable, the undefinable, the unseen, everywhere present, beyond thought, unchanging, unmoving and eternal,"},
  {"n": 4, "sp": "K", "h": false, "sa": ["संनियम्येन्द्रियग्रामं सर्वत्र समबुद्धयः", "ते प्राप्नुवन्ति मामेव सर्वभूतहिते रताः"], "en": "controlling all the senses, even-minded everywhere, delighting in the good of all beings, they also reach me."},
  {"n": 5, "sp": "K", "h": false, "sa": ["क्लेशोऽधिकतरस्तेषामव्यक्तासक्तचेतसाम्", "अव्यक्ता हि गतिर्दुःखं देहवद्भिरवाप्यते"], "en": "The difficulty is greater for those whose minds are set on the unseen, for the unseen goal is hard for embodied beings to reach."},
  {"n": 6, "sp": "K", "h": false, "sa": ["ये तु सर्वाणि कर्माणि मयि संन्यस्य मत्पराः", "अनन्येनैव योगेन मां ध्यायन्त उपासते"], "en": "But those who offer all their actions to me, take me as the highest, and worship me, meditating on me with undivided yoga,"},
  {"n": 7, "sp": "K", "h": false, "sa": ["तेषामहं समुद्धर्ता मृत्युसंसारसागरात्", "भवामि नचिरात्पार्थ मय्यावेशितचेतसाम्"], "en": "for them, whose minds have entered into me, I soon become the one who lifts them out of the ocean of death and rebirth, son of Pritha."},
  {"n": 8, "sp": "K", "h": false, "sa": ["मय्येव मन आधत्स्व मयि बुद्धिं निवेशय", "निवसिष्यसि मय्येव अत ऊर्ध्वं न संशयः"], "en": "Fix your mind on me alone and let your understanding rest in me. Then you will live in me from then on. Of this there is no doubt."},
  {"n": 9, "sp": "K", "h": false, "sa": ["अथ चित्तं समाधातुं न शक्नोषि मयि स्थिरम्", "अभ्यासयोगेन ततो मामिच्छाप्तुं धनञ्जय"], "en": "If you cannot fix your mind steadily on me, then seek to reach me by the yoga of practice, Arjuna."},
  {"n": 10, "sp": "K", "h": false, "sa": ["अभ्यासेऽप्यसमर्थोऽसि मत्कर्मपरमो भव", "मदर्थमपि कर्माणि कुर्वन् सिद्धिमवाप्स्यसि"], "en": "If you are not able to practise either, then make working for me your highest goal. Even by doing work for my sake you will reach perfection."},
  {"n": 11, "sp": "K", "h": false, "sa": ["अथैतदप्यशक्तोऽसि कर्तुं मद्योगमाश्रितः", "सर्वकर्मफलत्यागं ततः कुरु यतात्मवान्"], "en": "If you cannot even do this, then take shelter in my yoga, and with self-control give up the results of all action."},
  {"n": 12, "sp": "K", "h": false, "sa": ["श्रेयो हि ज्ञानमभ्यासाज्ज्ञानाद्ध्यानं विशिष्यते", "ध्यानात्कर्मफलत्यागस्त्यागाच्छान्तिरनन्तरम्"], "en": "Knowledge is better than practice, meditation is better than knowledge, and giving up the results of action is better than meditation. From giving up comes peace at once."},
  {"n": 13, "sp": "K", "h": false, "sa": ["अद्वेष्टा सर्वभूतानां मैत्रः करुण एव च", "निर्ममो निरहङ्कारः समदुःखसुखः क्षमी"], "en": "One who hates no being, who is friendly and compassionate, free from \"mine\" and \"I\", the same in pain and pleasure, and forgiving,"},
  {"n": 14, "sp": "K", "h": false, "sa": ["सन्तुष्टः सततं योगी यतात्मा दृढनिश्चयः", "मय्यर्पितमनोबुद्धिर्यो मद्भक्तः स मे प्रियः"], "en": "always content, a self-controlled yogi of firm resolve, whose mind and understanding are offered to me, that devotee of mine is dear to me."},
  {"n": 15, "sp": "K", "h": false, "sa": ["यस्मान्नोद्विजते लोको लोकान्नोद्विजते च यः", "हर्षामर्षभयोद्वेगैर्मुक्तो यः स च मे प्रियः"], "en": "One by whom the world is not troubled, and who is not troubled by the world, who is free from excitement, envy, fear and anxiety, is dear to me."},
  {"n": 16, "sp": "K", "h": false, "sa": ["अनपेक्षः शुचिर्दक्ष उदासीनो गतव्यथः", "सर्वारम्भपरित्यागी यो मद्भक्तः स मे प्रियः"], "en": "One who wants nothing, is pure, capable, unconcerned, untroubled, and has given up selfish undertakings, that devotee of mine is dear to me."},
  {"n": 17, "sp": "K", "h": false, "sa": ["यो न हृष्यति न द्वेष्टि न शोचति न काङ्क्षति", "शुभाशुभपरित्यागी भक्ितमान्यः स मे प्रियः"], "en": "One who neither rejoices nor hates, neither grieves nor longs, who has given up good and bad, and is full of devotion, is dear to me."},
  {"n": 18, "sp": "K", "h": false, "sa": ["समः शत्रौ च मित्रे च तथा मानापमानयोः", "शीतोष्णसुखदुःखेषु समः सङ्गविवर्जितः"], "en": "The same to enemy and friend, in honour and dishonour, in cold and heat, in pleasure and pain, free from attachment,"},
  {"n": 19, "sp": "K", "h": false, "sa": ["तुल्यनिन्दास्तुतिर्मौनी सन्तुष्टो येनकेनचित्", "अनिकेतः स्थिरमतिर्भक्ितमान्मे प्रियो नरः"], "en": "the same in blame and praise, quiet, content with whatever comes, not attached to a home, steady in mind and full of devotion, that person is dear to me."},
  {"n": 20, "sp": "K", "h": false, "sa": ["ये तु धर्म्यामृतमिदं यथोक्तं पर्युपासते", "श्रद्दधाना मत्परमा भक्तास्तेऽतीव मे प्रियाः"], "en": "Those who follow this immortal dharma as I have described it, with faith, taking me as the highest, those devotees are exceedingly dear to me."},
];

export default VERSES;
