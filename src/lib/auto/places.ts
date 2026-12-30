/**
 * Auto Wala — the real Indian places you drive in. Each of the 10 parts is a
 * kind of city (small towns, temple towns, college towns, bazaars, ports,
 * monsoon cities, hill towns, IT cities, night cities, metros), and each
 * holds real cities from many states, each with real areas (localities or
 * districts). Every 10 shifts you move to a new area, going round the
 * part's cities in turn, so the street, its colours and its landmark change.
 *
 * Only names and a made-up look are used (colours, a landmark shape such as
 * a temple tower or a clock tower): no maps, logos or real buildings. These
 * names never change the rules: the shifts are the same with or without them.
 */
export type Landmark = 'gopuram' | 'clock' | 'gate' | 'dome' | 'church' | 'pagoda' | 'tower' | 'lighthouse' | 'minar' | 'statue';
export interface City {
  name: string;
  state: string;
  areas: string[];
  landmark: Landmark;
  /** wall colours of the streets here */
  palette: string[];
  sea?: boolean;
  hills?: boolean;
  river?: boolean;
}

const WARM = ['#fca5a5', '#fde68a', '#fed7aa', '#f5f5f4', '#fef3c7', '#fecaca'];
const BRIGHT = ['#f472b6', '#facc15', '#34d399', '#60a5fa', '#fb923c', '#a78bfa', '#f5f5f4'];
const PINK = ['#f9a8d4', '#fda4af', '#fdba74', '#fcd34d', '#fecdd3'];
const SAND = ['#fcd34d', '#fdba74', '#e7c48a', '#f5deb3', '#d6a65c'];
const COAST = ['#e0f2fe', '#bae6fd', '#f8fafc', '#99f6e4', '#fde68a', '#fecaca'];
const GREEN = ['#bbf7d0', '#d9f99d', '#f5f5f4', '#fef9c3', '#a7f3d0', '#fecaca'];
const HILL = ['#fecaca', '#bfdbfe', '#fde68a', '#c7d2fe', '#f5f5f4', '#bbf7d0'];
const GLASS = ['#93c5fd', '#a5b4fc', '#cbd5e1', '#7dd3fc', '#e2e8f0', '#94a3b8'];
const OLD = ['#e7e5e4', '#d6d3d1', '#fecaca', '#fde68a', '#c7d2fe', '#fed7aa'];

export const PLACES: City[][] = [
  // 1 — small towns
  [
    { name: 'Warangal', state: 'Telangana', areas: ['Hanamkonda', 'Kazipet', 'Fort Warangal', 'Subedari', 'Hunter Road'], landmark: 'gate', palette: WARM },
    { name: 'Guntur', state: 'Andhra Pradesh', areas: ['Brodipet', 'Arundelpet', 'Lakshmipuram', 'Kothapet', 'Pattabhipuram'], landmark: 'clock', palette: WARM },
    { name: 'Ranchi', state: 'Jharkhand', areas: ['Main Road', 'Lalpur', 'Doranda', 'Harmu', 'Kanke'], landmark: 'tower', palette: GREEN, hills: true },
    { name: 'Raipur', state: 'Chhattisgarh', areas: ['Pandri', 'Shankar Nagar', 'Telibandha', 'Civil Lines', 'Gudhiyari'], landmark: 'clock', palette: WARM },
    { name: 'Karimnagar', state: 'Telangana', areas: ['Mukarampura', 'Kothirampur', 'Bhagathnagar', 'Mankammathota'], landmark: 'gate', palette: BRIGHT },
    { name: 'Nellore', state: 'Andhra Pradesh', areas: ['Magunta Layout', 'Stonehousepet', 'Vedayapalem', 'Balaji Nagar'], landmark: 'gopuram', palette: WARM, river: true },
  ],
  // 2 — temple towns
  [
    { name: 'Madurai', state: 'Tamil Nadu', areas: ['Chithirai Street', 'Simmakkal', 'Goripalayam', 'Anna Nagar', 'Teppakulam'], landmark: 'gopuram', palette: BRIGHT },
    { name: 'Varanasi', state: 'Uttar Pradesh', areas: ['Godowlia', 'Lanka', 'Assi', 'Sigra', 'Chowk'], landmark: 'dome', palette: OLD, river: true },
    { name: 'Puri', state: 'Odisha', areas: ['Grand Road', 'Swargadwar', 'Chakratirtha Road', 'Balagandi'], landmark: 'gopuram', palette: WARM, sea: true },
    { name: 'Thanjavur', state: 'Tamil Nadu', areas: ['Big Temple Road', 'Medical College Road', 'Gandhiji Road', 'Old Bus Stand'], landmark: 'gopuram', palette: WARM },
    { name: 'Tirupati', state: 'Andhra Pradesh', areas: ['Gandhi Road', 'Tilak Road', 'Alipiri', 'Renigunta Road'], landmark: 'gopuram', palette: BRIGHT, hills: true },
    { name: 'Puducherry', state: 'Puducherry', areas: ['White Town', 'Mission Street', 'Lawspet', 'Muthialpet'], landmark: 'church', palette: ['#fde68a', '#fecaca', '#f5f5f4', '#bfdbfe', '#fed7aa'], sea: true },
  ],
  // 3 — college towns
  [
    { name: 'Mysuru', state: 'Karnataka', areas: ['Saraswathipuram', 'Kuvempunagar', 'Gokulam', 'Jayalakshmipuram', 'Vijayanagar'], landmark: 'dome', palette: WARM },
    { name: 'Pune', state: 'Maharashtra', areas: ['Kothrud', 'Deccan Gymkhana', 'Shivajinagar', 'Aundh', 'Camp'], landmark: 'clock', palette: GREEN },
    { name: 'Kota', state: 'Rajasthan', areas: ['Talwandi', 'Vigyan Nagar', 'Mahaveer Nagar', 'Kunhari', 'Landmark City'], landmark: 'gate', palette: SAND, river: true },
    { name: 'Dharwad', state: 'Karnataka', areas: ['Saptapur', 'Vidyagiri', 'Malmaddi', 'Kalghatgi Road'], landmark: 'clock', palette: GREEN },
    { name: 'Patiala', state: 'Punjab', areas: ['Leela Bhawan', 'Urban Estate', 'Tripuri', 'Model Town'], landmark: 'gate', palette: WARM },
    { name: 'Manipal', state: 'Karnataka', areas: ['Tiger Circle', 'End Point Road', 'Eshwar Nagar', 'Perampalli'], landmark: 'tower', palette: COAST, hills: true },
  ],
  // 4 — old city bazaars
  [
    { name: 'Jaipur', state: 'Rajasthan', areas: ['Johari Bazaar', 'Bapu Bazaar', 'Chandpole', 'Tripolia', 'Raja Park'], landmark: 'gate', palette: PINK },
    { name: 'Lucknow', state: 'Uttar Pradesh', areas: ['Aminabad', 'Hazratganj', 'Chowk', 'Nakhas', 'Aliganj'], landmark: 'gate', palette: OLD },
    { name: 'Amritsar', state: 'Punjab', areas: ['Hall Bazaar', 'Katra Jaimal Singh', 'Lawrence Road', 'Ranjit Avenue'], landmark: 'dome', palette: WARM },
    { name: 'Ahmedabad', state: 'Gujarat', areas: ['Manek Chowk', 'Lal Darwaja', 'Navrangpura', 'Maninagar', 'Paldi'], landmark: 'minar', palette: OLD, river: true },
    { name: 'Agra', state: 'Uttar Pradesh', areas: ['Kinari Bazaar', 'Sadar Bazaar', 'Kamla Nagar', 'Sanjay Place'], landmark: 'dome', palette: SAND, river: true },
    { name: 'Jodhpur', state: 'Rajasthan', areas: ['Sardar Market', 'Ratanada', 'Paota', 'Shastri Nagar'], landmark: 'clock', palette: ['#93c5fd', '#bfdbfe', '#60a5fa', '#f5deb3', '#e0f2fe'] },
  ],
  // 5 — port cities
  [
    { name: 'Visakhapatnam', state: 'Andhra Pradesh', areas: ['Beach Road', 'Dwaraka Nagar', 'Gajuwaka', 'MVP Colony', 'Jagadamba'], landmark: 'lighthouse', palette: COAST, sea: true, hills: true },
    { name: 'Kochi', state: 'Kerala', areas: ['Fort Kochi', 'Ernakulam', 'Mattancherry', 'Kadavanthra', 'Vyttila'], landmark: 'church', palette: GREEN, sea: true },
    { name: 'Mangaluru', state: 'Karnataka', areas: ['Hampankatta', 'Kadri', 'Bunder', 'Kankanady', 'Bejai'], landmark: 'lighthouse', palette: COAST, sea: true },
    { name: 'Panaji', state: 'Goa', areas: ['Fontainhas', 'Miramar', 'Altinho', 'Campal'], landmark: 'church', palette: ['#fde68a', '#fca5a5', '#bfdbfe', '#f5f5f4', '#bbf7d0'], sea: true },
    { name: 'Port Blair', state: 'Andaman and Nicobar Islands', areas: ['Aberdeen Bazaar', 'Junglighat', 'Haddo', 'Delanipur'], landmark: 'clock', palette: COAST, sea: true, hills: true },
    { name: 'Daman', state: 'Dadra and Nagar Haveli and Daman and Diu', areas: ['Moti Daman', 'Nani Daman', 'Devka', 'Kachigam'], landmark: 'lighthouse', palette: COAST, sea: true },
  ],
  // 6 — monsoon cities
  [
    { name: 'Kozhikode', state: 'Kerala', areas: ['SM Street', 'Mavoor Road', 'Nadakkavu', 'Kallai', 'West Hill'], landmark: 'lighthouse', palette: GREEN, sea: true },
    { name: 'Guwahati', state: 'Assam', areas: ['Pan Bazaar', 'Fancy Bazaar', 'Dispur', 'Zoo Road', 'Paltan Bazaar'], landmark: 'pagoda', palette: GREEN, river: true, hills: true },
    { name: 'Thrissur', state: 'Kerala', areas: ['Swaraj Round', 'Poonkunnam', 'Ayyanthole', 'Kokkalai'], landmark: 'gopuram', palette: GREEN },
    { name: 'Ratnagiri', state: 'Maharashtra', areas: ['Maruti Mandir', 'Jaistambh', 'Mirkarwada', 'Kuwarbav'], landmark: 'lighthouse', palette: GREEN, sea: true },
    { name: 'Agartala', state: 'Tripura', areas: ['Battala', 'Krishna Nagar', 'Banamalipur', 'Dhaleswar'], landmark: 'dome', palette: GREEN },
    { name: 'Udupi', state: 'Karnataka', areas: ['Car Street', 'Kunjibettu', 'Malpe Road', 'Ambalpady'], landmark: 'gopuram', palette: GREEN, sea: true },
  ],
  // 7 — hill towns
  [
    { name: 'Shimla', state: 'Himachal Pradesh', areas: ['The Mall', 'Lakkar Bazaar', 'Sanjauli', 'Chhota Shimla', 'Boileauganj'], landmark: 'church', palette: HILL, hills: true },
    { name: 'Darjeeling', state: 'West Bengal', areas: ['Chowrasta', 'Gandhi Road', 'Ghoom', 'Lebong'], landmark: 'clock', palette: HILL, hills: true },
    { name: 'Gangtok', state: 'Sikkim', areas: ['MG Marg', 'Deorali', 'Tadong', 'Development Area'], landmark: 'pagoda', palette: HILL, hills: true },
    { name: 'Shillong', state: 'Meghalaya', areas: ['Police Bazaar', 'Laitumkhrah', 'Laban', 'Mawlai'], landmark: 'church', palette: HILL, hills: true },
    { name: 'Ooty', state: 'Tamil Nadu', areas: ['Charring Cross', 'Commercial Road', 'Fern Hill', 'Lovedale'], landmark: 'church', palette: HILL, hills: true },
    { name: 'Mussoorie', state: 'Uttarakhand', areas: ['Mall Road', 'Landour', 'Library Chowk', 'Kulri'], landmark: 'clock', palette: HILL, hills: true },
    { name: 'Aizawl', state: 'Mizoram', areas: ['Zarkawt', 'Chanmari', 'Dawrpui', 'Bawngkawn'], landmark: 'church', palette: HILL, hills: true },
    { name: 'Kohima', state: 'Nagaland', areas: ['Main Town', 'Kohima Village', 'Midland', 'High School Area'], landmark: 'church', palette: HILL, hills: true },
    { name: 'Itanagar', state: 'Arunachal Pradesh', areas: ['Ganga Market', 'Naharlagun', 'Chimpu', 'Bank Tinali'], landmark: 'pagoda', palette: HILL, hills: true },
    { name: 'Imphal', state: 'Manipur', areas: ['Khwairamband', 'Thangal Bazaar', 'Singjamei', 'Lamphel'], landmark: 'gate', palette: HILL, hills: true },
    { name: 'Srinagar', state: 'Jammu and Kashmir', areas: ['Lal Chowk', 'Rajbagh', 'Dalgate', 'Hazratbal'], landmark: 'dome', palette: HILL, hills: true, river: true },
    { name: 'Leh', state: 'Ladakh', areas: ['Main Bazaar', 'Changspa', 'Skara', 'Housing Colony'], landmark: 'pagoda', palette: SAND, hills: true },
  ],
  // 8 — IT cities
  [
    { name: 'Bengaluru', state: 'Karnataka', areas: ['Koramangala', 'Whitefield', 'Majestic', 'Indiranagar', 'Electronic City', 'Jayanagar'], landmark: 'tower', palette: GLASS },
    { name: 'Hyderabad', state: 'Telangana', areas: ['HITEC City', 'Gachibowli', 'Ameerpet', 'Charminar', 'Kukatpally', 'Begumpet'], landmark: 'minar', palette: GLASS },
    { name: 'Chennai', state: 'Tamil Nadu', areas: ['T Nagar', 'OMR', 'Adyar', 'Mylapore', 'Guindy', 'Velachery'], landmark: 'gopuram', palette: GLASS, sea: true },
    { name: 'Gurugram', state: 'Haryana', areas: ['Cyber City', 'Sohna Road', 'Sector 29', 'MG Road', 'Udyog Vihar'], landmark: 'tower', palette: GLASS },
    { name: 'Noida', state: 'Uttar Pradesh', areas: ['Sector 18', 'Sector 62', 'Film City', 'Botanical Garden'], landmark: 'tower', palette: GLASS },
  ],
  // 9 — night cities
  [
    { name: 'Kolkata', state: 'West Bengal', areas: ['Esplanade', 'Park Street', 'Shyambazar', 'Gariahat', 'Salt Lake'], landmark: 'dome', palette: OLD, river: true },
    { name: 'Indore', state: 'Madhya Pradesh', areas: ['Sarafa Bazaar', 'Rajwada', 'Vijay Nagar', 'Palasia', 'Chhappan Dukan'], landmark: 'gate', palette: WARM },
    { name: 'Nagpur', state: 'Maharashtra', areas: ['Sitabuldi', 'Dharampeth', 'Sadar', 'Itwari', 'Manish Nagar'], landmark: 'tower', palette: WARM },
    { name: 'Surat', state: 'Gujarat', areas: ['Chowk Bazaar', 'Athwa', 'Adajan', 'Varachha', 'Ring Road'], landmark: 'clock', palette: BRIGHT, river: true },
    { name: 'Bhopal', state: 'Madhya Pradesh', areas: ['New Market', 'Old City', 'MP Nagar', 'Arera Colony'], landmark: 'minar', palette: WARM },
    { name: 'Patna', state: 'Bihar', areas: ['Gandhi Maidan', 'Boring Road', 'Kankarbagh', 'Patna City', 'Rajendra Nagar'], landmark: 'dome', palette: OLD, river: true },
  ],
  // 10 — metros
  [
    { name: 'Delhi', state: 'Delhi', areas: ['Connaught Place', 'Chandni Chowk', 'Karol Bagh', 'Lajpat Nagar', 'Saket', 'Dwarka'], landmark: 'gate', palette: OLD },
    { name: 'Mumbai', state: 'Maharashtra', areas: ['Dadar', 'Andheri', 'Bandra', 'Colaba', 'Kurla', 'Borivali'], landmark: 'gate', palette: COAST, sea: true },
    { name: 'Thane', state: 'Maharashtra', areas: ['Naupada', 'Ghodbunder Road', 'Wagle Estate', 'Kopri'], landmark: 'tower', palette: GLASS },
    { name: 'Chandigarh', state: 'Chandigarh', areas: ['Sector 17', 'Sector 22', 'Sector 35', 'Manimajra'], landmark: 'statue', palette: GREEN },
    { name: 'Kanpur', state: 'Uttar Pradesh', areas: ['Mall Road', 'Swaroop Nagar', 'Kidwai Nagar', 'Govind Nagar'], landmark: 'clock', palette: OLD, river: true },
    { name: 'Navi Mumbai', state: 'Maharashtra', areas: ['Vashi', 'Nerul', 'Belapur', 'Kharghar'], landmark: 'tower', palette: GLASS, sea: true },
  ],
];

/** shifts in one area before you move on */
export const SHIFTS_PER_AREA = 10;

export interface Place { city: City; area: string; n: number }
/** Where a shift is: city part 1…10 and the shift's number in the part (1…1000). */
export function placeOfShift(part: number, local: number): Place {
  const list = PLACES[Math.max(1, Math.min(PLACES.length, part)) - 1];
  const k = Math.floor(Math.max(0, local - 1) / SHIFTS_PER_AREA);
  const city = list[k % list.length];
  const area = city.areas[Math.floor(k / list.length) % city.areas.length];
  return { city, area, n: k };
}

/** Where any shift is, the daily and weekly ones too (those have no number, so their look comes from their seed). */
export function placeOfLevel(l: { id: number; part: number; seed: number }): Place {
  const local = l.id > 0 ? ((l.id - 1) % 1_000) + 1 : (l.seed % 1_000) + 1;
  return placeOfShift(l.part, local);
}
