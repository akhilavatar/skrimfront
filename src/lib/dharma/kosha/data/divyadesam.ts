/**
 * Gyana Kosha, volume 12: the 108 Divya Desams, the Vishnu temples sung by
 * the twelve Alvars, grouped by the traditional regions. Six regions are
 * complete; the Chola country lists the temples we are sure of, and the rest
 * are to be added after checking against the Sri Vaishnava lists.
 */
import type { KoshaEntry } from '../types';

type Item = { name: string; note?: string; id?: string };
const DD = { id: 'circuit.divya-desam', how: 'part of' };

function region(slug: string, name: string, count: number, short: string, list: Item[], body?: string): KoshaEntry {
  return {
    id: `circuit.divya-desam-${slug}`, vol: 12, type: 'circuit', name, short, list,
    body: [body ?? `${count} of the 108 Divya Desams are in this region.`],
    sources: ['Nalayira Divya Prabandham; Sri Vaishnava tradition'],
    rel: [DD],
  };
}

const entries: KoshaEntry[] = [
  {
    id: 'circuit.divya-desam', vol: 12, type: 'circuit', name: 'The 108 Divya Desams', alt: ['Divya Desam', 'Divyadesam', 'Vishnu temples of the Alvars'],
    short: 'The 108 homes of Vishnu praised in the Tamil hymns of the twelve Alvars.',
    body: [
      'A temple is a Divya Desam ("divine place") if at least one Alvar sang of it in the Nalayira Divya Prabandham. 105 are in India, one is in Nepal, and the last two are not on earth: the Milky Ocean and Vaikuntha itself, reached only by grace.',
      'Sri Vaishnavas hope to see all of them in one life. Srirangam is the first.',
    ],
    list: [
      { name: 'Chola country (Chola Nadu), 40', id: 'circuit.divya-desam-chola' },
      { name: 'Pandya country (Pandya Nadu), 18', id: 'circuit.divya-desam-pandya' },
      { name: 'Kerala (Malai Nadu), 13', id: 'circuit.divya-desam-malai' },
      { name: 'The middle country (Nadu Nadu), 2', id: 'circuit.divya-desam-nadu' },
      { name: 'Tondai country (Thondai Nadu), 22', id: 'circuit.divya-desam-thondai' },
      { name: 'The north (Vada Nadu), 11', id: 'circuit.divya-desam-vada' },
      { name: 'Beyond the earth (Vinnulaga), 2', id: 'circuit.divya-desam-vinnulaga' },
    ],
    sources: ['Nalayira Divya Prabandham; Sri Vaishnava tradition'],
    rel: [{ id: 'scripture.divya-prabandham', how: 'sung in' }, { id: 'deity.vishnu', how: 'of' }],
  },
  region('chola', 'Divya Desams of the Chola country', 40, 'Forty temples along the Kaveri, starting with Srirangam.', [
    { name: 'Srirangam, Ranganatha', id: 'deity.ranganatha' }, { name: 'Uraiyur, Azhagiya Manavalan', note: 'birthplace of Tiruppan Alvar' },
    { name: 'Thiruvellarai, Pundarikaksha' }, { name: 'Uthamar Kovil (Thirukarambanur)', note: 'Brahma, Vishnu and Shiva together' },
    { name: 'Anbil, Sundararaja' }, { name: 'Koviladi, Appakkudathan' }, { name: 'Thanjai Mamani Koil, Thanjavur' },
    { name: 'Kumbakonam, Sarangapani' }, { name: 'Thiruvinnagar, Oppiliappan' }, { name: 'Nachiyar Koil (Thirunaraiyur)' },
    { name: 'Thirucherai, Saranatha' }, { name: 'Kapisthalam, Gajendra Varada' }, { name: 'Aadanur' },
    { name: 'Therazhundur, Amaruviappan' }, { name: 'Pullabhoothangudi, Valvil Rama' }, { name: 'Thiruvelliyangudi, Kolavilli Rama' },
    { name: 'Thirukannapuram, Sowriraja' }, { name: 'Thirukannamangai, Bhaktavatsala' }, { name: 'Thirukannangudi' },
    { name: 'Nagapattinam, Soundararaja' }, { name: 'Thiruvali and Thirunagari', note: 'home of Thirumangai Alvar' },
    { name: 'Mayiladuthurai (Thiruindalur), Parimala Ranganatha' }, { name: 'Chidambaram (Thiruchitrakoodam), Govindaraja' },
    { name: 'Seventeen more', note: 'to be added after checking' },
  ], 'Forty of the 108 Divya Desams are in the Kaveri delta, around Tiruchirappalli, Kumbakonam, Thanjavur and Mayiladuthurai. This list names the ones we have checked so far.'),
  region('pandya', 'Divya Desams of the Pandya country', 18, 'Eighteen temples in the far south, around Madurai and Tirunelveli.', [
    { name: 'Srivilliputhur', note: 'home of Andal and Periyalvar', id: 'temple.srivilliputhur' },
    { name: 'Thirukoshtiyur, Sowmya Narayana' }, { name: 'Alagar Koil (Thirumaliruncholai)' }, { name: 'Thirumogur, Kalamegha' },
    { name: 'Koodal Azhagar, Madurai' }, { name: 'Thiruppullani, Darbhasayana Rama' }, { name: 'Thirumeyyam, Sathyagirinatha' },
    { name: 'Thirukurungudi, Nambi' }, { name: 'Vanamamalai, Nanguneri' }, { name: 'Thiruthankal, Ninra Narayana' },
    { name: 'Srivaikuntam', note: 'the nine Nava Tirupathi temples near Tirunelveli and Thoothukudi begin here' },
    { name: 'Varagunamangai (Natham)' }, { name: 'Thirupuliangudi' }, { name: 'Perungulam (Thirukkulanthai)' },
    { name: 'Tholaivillimangalam', note: 'twin temples, counted as one' }, { name: 'Thenthiruperai' },
    { name: 'Thirukolur', note: 'birthplace of Madhurakavi Alvar' }, { name: 'Alwarthirunagari, Adinatha', note: 'birthplace of Nammalvar' },
  ]),
  region('malai', 'Divya Desams of Kerala', 13, 'Thirteen temples in the old Malai Nadu, in Kerala and Kanyakumari.', [
    { name: 'Thiruvananthapuram, Padmanabha', id: 'deity.padmanabha' }, { name: 'Thiruvattar, Adikesava' },
    { name: 'Thiruvanparisaram' }, { name: 'Thiruvalla, Sreevallabha' }, { name: 'Thirukadithanam' },
    { name: 'Chengannur (Thiruchengunrur)' }, { name: 'Thirupuliyur' }, { name: 'Aranmula (Thiruvaranvilai), Parthasarathy' },
    { name: 'Thiruvanvandoor' }, { name: 'Thrikkakara, Vamana', note: 'linked with Onam' }, { name: 'Thirumoozhikkulam' },
    { name: 'Thirunavaya' }, { name: 'Thiruvithuvakkodu' },
  ]),
  region('nadu', 'Divya Desams of the middle country', 2, 'Two temples between the Chola and Tondai countries.', [
    { name: 'Thiruvaheendrapuram, Devanatha', note: 'near Cuddalore' }, { name: 'Thirukkovalur, Trivikrama', note: 'Tirukoilur, where the first three Alvars met' },
  ]),
  region('thondai', 'Divya Desams of the Tondai country', 22, 'Twenty-two temples around Kanchipuram and Chennai.', [
    { name: 'Kanchipuram, Varadaraja (Thirukachi)', id: 'temple.kanchi-varadaraja' }, { name: 'Ashtabhujakaram, Kanchipuram' },
    { name: 'Thiruthanka (Vilakkoli Perumal), Kanchipuram' }, { name: 'Thiruvelukkai, Kanchipuram' },
    { name: 'Thiruvekka, Yathothakari, Kanchipuram' }, { name: 'Thiruooragam, Ulagalantha Perumal, Kanchipuram' },
    { name: 'Thiruneeragam', note: 'inside the Ulagalantha temple' }, { name: 'Thirukaragam', note: 'inside the Ulagalantha temple' },
    { name: 'Thirukarvanam', note: 'inside the Ulagalantha temple' }, { name: 'Vaikunta Perumal (Parameswara Vinnagaram), Kanchipuram' },
    { name: 'Thirupavalavannam, Kanchipuram' }, { name: 'Thirupadagam, Pandavadoothar, Kanchipuram' },
    { name: 'Nilathingal Thundam', note: 'a Vishnu shrine inside the Ekambareswarar temple', id: 'temple.ekambareswarar' },
    { name: 'Thirukalvanur', note: 'inside the Kamakshi temple' }, { name: 'Thiruputkuzhi, Vijayaraghava', note: 'near Kanchipuram' },
    { name: 'Thiruvallur, Veeraraghava' }, { name: 'Thiruvallikeni, Parthasarathy, Chennai', id: 'temple.parthasarathy' },
    { name: 'Thiruneermalai' }, { name: 'Thiruvidanthai, Nithyakalyana' }, { name: 'Mamallapuram (Thirukadalmallai), Sthalasayana' },
    { name: 'Sholinghur (Thirukadigai), Narasimha' }, { name: 'Thiruninravur, Bhaktavatsala' },
  ]),
  region('vada', 'Divya Desams of the north', 11, 'Eleven temples from Tirumala to the Himalaya and Nepal.', [
    { name: 'Tirumala, Venkateshvara', id: 'deity.venkateshvara' }, { name: 'Ahobilam, Narasimha', id: 'temple.ahobilam' },
    { name: 'Ayodhya' }, { name: 'Naimisharanya' }, { name: 'Saligramam (Muktinath), Nepal', id: 'temple.muktinath' },
    { name: 'Badrinath (Thiruvadari)', id: 'temple.badrinath' }, { name: 'Devaprayag (Kandamenum Kadinagar)' },
    { name: 'Joshimath (Thirupiridhi)' }, { name: 'Dwarka', id: 'temple.dwarkadhish' }, { name: 'Mathura' }, { name: 'Gokul (Thiruvaippadi)' },
  ]),
  region('vinnulaga', 'The two Divya Desams beyond the earth', 2, 'The Milky Ocean and Vaikuntha, reached only by grace.', [
    { name: 'Thirupparkadal, the Milky Ocean', note: 'where Vishnu rests on Shesha' }, { name: 'Paramapadam, Vaikuntha', id: 'loka.vaikuntha' },
  ]),
  { id: 'temple.srivilliputhur', vol: 12, type: 'temple', name: 'Srivilliputhur, Andal temple', short: 'Home of Andal, the woman Alvar who would marry only Vishnu.', body: ['Andal, found as a baby in a tulasi garden by Periyalvar, grew up wanting only Ranganatha as her husband and wrote the Tiruppavai, sung across Tamil Nadu in the month of Margazhi. The temple tower is the emblem of the Tamil Nadu government.'], place: { town: 'Srivilliputhur', state: 'Tamil Nadu', country: 'India', lat: 9.51, lng: 77.63 }, sources: ['Divya Prabandham (Tiruppavai, Nachiyar Tirumozhi); Government of Tamil Nadu emblem'], rel: [{ id: 'circuit.divya-desam-pandya', how: 'one of' }, { id: 'deity.ranganatha', how: 'married' }] },
  { id: 'temple.kanchi-varadaraja', vol: 12, type: 'temple', name: 'Varadaraja Perumal, Kanchipuram', short: 'Vishnu as the giver of boons, on Hastigiri hill in Kanchipuram.', body: ['A great centre of Sri Vaishnavism, linked with Ramanujacharya and Vedanta Desika. Its old wooden image, Athi Varadar, is kept under the temple tank and raised for worship once every forty years, most recently in 2019.'], place: { town: 'Kanchipuram', state: 'Tamil Nadu', country: 'India', lat: 12.82, lng: 79.72 }, sources: ['Sri Vaishnava tradition'], rel: [{ id: 'circuit.divya-desam-thondai', how: 'one of' }, { id: 'circuit.sapta-puri', how: 'in Kanchipuram' }], links: { story: 'kali.ramanuja' } },
  { id: 'temple.parthasarathy', vol: 12, type: 'temple', name: 'Parthasarathy, Chennai', short: 'Krishna as Arjuna\'s charioteer, in Triplicane, Chennai.', body: ['The image shows Krishna with a moustache and marks on his face, said to be from the arrows at Kurukshetra.'], place: { town: 'Triplicane, Chennai', state: 'Tamil Nadu', country: 'India', lat: 13.05, lng: 80.28 }, sources: ['Temple tradition; Divya Prabandham'], links: { gita: '1.21' }, rel: [{ id: 'circuit.divya-desam-thondai', how: 'one of' }, { id: 'avatar.krishna', how: 'as charioteer' }] },
  { id: 'temple.ahobilam', vol: 12, type: 'temple', name: 'Ahobilam', short: 'Nine Narasimha shrines in the Nallamala forest, where Narasimha is said to have appeared.', body: ['Tradition places Hiranyakashipu\'s palace and Narasimha\'s appearance here. The nine shrines are spread across the hills, some reached only on foot.'], place: { town: 'Ahobilam', state: 'Andhra Pradesh', country: 'India', lat: 15.13, lng: 78.72 }, sources: ['Sri Vaishnava tradition'], links: { story: 'satya.prahlada' }, rel: [{ id: 'circuit.divya-desam-vada', how: 'one of' }, { id: 'avatar.narasimha', how: 'of' }] },
  { id: 'temple.muktinath', vol: 12, type: 'temple', name: 'Muktinath (Saligramam), Nepal', short: 'A Himalayan shrine holy to Hindus and Buddhists, source of saligrama stones.', body: ['At about 3,700 metres, pilgrims bathe under 108 water spouts. The black ammonite fossils (saligramas) from the Kali Gandaki river are worshipped as Vishnu.'], place: { town: 'Muktinath, Mustang', country: 'Nepal', lat: 28.82, lng: 83.87 }, sources: ['Sri Vaishnava and Nepali tradition'], rel: [{ id: 'circuit.divya-desam-vada', how: 'one of' }] },
];

export default entries;
