/**
 * Low round 9 (COI-B04): coin history rows used to show the server's raw
 * reason key ("daily_mission_post_content"). This turns each known key into
 * a short, readable name. Unknown keys fall back to a tidied version of the
 * key itself, never an empty row.
 */

const GAME_NAMES: Record<string, string> = {
  snake: 'Neon Snake', neonsnake: 'Neon Snake', emoji: 'Emoji Guess', emojiguess: 'Emoji Guess',
  ludo: 'Ludo', quiz: 'Quiz Battle', quizbattle: 'Quiz Battle', bluff: 'Bluff Quiz', bluffquiz: 'Bluff Quiz',
  snl: 'Snakes & Ladders', snakesladders: 'Snakes & Ladders', tictactoe: 'Tic Tac Toe', ttt: 'Tic Tac Toe',
  truthordare: 'Truth or Dare', wordchain: 'Word Chain', kancha: 'Kancha', gillidanda: 'Gilli Danda',
  lagori: 'Lagori', bubble: 'Bubble Shooter', bubbleshooter: 'Bubble Shooter', kabaddi: 'Kabaddi', mafia: 'Mafia',
  awaaz: 'Awaaz Uchhal', awaaztouch: 'Awaaz Uchhal', awaazvoice: 'Awaaz Uchhal', awaazdaily: 'Awaaz Uchhal daily run',
  vanara: 'Vanara Veer', vanaraplay: 'Vanara Veer', vanaradaily: 'Vanara Veer daily level', vanaraspeed: 'Vanara Veer speed run',
  // Mitti and Swayamvar Teer were removed (Dec 2026); their labels stay so old coin rows still read well.
  mitti: 'Mitti', mittiplay: 'Mitti', mittidaily: 'Mitti daily farm', mittiweekly: 'Mitti weekly challenge',
  teer: 'Swayamvar Teer', teerplay: 'Swayamvar Teer', teerdaily: 'Swayamvar Teer daily shot', teerweekly: 'Swayamvar Teer weekly challenge',
  betaal: 'Vikram aur Betaal', betaalpuzzle: 'Vikram aur Betaal puzzle', betaaldaily: 'Vikram aur Betaal daily riddle', betaalweekly: 'Vikram aur Betaal weekly riddle',
  vanik: 'Vanik', vanikplay: 'Vanik', vanikdaily: 'Vanik daily scenario', vanikweekly: 'Vanik weekly challenge',
  scambuster: 'UPI Scam Buster', scamplay: 'UPI Scam Buster', scamdaily: 'UPI Scam Buster daily round', scamweekly: 'UPI Scam Buster weekly challenge',
  gully: 'Gully Cricket Super Over', gullyplay: 'Gully Cricket Super Over', gullydaily: 'Gully Cricket daily super over', gullyweekly: 'Gully Cricket weekly group challenge',
  dharma: 'Dharmakshetra', dharmaplay: 'Dharmakshetra', dharmadaily: 'Dharmakshetra daily trial', dharmaweekly: 'Dharmakshetra weekly challenge', dharmachakra: 'Dharmakshetra Chakravyuha',
  unbound: 'India Unbound', unboundplay: 'India Unbound', unbounddaily: 'India Unbound daily case', unboundweekly: 'India Unbound weekly city challenge',
  bullet: 'Bullet Train Sprint', bulletplay: 'Bullet Train Sprint', bulletdaily: 'Bullet Train Sprint daily line', bulletweekly: 'Bullet Train Sprint weekly challenge',
  ride: 'Ghat Road Rider', rideplay: 'Ghat Road Rider', ridedaily: 'Ghat Road Rider daily ride', rideweekly: 'Ghat Road Rider weekly challenge',
  auto: 'Auto Wala', autoplay: 'Auto Wala', autodaily: 'Auto Wala daily shift', autoweekly: 'Auto Wala weekly challenge',
  park: 'Gaadi Park Karo', parkplay: 'Gaadi Park Karo', parkdaily: 'Gaadi Park Karo daily spot', parkweekly: 'Gaadi Park Karo weekly challenge',
  chai: 'Chai Tapri Tycoon', chaiplay: 'Chai Tapri Tycoon', chaidaily: 'Chai Tapri Tycoon daily rush', chaiweekly: 'Chai Tapri Tycoon weekly challenge',
  indus: 'Indus Seal Decoder', indusplay: 'Indus Seal Decoder', indusdaily: 'Indus Seal Decoder daily puzzle', indusweekly: 'Indus Seal Decoder weekly challenge',
  dock: 'Gaganyaan Docking', dockplay: 'Gaganyaan Docking', dockdaily: 'Gaganyaan Docking daily docking', dockweekly: 'Gaganyaan Docking weekly challenge',
  rover: 'Chandrayaan Rover Run', roverplay: 'Chandrayaan Rover Run', roverdaily: 'Chandrayaan Rover Run daily drive', roverweekly: 'Chandrayaan Rover Run weekly challenge',
  city: 'Bharat 2047 City Builder', cityplay: 'Bharat 2047 City Builder', citydaily: 'Bharat 2047 City Builder daily city', cityweekly: 'Bharat 2047 City Builder weekly challenge',
  train: 'Local Train Rush', trainplay: 'Local Train Rush', traindaily: 'Local Train Rush daily rush', trainweekly: 'Local Train Rush weekly challenge',
  plate: 'Shaadi Plate Stack', plateplay: 'Shaadi Plate Stack', platedaily: 'Shaadi Plate Stack daily plate', plateweekly: 'Shaadi Plate Stack weekly challenge',
  sanj: 'Sanjeevani', sanjplay: 'Sanjeevani', sanjdaily: 'Sanjeevani daily outbreak', sanjweekly: 'Sanjeevani weekly horde',
};

const MISSION_NAMES: Record<string, string> = {
  post_content: 'Daily mission: post something',
  get_10_reactions: 'Daily mission: get 10 reactions',
  comment_5_times: 'Daily mission: comment 5 times',
  share_a_vibe: 'Daily mission: share a Vibe',
};

function tidy(key: string): string {
  const s = key.replace(/[_:]+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Coins';
}

function gameName(id: string): string {
  return GAME_NAMES[id.toLowerCase().replace(/[^a-z]/g, '')] ?? tidy(id);
}

export function coinReasonLabel(reason: string | null | undefined): string {
  const r = (reason ?? '').trim();
  if (!r) return 'Coins';
  let m: RegExpMatchArray | null;
  if ((m = r.match(/^daily_mission_(.+)$/))) return MISSION_NAMES[m[1]] ?? `Daily mission: ${tidy(m[1]).toLowerCase()}`;
  if ((m = r.match(/^game_score_reward_(.+)$/))) return `Played ${gameName(m[1])}`;
  if ((m = r.match(/^multiplayer_win_(.+)$/))) return `Won a ${gameName(m[1])} match`;
  if ((m = r.match(/^multiplayer_draw_(.+)$/))) return `Draw in ${gameName(m[1])}`;
  if ((m = r.match(/^purchased_coin_pack_(\d+)$/))) return `Bought ${Number(m[1]).toLocaleString()} coins`;
  if (/^ad_campaign_/.test(r)) return 'Promote campaign';
  if (/^world_subscription:/.test(r)) return 'Joined a paid World';
  if ((m = r.match(/^client_earn:(.*)$/))) return m[1] ? tidy(m[1]) : 'Coins earned';
  return tidy(r);
}

/** "Today, 3:05 PM" / "12 Dec, 9:10 AM" in the device's own time zone. */
export function coinEntryDate(ts: number, now: number = Date.now()): string {
  const d = new Date(ts);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const sameDay = new Date(now).toDateString() === d.toDateString();
  if (sameDay) return `Today, ${time}`;
  const y = new Date(now - 86400000).toDateString() === d.toDateString();
  if (y) return `Yesterday, ${time}`;
  const sameYear = new Date(now).getFullYear() === d.getFullYear();
  const date = d.toLocaleDateString(undefined, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  return `${date}, ${time}`;
}
