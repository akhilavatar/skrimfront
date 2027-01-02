/**
 * Bhagavad Gita, chapter 15. Sanskrit text (public domain) from the gita/gita
 * data set (Unlicense). Meanings written for Skrim in plain English, our own
 * words, verse by verse, to be checked by a Sanskrit scholar. Edit them here.
 */
import type { GitaVerse } from '../types';

const VERSES: GitaVerse[] = [
  {"n": 1, "sp": "K", "h": true, "sa": ["ऊर्ध्वमूलमधःशाखमश्वत्थं प्राहुरव्ययम्", "छन्दांसि यस्य पर्णानि यस्तं वेद स वेदवित्"], "en": "They speak of an eternal ashvattha tree with its roots above and its branches below. Its leaves are the Vedic hymns. One who knows this tree knows the Vedas."},
  {"n": 2, "sp": "K", "h": false, "sa": ["अधश्चोर्ध्वं प्रसृतास्तस्य शाखा गुणप्रवृद्धा विषयप्रवालाः", "अधश्च मूलान्यनुसन्ततानि कर्मानुबन्धीनि मनुष्यलोके"], "en": "Its branches spread below and above, fed by the qualities, with sense objects as its buds. Its roots reach down into the human world, binding through action."},
  {"n": 3, "sp": "K", "h": false, "sa": ["न रूपमस्येह तथोपलभ्यते नान्तो न चादिर्न च संप्रतिष्ठा", "अश्वत्थमेनं सुविरूढमूल मसङ्गशस्त्रेण दृढेन छित्त्वा"], "en": "Its true form is not seen here, nor its end, its beginning or its foundation. Cutting down this firmly rooted tree with the strong axe of non-attachment,"},
  {"n": 4, "sp": "K", "h": false, "sa": ["ततः पदं तत्परिमार्गितव्य यस्मिन्गता न निवर्तन्ति भूयः", "तमेव चाद्यं पुरुषं प्रपद्ये यतः प्रवृत्तिः प्रसृता पुराणी"], "en": "one should seek that place from which, once reached, no one returns, thinking: \"I take refuge in that first person from whom this ancient flow of the world came forth.\""},
  {"n": 5, "sp": "K", "h": false, "sa": ["निर्मानमोहा जितसङ्गदोषा अध्यात्मनित्या विनिवृत्तकामाः", "द्वन्द्वैर्विमुक्ताः सुखदुःखसंज्ञै र्गच्छन्त्यमूढाः पदमव्ययं तत्"], "en": "Free from pride and confusion, with the fault of attachment overcome, always resting in the self, with desires gone, freed from the opposites of pleasure and pain, the undeluded reach that eternal place."},
  {"n": 6, "sp": "K", "h": false, "sa": ["न तद्भासयते सूर्यो न शशाङ्को न पावकः", "यद्गत्वा न निवर्तन्ते तद्धाम परमं मम"], "en": "Neither the sun, nor the moon, nor fire lights it up. Having gone there, no one returns. That is my supreme abode."},
  {"n": 7, "sp": "K", "h": false, "sa": ["ममैवांशो जीवलोके जीवभूतः सनातनः", "मनःषष्ठानीन्द्रियाणि प्रकृतिस्थानि कर्षति"], "en": "An eternal part of me becomes the living soul in the world of the living, and draws to itself the mind and the five senses, which rest in nature."},
  {"n": 8, "sp": "K", "h": false, "sa": ["शरीरं यदवाप्नोति यच्चाप्युत्क्रामतीश्वरः", "गृहीत्वैतानि संयाति वायुर्गन्धानिवाशयात्"], "en": "When the lord takes on a body and when it leaves it, it takes these along, as the wind carries scents from their source."},
  {"n": 9, "sp": "K", "h": false, "sa": ["श्रोत्रं चक्षुः स्पर्शनं च रसनं घ्राणमेव च", "अधिष्ठाय मनश्चायं विषयानुपसेवते"], "en": "Using the ear, the eye, touch, taste and smell, and the mind, it enjoys the objects of the senses."},
  {"n": 10, "sp": "K", "h": false, "sa": ["उत्क्रामन्तं स्थितं वापि भुञ्जानं वा गुणान्वितम्", "विमूढा नानुपश्यन्ति पश्यन्ति ज्ञानचक्षुषः"], "en": "The confused do not see it leaving, staying or enjoying, joined with the qualities. Those with the eye of knowledge see it."},
  {"n": 11, "sp": "K", "h": false, "sa": ["यतन्तो योगिनश्चैनं पश्यन्त्यात्मन्यवस्थितम्", "यतन्तोऽप्यकृतात्मानो नैनं पश्यन्त्यचेतसः"], "en": "Yogis who strive see it resting in themselves. But those who are not pure in heart and lack understanding do not see it, even when they try."},
  {"n": 12, "sp": "K", "h": false, "sa": ["यदादित्यगतं तेजो जगद्भासयतेऽखिलम्", "यच्चन्द्रमसि यच्चाग्नौ तत्तेजो विद्धि मामकम्"], "en": "The light in the sun that lights up the whole world, the light in the moon and in fire, know that light to be mine."},
  {"n": 13, "sp": "K", "h": false, "sa": ["गामाविश्य च भूतानि धारयाम्यहमोजसा", "पुष्णामि चौषधीः सर्वाः सोमो भूत्वा रसात्मकः"], "en": "Entering the earth, I support all beings with my energy. Becoming the juicy soma, I nourish all plants."},
  {"n": 14, "sp": "K", "h": false, "sa": ["अहं वैश्वानरो भूत्वा प्राणिनां देहमाश्रितः", "प्राणापानसमायुक्तः पचाम्यन्नं चतुर्विधम्"], "en": "Becoming the digestive fire in the bodies of living beings, joined with the in-breath and out-breath, I digest the four kinds of food."},
  {"n": 15, "sp": "K", "h": false, "sa": ["सर्वस्य चाहं हृदि सन्निविष्टो मत्तः स्मृतिर्ज्ञानमपोहनं च", "वेदैश्च सर्वैरहमेव वेद्यो वेदान्तकृद्वेदविदेव चाहम्"], "en": "I am seated in the hearts of all. From me come memory, knowledge and their loss. I am what is to be known by all the Vedas, the author of the Vedanta and the knower of the Vedas."},
  {"n": 16, "sp": "K", "h": false, "sa": ["द्वाविमौ पुरुषौ लोके क्षरश्चाक्षर एव च", "क्षरः सर्वाणि भूतानि कूटस्थोऽक्षर उच्यते"], "en": "There are two persons in this world, the perishable and the imperishable. All beings are perishable; the unchanging one is called imperishable."},
  {"n": 17, "sp": "K", "h": false, "sa": ["उत्तमः पुरुषस्त्वन्यः परमात्मेत्युदाहृतः", "यो लोकत्रयमाविश्य बिभर्त्यव्यय ईश्वरः"], "en": "But there is another, the highest person, called the supreme self, the unchanging lord who enters the three worlds and supports them."},
  {"n": 18, "sp": "K", "h": false, "sa": ["यस्मात्क्षरमतीतोऽहमक्षरादपि चोत्तमः", "अतोऽस्मि लोके वेदे च प्रथितः पुरुषोत्तमः"], "en": "Because I am beyond the perishable and higher even than the imperishable, I am celebrated in the world and in the Vedas as the supreme person."},
  {"n": 19, "sp": "K", "h": false, "sa": ["यो मामेवमसम्मूढो जानाति पुरुषोत्तमम्", "स सर्वविद्भजति मां सर्वभावेन भारत"], "en": "One who, free from confusion, knows me as the supreme person knows everything and worships me with all their being, Arjuna."},
  {"n": 20, "sp": "K", "h": false, "sa": ["इति गुह्यतमं शास्त्रमिदमुक्तं मयाऽनघ", "एतद्बुद्ध्वा बुद्धिमान्स्यात्कृतकृत्यश्च भारत"], "en": "So I have told you this most secret teaching, sinless one. Understanding it, a person becomes wise and has done all that must be done, Arjuna."},
];

export default VERSES;
