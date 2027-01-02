/**
 * Bhagavad Gita, chapter 14. Sanskrit text (public domain) from the gita/gita
 * data set (Unlicense). Meanings written for Skrim in plain English, our own
 * words, verse by verse, to be checked by a Sanskrit scholar. Edit them here.
 */
import type { GitaVerse } from '../types';

const VERSES: GitaVerse[] = [
  {"n": 1, "sp": "K", "h": true, "sa": ["परं भूयः प्रवक्ष्यामि ज्ञानानां ज्ञानमुत्तमम्", "यज्ज्ञात्वा मुनयः सर्वे परां सिद्धिमितो गताः"], "en": "I will tell you again the highest knowledge, the best of all knowledge, knowing which all the sages passed from here to supreme perfection."},
  {"n": 2, "sp": "K", "h": false, "sa": ["इदं ज्ञानमुपाश्रित्य मम साधर्म्यमागताः", "सर्गेऽपि नोपजायन्ते प्रलये न व्यथन्ति च"], "en": "Taking refuge in this knowledge and sharing my nature, they are not born at the time of creation and are not troubled at the time of dissolution."},
  {"n": 3, "sp": "K", "h": false, "sa": ["मम योनिर्महद्ब्रह्म तस्मिन् गर्भं दधाम्यहम्", "संभवः सर्वभूतानां ततो भवति भारत"], "en": "My womb is the great Brahman, and in it I place the seed. From this, Arjuna, all beings are born."},
  {"n": 4, "sp": "K", "h": false, "sa": ["सर्वयोनिषु कौन्तेय मूर्तयः सम्भवन्ति याः", "तासां ब्रह्म महद्योनिरहं बीजप्रदः पिता"], "en": "Whatever forms are born in any womb, son of Kunti, the great Brahman is their womb and I am the father who gives the seed."},
  {"n": 5, "sp": "K", "h": false, "sa": ["सत्त्वं रजस्तम इति गुणाः प्रकृतिसंभवाः", "निबध्नन्ति महाबाहो देहे देहिनमव्ययम्"], "en": "Goodness, passion and darkness, the qualities born of nature, bind the imperishable embodied one to the body, strong-armed one."},
  {"n": 6, "sp": "K", "h": false, "sa": ["तत्र सत्त्वं निर्मलत्वात्प्रकाशकमनामयम्", "सुखसङ्गेन बध्नाति ज्ञानसङ्गेन चानघ"], "en": "Of these, goodness, being pure, gives light and health. It binds by attachment to happiness and attachment to knowledge, sinless one."},
  {"n": 7, "sp": "K", "h": false, "sa": ["रजो रागात्मकं विद्धि तृष्णासङ्गसमुद्भवम्", "तन्निबध्नाति कौन्तेय कर्मसङ्गेन देहिनम्"], "en": "Know passion to be full of desire, born of craving and attachment. It binds the embodied one by attachment to action, son of Kunti."},
  {"n": 8, "sp": "K", "h": false, "sa": ["तमस्त्वज्ञानजं विद्धि मोहनं सर्वदेहिनाम्", "प्रमादालस्यनिद्राभिस्तन्निबध्नाति भारत"], "en": "Know darkness to be born of ignorance, confusing all embodied beings. It binds by carelessness, laziness and sleep, Arjuna."},
  {"n": 9, "sp": "K", "h": false, "sa": ["सत्त्वं सुखे सञ्जयति रजः कर्मणि भारत", "ज्ञानमावृत्य तु तमः प्रमादे सञ्जयत्युत"], "en": "Goodness attaches to happiness and passion to action, Arjuna, while darkness, covering knowledge, attaches to carelessness."},
  {"n": 10, "sp": "K", "h": false, "sa": ["रजस्तमश्चाभिभूय सत्त्वं भवति भारत", "रजः सत्त्वं तमश्चैव तमः सत्त्वं रजस्तथा"], "en": "Goodness grows by overcoming passion and darkness, passion by overcoming goodness and darkness, and darkness by overcoming goodness and passion."},
  {"n": 11, "sp": "K", "h": false, "sa": ["सर्वद्वारेषु देहेऽस्मिन्प्रकाश उपजायते", "ज्ञानं यदा तदा विद्याद्विवृद्धं सत्त्वमित्युत"], "en": "When the light of knowledge shines through all the gates of the body, then know that goodness has grown."},
  {"n": 12, "sp": "K", "h": false, "sa": ["लोभः प्रवृत्तिरारम्भः कर्मणामशमः स्पृहा", "रजस्येतानि जायन्ते विवृद्धे भरतर्षभ"], "en": "Greed, activity, restless undertakings, unrest and craving arise when passion grows, best of the Bharatas."},
  {"n": 13, "sp": "K", "h": false, "sa": ["अप्रकाशोऽप्रवृत्तिश्च प्रमादो मोह एव च", "तमस्येतानि जायन्ते विवृद्धे कुरुनन्दन"], "en": "Darkness, inactivity, carelessness and confusion arise when darkness grows, joy of the Kurus."},
  {"n": 14, "sp": "K", "h": false, "sa": ["यदा सत्त्वे प्रवृद्धे तु प्रलयं याति देहभृत्", "तदोत्तमविदां लोकानमलान्प्रतिपद्यते"], "en": "When the embodied one dies while goodness is strong, they reach the pure worlds of those who know the highest."},
  {"n": 15, "sp": "K", "h": false, "sa": ["रजसि प्रलयं गत्वा कर्मसङ्गिषु जायते", "तथा प्रलीनस्तमसि मूढयोनिषु जायते"], "en": "Dying in passion, one is born among those attached to action. Dying in darkness, one is born in the wombs of the unknowing."},
  {"n": 16, "sp": "K", "h": false, "sa": ["कर्मणः सुकृतस्याहुः सात्त्विकं निर्मलं फलम्", "रजसस्तु फलं दुःखमज्ञानं तमसः फलम्"], "en": "The result of good action is said to be pure and full of goodness, the result of passion is pain, and the result of darkness is ignorance."},
  {"n": 17, "sp": "K", "h": false, "sa": ["सत्त्वात्सञ्जायते ज्ञानं रजसो लोभ एव च", "प्रमादमोहौ तमसो भवतोऽज्ञानमेव च"], "en": "From goodness comes knowledge, from passion greed, and from darkness come carelessness, confusion and ignorance."},
  {"n": 18, "sp": "K", "h": false, "sa": ["ऊर्ध्वं गच्छन्ति सत्त्वस्था मध्ये तिष्ठन्ति राजसाः", "जघन्यगुणवृत्तिस्था अधो गच्छन्ति तामसाः"], "en": "Those in goodness rise upward, those in passion stay in the middle, and those in darkness, held in the lowest quality, go down."},
  {"n": 19, "sp": "K", "h": false, "sa": ["नान्यं गुणेभ्यः कर्तारं यदा द्रष्टानुपश्यति", "गुणेभ्यश्च परं वेत्ति मद्भावं सोऽधिगच्छति"], "en": "When the seer sees no doer other than the qualities and knows what is beyond the qualities, they come to my being."},
  {"n": 20, "sp": "K", "h": false, "sa": ["गुणानेतानतीत्य त्रीन्देही देहसमुद्भवान्", "जन्ममृत्युजरादुःखैर्विमुक्तोऽमृतमश्नुते"], "en": "Going beyond these three qualities, which arise from the body, the embodied one is freed from birth, death, old age and sorrow, and tastes immortality."},
  {"n": 21, "sp": "A", "h": true, "sa": ["कैर्लिंगैस्त्रीन्गुणानेतानतीतो भवति प्रभो", "किमाचारः कथं चैतांस्त्रीन्गुणानतिवर्तते"], "en": "Lord, what are the signs of one who has gone beyond the three qualities? How do they live, and how do they go beyond them?"},
  {"n": 22, "sp": "K", "h": true, "sa": ["प्रकाशं च प्रवृत्तिं च मोहमेव च पाण्डव", "न द्वेष्टि सम्प्रवृत्तानि न निवृत्तानि काङ्क्षति"], "en": "One who does not hate light, activity or confusion when they are present, nor long for them when they are absent,"},
  {"n": 23, "sp": "K", "h": false, "sa": ["उदासीनवदासीनो गुणैर्यो न विचाल्यते", "गुणा वर्तन्त इत्येव योऽवतिष्ठति नेङ्गते"], "en": "who sits as one unconcerned, undisturbed by the qualities, who knows \"only the qualities are at work\" and stays steady without wavering,"},
  {"n": 24, "sp": "K", "h": false, "sa": ["समदुःखसुखः स्वस्थः समलोष्टाश्मकाञ्चनः", "तुल्यप्रियाप्रियो धीरस्तुल्यनिन्दात्मसंस्तुतिः"], "en": "the same in pain and pleasure, resting in the self, seeing a lump of earth, a stone and gold as the same, steady, the same toward the dear and the unpleasant, in blame and in praise,"},
  {"n": 25, "sp": "K", "h": false, "sa": ["मानापमानयोस्तुल्यस्तुल्यो मित्रारिपक्षयोः", "सर्वारम्भपरित्यागी गुणातीतः स उच्यते"], "en": "the same in honour and dishonour, the same toward friend and foe, giving up all selfish undertakings: such a person is said to have gone beyond the qualities."},
  {"n": 26, "sp": "K", "h": false, "sa": ["मां च योऽव्यभिचारेण भक्ितयोगेन सेवते", "स गुणान्समतीत्यैतान् ब्रह्मभूयाय कल्पते"], "en": "One who serves me with the yoga of unwavering devotion goes beyond these qualities and is fit to become one with Brahman."},
  {"n": 27, "sp": "K", "h": false, "sa": ["ब्रह्मणो हि प्रतिष्ठाऽहममृतस्याव्ययस्य च", "शाश्वतस्य च धर्मस्य सुखस्यैकान्तिकस्य च"], "en": "For I am the foundation of Brahman, the immortal and imperishable, of eternal dharma and of perfect happiness."},
];

export default VERSES;
