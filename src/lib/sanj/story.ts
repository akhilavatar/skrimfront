/**
 * Sanjeevani — story scenes. Short scenes before or after some missions tell
 * the journey from Deccan Nagar to the Himalaya, where the Sanjeevani herb
 * may still grow. Everything here is made up: the illness (the "hollowing"),
 * the herb's power and the cure. No real disease, medicine or vaccine is
 * named, there is no modern politics, and no group of people is blamed.
 * The story ends on hope. Region 1's scenes are here; each later round adds
 * its region's scenes.
 */
export type Speaker = 'anjali' | 'bhimanna' | 'salma' | 'radio' | 'child' | 'elder' | 'narrator' | 'kamala' | 'yusuf' | 'mary' | 'lakhan' | 'rupa' | 'gurdeep' | 'mitali' | 'tenzin';
export const SPEAKER_EMOJI: Record<Speaker, string> = {
  anjali: '🩺', bhimanna: '🌾', salma: '🔧', radio: '📻', child: '🧒', elder: '👵', narrator: '🌿',
  // people who join through rescues, one in each region
  kamala: '📚', yusuf: '🚌', mary: '🍲', lakhan: '🛠️', rupa: '🐪', gurdeep: '🚜', mitali: '🛶', tenzin: '🧭',
};
export interface Line { who: Speaker; text: string }
export interface Scene { id: string; at: number; when: 'before' | 'after'; title: string; lines: Line[] }

export const SCENES: Scene[] = [
  { id: 'r1-start', at: 1, when: 'before', title: 'The day the city went quiet', lines: [
    { who: 'narrator', text: 'One morning in Deccan Nagar, the chai stalls did not open. People had gone hollow overnight: still walking, but empty inside. Everyone called them Khokhle.' },
    { who: 'anjali', text: 'I’m Dr. Anjali. The hollowing isn’t like any illness I’ve studied. But the people still out there can be saved, if we get them to safety.' },
    { who: 'anjali', text: 'The chai stall at the corner has a strong gate. We’ll bring everyone there.' },
    { who: 'narrator', text: 'The illness, the herb and the cure in this story are made up. It names no real disease or medicine.' },
  ] },
  { id: 'r1-farmer', at: 4, when: 'before', title: 'A friend with a lathi', lines: [
    { who: 'bhimanna', text: 'Doctor-garu! I came in from the village with vegetables and found the city like this. I’m Bhimanna.' },
    { who: 'bhimanna', text: 'I’ve swung a lathi at stray bulls for thirty years. Let me help you.' },
    { who: 'anjali', text: 'Stay close. And if I fall, wait for my first aid. We leave no one behind.' },
  ] },
  { id: 'r1-engineer', at: 7, when: 'before', title: 'Lights in the workshop', lines: [
    { who: 'salma', text: 'Over here! I’m Salma. I fix motors in the workshop behind the bus stand.' },
    { who: 'salma', text: 'I made a flare from scooter parts. Khokhle hate bright light: it stops them in their tracks.' },
    { who: 'bhimanna', text: 'A doctor, a farmer and an engineer. Now we are a proper team.' },
  ] },
  { id: 'r1-new-kinds', at: 11, when: 'before', title: 'They are changing', lines: [
    { who: 'salma', text: 'Some of them crawl in the grass now. Some wear steel pots on their heads. Some scream.' },
    { who: 'anjali', text: 'Then we change too. Firecrackers from the cracker shop will pull them away. Salma, can you make traps?' },
    { who: 'salma', text: 'Bamboo and wire. Give me a minute.' },
  ] },
  { id: 'r1-camp', at: 17, when: 'after', title: 'A camp, not a hiding place', lines: [
    { who: 'elder', text: 'Beta, the people you brought are asking what they can do. They don’t want to only hide.' },
    { who: 'anjali', text: 'Then let’s build. A kitchen first. Then a clinic.' },
    { who: 'narrator', text: 'The chai stall’s yard became a camp. Every person rescued and every crate brought back helps it grow.' },
  ] },
  { id: 'r1-radio', at: 50, when: 'before', title: 'A voice on the radio', lines: [
    { who: 'radio', text: '…anyone hearing this… we are in the hills… an old herb… the Sanjeevani… it may bring the hollow ones back…' },
    { who: 'salma', text: 'The signal’s weak. But someone is out there.' },
    { who: 'bhimanna', text: 'Sanjeevani. My grandmother told stories about it. I thought they were only stories.' },
  ] },
  { id: 'r1-bhaari', at: 100, when: 'before', title: 'Bhaari', lines: [
    { who: 'child', text: 'There’s a giant one by the old water tank. It’s as big as an auto!' },
    { who: 'anjali', text: 'Bhaari, the heavy one. Slow, but one hit from it is two from the others. Watch its arms. Roll when they go up.' },
  ] },
  { id: 'r1-district', at: 100, when: 'after', title: 'One street back', lines: [
    { who: 'narrator', text: 'Bhaari crumbled into dust. For the first time in weeks, the families of Chai Gali slept without fear.' },
    { who: 'bhimanna', text: 'One district. Nine more in this city alone.' },
    { who: 'anjali', text: 'One at a time.' },
  ] },
  { id: 'r1-school', at: 250, when: 'before', title: 'Chalk and blackboards', lines: [
    { who: 'child', text: 'Doctor-akka, will there be school again?' },
    { who: 'anjali', text: 'If we find books and a blackboard, there will be school in the camp.' },
  ] },
  { id: 'r1-signal', at: 500, when: 'before', title: 'The signal again', lines: [
    { who: 'radio', text: '…we’ve found where it grows… far north, above the snow line… bring people who can carry seeds…' },
    { who: 'salma', text: 'North. That’s across the whole country.' },
    { who: 'anjali', text: 'Then we go district by district, region by region. And we take the camp’s spirit with us.' },
  ] },
  { id: 'r1-night', at: 750, when: 'before', title: 'Long nights', lines: [
    { who: 'bhimanna', text: 'The Khokhle come out more at night now. My knees don’t like these night walks.' },
    { who: 'salma', text: 'I’ll make the flares brighter.' },
  ] },
  { id: 'r1-finale', at: 1000, when: 'before', title: 'The last stand of Deccan Nagar', lines: [
    { who: 'narrator', text: 'Every Khokhla left in the city has gathered at the old bridge, with a Bhaari at the front.' },
    { who: 'anjali', text: 'Win this, and the city is ours again.' },
  ] },
  { id: 'r1-leave', at: 1000, when: 'after', title: 'On to the villages', lines: [
    { who: 'narrator', text: 'Deccan Nagar was free. The camp elected a council, the school opened, and the kitchen fed everyone.' },
    { who: 'bhimanna', text: 'My village is out there. The fields, the lake. Let’s go.' },
    { who: 'anjali', text: 'Pack the medicines. Next stop: the villages of Telangana.' },
  ] },
  // ---------------------------------------------------------------- region 2: the villages of Telangana
  { id: 'r2-road', at: 1001, when: 'before', title: 'The road to the villages', lines: [
    { who: 'narrator', text: 'The team left Deccan Nagar on foot, with a cart of medicines. The fields were green, but the villages were silent.' },
    { who: 'bhimanna', text: 'This is Pedda Cheruvu, the big lake. My village is three hills away. Let’s go slowly.' },
    { who: 'anjali', text: 'Villages are spread out. People will be hiding in sheds and on rooftops. Look everywhere.' },
  ] },
  { id: 'r2-night', at: 1050, when: 'before', title: 'Eyes in the dark', lines: [
    { who: 'salma', text: 'Out here, some of them only come out at night. Fast ones, with eyes that shine.' },
    { who: 'bhimanna', text: 'The night ones. My uncle called them that on the radio before the line went dead.' },
    { who: 'anjali', text: 'Then we keep our lanterns close and our team closer.' },
  ] },
  { id: 'r2-teacher', at: 1100, when: 'after', title: 'The teacher of Rayi Palli', lines: [
    { who: 'kamala', text: 'You beat that giant! I’m Kamala. I taught at the school here for twenty years. Forty children are hiding in the school store room.' },
    { who: 'anjali', text: 'Then forty children are coming to the camp, and so are you. We need a teacher.' },
    { who: 'kamala', text: 'Only if the camp school has a proper blackboard.' },
  ] },
  { id: 'r2-tractor', at: 1200, when: 'before', title: 'A tractor that still starts', lines: [
    { who: 'salma', text: 'A tractor! The battery is flat, but give me a minute… there.' },
    { who: 'bhimanna', text: 'Nobody drives a tractor like a farmer. Everyone on!' },
  ] },
  { id: 'r2-harvest', at: 1333, when: 'before', title: 'The harvest waits', lines: [
    { who: 'elder', text: 'The paddy is ready, but nobody dares go to the fields.' },
    { who: 'bhimanna', text: 'Then we clear the fields first, and the camp eats rice this winter.' },
  ] },
  { id: 'r2-radio', at: 1500, when: 'before', title: 'The voice again', lines: [
    { who: 'radio', text: '…the herb grows in one valley only… seeds must be planted in every region on the way… or the cure won’t last…' },
    { who: 'anjali', text: 'Seeds in every region. So we can’t just run north. We have to rebuild as we go.' },
    { who: 'kamala', text: 'Then my children will plant the first ones. They’re good at gardening.' },
  ] },
  { id: 'r2-bhimanna-home', at: 1640, when: 'before', title: 'Bhimanna’s village', lines: [
    { who: 'bhimanna', text: 'Velugu Palli. My house is the one with the blue door. My wife and son… I sent them to my sister’s before all this.' },
    { who: 'anjali', text: 'Then let’s make sure the road to your sister’s village is safe.' },
  ] },
  { id: 'r2-reunion', at: 1700, when: 'after', title: 'A blue door', lines: [
    { who: 'narrator', text: 'At his sister’s house, behind a barricade of rice sacks, Bhimanna’s family was waiting. Nobody spoke for a long time.' },
    { who: 'child', text: 'Appa! You came back!' },
    { who: 'bhimanna', text: 'I told you I would. Now come, there’s a camp with a school.' },
  ] },
  { id: 'r2-well', at: 1750, when: 'before', title: 'Clean water', lines: [
    { who: 'salma', text: 'The old step well still has clean water. If we clear the lanes around it, three villages can drink.' },
  ] },
  { id: 'r2-fair', at: 1900, when: 'before', title: 'The village fair ground', lines: [
    { who: 'kamala', text: 'The fair ground is full of them. They wander in circles, like they remember the fair.' },
    { who: 'anjali', text: 'They were people once. They still are, somewhere inside. That’s why we need the cure.' },
  ] },
  { id: 'r2-finale', at: 2000, when: 'before', title: 'The lake road', lines: [
    { who: 'narrator', text: 'Every Khokhla from the villages has gathered on the lake road, the only way east to the river.' },
    { who: 'bhimanna', text: 'Clear the lake road, and the villages are free.' },
  ] },
  { id: 'r2-leave', at: 2000, when: 'after', title: 'East to the Godavari', lines: [
    { who: 'narrator', text: 'The villages of Telangana were free. Kamala’s school planted the first Sanjeevani seed bed, waiting for real seeds.' },
    { who: 'salma', text: 'The river is east. Boats will be faster than walking.' },
    { who: 'anjali', text: 'Then we go to the Godavari.' },
  ] },
  // ---------------------------------------------------------------- region 3: Godavari delta
  { id: 'r3-boats', at: 2001, when: 'before', title: 'The river people', lines: [
    { who: 'narrator', text: 'The Godavari spread into a hundred channels, with coconut palms on every bank. Boats lay tied up, empty.' },
    { who: 'salma', text: 'Boats! If I can get one motor running, we can cross the whole delta.' },
    { who: 'anjali', text: 'Careful near the water. Something moves under it.' },
  ] },
  { id: 'r3-water-ones', at: 2005, when: 'before', title: 'Under the water', lines: [
    { who: 'bhimanna', text: 'There! It came up out of the pond like a buffalo.' },
    { who: 'anjali', text: 'The water ones. They hide until we are close. Keep away from the edges, or be ready.' },
  ] },
  { id: 'r3-driver', at: 2100, when: 'after', title: 'The last bus driver', lines: [
    { who: 'yusuf', text: 'I’m Yusuf. I drove the Lanka route bus for twelve years. When it started, I drove everyone I could to the high school on the hill.' },
    { who: 'anjali', text: 'How many?' },
    { who: 'yusuf', text: 'Sixty-two. And the bus still has half a tank.' },
  ] },
  { id: 'r3-boat', at: 2200, when: 'before', title: 'A boat with a motor', lines: [
    { who: 'salma', text: 'This motor just needed a clean plug. Climb in, everyone!' },
    { who: 'yusuf', text: 'A bus on water. I can drive that too.' },
  ] },
  { id: 'r3-nets', at: 2333, when: 'before', title: 'Fishing nets', lines: [
    { who: 'elder', text: 'Without the boats going out, there is no fish, and without fish, the children go hungry.' },
    { who: 'bhimanna', text: 'Then we clear the jetty, and the boats go out tomorrow.' },
  ] },
  { id: 'r3-radio', at: 2500, when: 'before', title: 'The voice, clearer', lines: [
    { who: 'radio', text: '…this is the hill station… the seeds must be kept cool and dry… we will send a map when the signal is strong…' },
    { who: 'salma', text: 'A map! I need a bigger antenna.' },
  ] },
  { id: 'r3-flood', at: 2640, when: 'before', title: 'The high tide', lines: [
    { who: 'narrator', text: 'The monsoon came early. The channels rose, and the streets turned into rivers.' },
    { who: 'anjali', text: 'Wade carefully. The flood slows us, but not the water ones.' },
  ] },
  { id: 'r3-school', at: 2700, when: 'after', title: 'The school on the hill', lines: [
    { who: 'narrator', text: 'The sixty-two people from Yusuf’s bus came down the hill to join the camp. Kamala added a new class that same evening.' },
    { who: 'child', text: 'Can we learn about boats too?' },
  ] },
  { id: 'r3-lighthouse', at: 2750, when: 'before', title: 'The old lighthouse', lines: [
    { who: 'salma', text: 'The lighthouse has a big lamp. If I fix it, boats can find the camp at night.' },
  ] },
  { id: 'r3-island', at: 2900, when: 'before', title: 'The last island', lines: [
    { who: 'yusuf', text: 'One island is left, Doni Palem. There is a crowd of them on the sand bar.' },
    { who: 'anjali', text: 'One island at a time.' },
  ] },
  { id: 'r3-finale', at: 3000, when: 'before', title: 'The river mouth', lines: [
    { who: 'narrator', text: 'Where the river meets the sea, every Khokhla of the delta has gathered on the sand.' },
    { who: 'bhimanna', text: 'Win here, and the delta is ours.' },
  ] },
  { id: 'r3-leave', at: 3000, when: 'after', title: 'South along the coast', lines: [
    { who: 'narrator', text: 'The delta was free. The boats went out again at dawn.' },
    { who: 'yusuf', text: 'The coast road goes all the way south. I know every turn.' },
    { who: 'anjali', text: 'Then south to the backwaters of Kerala.' },
  ] },
  // ---------------------------------------------------------------- region 4: Kerala backwaters
  { id: 'r4-canals', at: 3001, when: 'before', title: 'Green water, green land', lines: [
    { who: 'narrator', text: 'In the backwaters, the roads were canals and the buses were boats. Everything was quiet under the palms.' },
    { who: 'yusuf', text: 'I’ll learn to steer a houseboat. How hard can it be?' },
  ] },
  { id: 'r4-paddy', at: 3050, when: 'before', title: 'Below the water line', lines: [
    { who: 'bhimanna', text: 'These paddy fields are lower than the canals. If a bund breaks, the fields flood.' },
    { who: 'salma', text: 'Then we fix the bunds while we clear the fields.' },
  ] },
  { id: 'r4-cook', at: 3100, when: 'after', title: 'The cook of the ferry canteen', lines: [
    { who: 'mary', text: 'You must be starving. I’m Mary. I ran the canteen at the ferry jetty. I have rice, fish curry and a lot of questions.' },
    { who: 'anjali', text: 'Come with us, Mary. The camp kitchen needs you more than we can say.' },
  ] },
  { id: 'r4-houseboat', at: 3200, when: 'before', title: 'A houseboat', lines: [
    { who: 'yusuf', text: 'See? Steering a houseboat is like a bus with no brakes.' },
    { who: 'mary', text: 'Just don’t spill my curry.' },
  ] },
  { id: 'r4-spice', at: 3333, when: 'before', title: 'The spice store', lines: [
    { who: 'mary', text: 'The spice store on the hill has pepper and cardamom. A camp kitchen without spice is not a kitchen.' },
    { who: 'bhimanna', text: 'Then we bring the spices home.' },
  ] },
  { id: 'r4-radio', at: 3500, when: 'before', title: 'The map arrives', lines: [
    { who: 'radio', text: '…sending the route now… through the Ghats, across the desert, the fields, the delta in the east, then north into the mountains…' },
    { who: 'salma', text: 'Got it! It’s a long way. But it’s a way.' },
  ] },
  { id: 'r4-monsoon', at: 3640, when: 'before', title: 'Monsoon nights', lines: [
    { who: 'narrator', text: 'Rain fell every day. At night the canals glowed with fireflies, and the night ones walked the banks.' },
    { who: 'anjali', text: 'Lanterns up. Stay together.' },
  ] },
  { id: 'r4-feast', at: 3700, when: 'after', title: 'A feast on banana leaves', lines: [
    { who: 'narrator', text: 'Mary cooked for three hundred people on banana leaves. For one evening, it felt like a festival again.' },
    { who: 'elder', text: 'I haven’t laughed like this in months.' },
  ] },
  { id: 'r4-boatrace', at: 3750, when: 'before', title: 'The long boats', lines: [
    { who: 'yusuf', text: 'The old long racing boats! With twenty people rowing, we could cross the lake in minutes.' },
  ] },
  { id: 'r4-bridge', at: 3900, when: 'before', title: 'The broken bridge', lines: [
    { who: 'salma', text: 'The bridge to the last island is half gone. We go round, through the fishing village.' },
  ] },
  { id: 'r4-finale', at: 4000, when: 'before', title: 'The great lake', lines: [
    { who: 'narrator', text: 'On the shores of the great lake, the last Khokhle of the backwaters stand waiting.' },
    { who: 'mary', text: 'Win this, and I’ll make payasam for everyone.' },
  ] },
  { id: 'r4-leave', at: 4000, when: 'after', title: 'Up into the Ghats', lines: [
    { who: 'narrator', text: 'The backwaters were free. Mary packed her pots and a sack of spices.' },
    { who: 'anjali', text: 'The map goes north through the Western Ghats. Hills, rain and old railway tunnels.' },
  ] },
  // ---------------------------------------------------------------- region 5: Konkan and the Ghats
  { id: 'r5-tunnels', at: 4001, when: 'before', title: 'The railway in the hills', lines: [
    { who: 'narrator', text: 'The railway line wound through tunnels and over high bridges. Waterfalls ran beside the tracks.' },
    { who: 'salma', text: 'If the line is clear, a train could carry the whole camp north.' },
  ] },
  { id: 'r5-cashew', at: 4050, when: 'before', title: 'Cashew and mango', lines: [
    { who: 'bhimanna', text: 'Cashew orchards, mango groves… these farmers had everything. We will bring them back.' },
  ] },
  { id: 'r5-mechanic', at: 4100, when: 'after', title: 'The mechanic of the loco shed', lines: [
    { who: 'lakhan', text: 'Name’s Lakhan. I keep the engines running at the loco shed. Kept, I mean. Until all this.' },
    { who: 'salma', text: 'A real engine mechanic! Lakhan, can you fix a train?' },
    { who: 'lakhan', text: 'Give me parts and a week.' },
  ] },
  { id: 'r5-parts', at: 4200, when: 'before', title: 'Engine parts', lines: [
    { who: 'lakhan', text: 'I need a brake valve, a compressor and a lot of grease. The old station store should have them.' },
  ] },
  { id: 'r5-fort', at: 4333, when: 'before', title: 'The hill fort', lines: [
    { who: 'elder', text: 'Families climbed up to the old hill fort. They are safe, but they have no food left.' },
    { who: 'mary', text: 'Then we carry food up the hill.' },
  ] },
  { id: 'r5-radio', at: 4500, when: 'before', title: 'The voice has a name', lines: [
    { who: 'radio', text: '…my name is Dr. Ishaan… I study plants at the hill station… we have seen the herb bring one hollow person back… only one, so far…' },
    { who: 'anjali', text: 'One person back. Then it’s real.' },
  ] },
  { id: 'r5-waterfall', at: 4640, when: 'before', title: 'Behind the waterfall', lines: [
    { who: 'narrator', text: 'Mist from the waterfalls hid the valley. Somewhere in it, a group of survivors was calling for help.' },
  ] },
  { id: 'r5-engine', at: 4700, when: 'after', title: 'The engine starts', lines: [
    { who: 'lakhan', text: 'Listen to that! She’s alive!' },
    { who: 'narrator', text: 'For the first time in months, a train whistle echoed through the Ghats.' },
  ] },
  { id: 'r5-bridge', at: 4750, when: 'before', title: 'The high bridge', lines: [
    { who: 'lakhan', text: 'Before the train can cross, the high bridge has to be clear. They gather on it like birds on a wire.' },
  ] },
  { id: 'r5-tunnel', at: 4900, when: 'before', title: 'The long tunnel', lines: [
    { who: 'salma', text: 'The longest tunnel is dark all the way through. Flares ready.' },
  ] },
  { id: 'r5-finale', at: 5000, when: 'before', title: 'The ghat road', lines: [
    { who: 'narrator', text: 'At the top of the ghat road, the last of them block the way to the plains.' },
    { who: 'lakhan', text: 'Clear the road and the train runs all the way to the desert.' },
  ] },
  { id: 'r5-leave', at: 5000, when: 'after', title: 'Out of the hills', lines: [
    { who: 'narrator', text: 'The Ghats were free. The train carried the camp’s families to safety while the team went on.' },
    { who: 'anjali', text: 'North-west now. The desert of Rajasthan.' },
  ] },
  // ---------------------------------------------------------------- region 6: Rajasthan desert
  { id: 'r6-sand', at: 5001, when: 'before', title: 'An ocean of sand', lines: [
    { who: 'narrator', text: 'Golden dunes stretched to the sky. Villages stood around old step wells, and the wind never stopped.' },
    { who: 'bhimanna', text: 'No fields here. How do people live?' },
    { who: 'anjali', text: 'Carefully, and together. Like us.' },
  ] },
  { id: 'r6-storm', at: 5050, when: 'before', title: 'The sandstorm', lines: [
    { who: 'salma', text: 'Storm coming! You won’t see far, and neither will they. Stay close.' },
  ] },
  { id: 'r6-guard', at: 5100, when: 'after', title: 'The guard of the old haveli', lines: [
    { who: 'rupa', text: 'I’m Rupa. I guarded the old haveli museum. When it began, I locked thirty people inside its thick walls and stood at the door.' },
    { who: 'anjali', text: 'For how long?' },
    { who: 'rupa', text: 'Forty days. I’d like to sit down now.' },
  ] },
  { id: 'r6-camel', at: 5200, when: 'before', title: 'A camel cart', lines: [
    { who: 'rupa', text: 'Camels don’t care about sand or Khokhle. Load the cart.' },
  ] },
  { id: 'r6-well', at: 5333, when: 'before', title: 'The step well', lines: [
    { who: 'elder', text: 'The step well is full of them. Without its water, the village can’t stay.' },
    { who: 'salma', text: 'Then we clear it, step by step.' },
  ] },
  { id: 'r6-radio', at: 5500, when: 'before', title: 'More come back', lines: [
    { who: 'radio', text: '…Dr. Ishaan here… three more have come back with the herb… they remember everything up to the day they went hollow…' },
    { who: 'anjali', text: 'They remember. They’re still in there.' },
  ] },
  { id: 'r6-night', at: 5640, when: 'before', title: 'Cold desert nights', lines: [
    { who: 'narrator', text: 'The desert was hot by day and freezing by night. The night ones moved across the dunes under the stars.' },
  ] },
  { id: 'r6-music', at: 5700, when: 'after', title: 'Songs around the fire', lines: [
    { who: 'narrator', text: 'The rescued families sang old desert songs around the fire. Kamala wrote them down for the camp school.' },
  ] },
  { id: 'r6-salt', at: 5750, when: 'before', title: 'The salt flats', lines: [
    { who: 'rupa', text: 'The salt flats are flat and bright. There’s nowhere to hide, for them or for us.' },
  ] },
  { id: 'r6-fort', at: 5900, when: 'before', title: 'The sand fort', lines: [
    { who: 'rupa', text: 'The last big group is at the sand fort. Its gates are wide open.' },
  ] },
  { id: 'r6-finale', at: 6000, when: 'before', title: 'The great dune', lines: [
    { who: 'narrator', text: 'On the great dune, under a red sky, the last Khokhle of the desert are waiting.' },
    { who: 'rupa', text: 'I stood at a door for forty days. I can stand here one more hour.' },
  ] },
  { id: 'r6-leave', at: 6000, when: 'after', title: 'To the green fields', lines: [
    { who: 'narrator', text: 'The desert was free. The wells were full, and the camel carts carried water to every village.' },
    { who: 'bhimanna', text: 'Next, the fields of Punjab and Haryana. Proper farmland!' },
  ] },
  // ---------------------------------------------------------------- region 7: Punjab and Haryana fields
  { id: 'r7-fields', at: 6001, when: 'before', title: 'Mustard and wheat', lines: [
    { who: 'narrator', text: 'Yellow mustard fields stretched in every direction, with tube wells humming and roadside dhabas standing empty.' },
    { who: 'bhimanna', text: 'I could cry. Look at this soil.' },
  ] },
  { id: 'r7-tractors', at: 6050, when: 'before', title: 'A field of tractors', lines: [
    { who: 'salma', text: 'There are more tractors here than people. Every one of them is a ride for us.' },
  ] },
  { id: 'r7-radio-op', at: 6100, when: 'after', title: 'The radio operator', lines: [
    { who: 'gurdeep', text: 'Hello ji! I’m Gurdeep. I ran the ham radio club. I’ve been listening to your doctor friend in the hills for weeks.' },
    { who: 'salma', text: 'You can hear Dr. Ishaan? Clearly?' },
    { who: 'gurdeep', text: 'Clear as a bell. With my antenna, we can talk back.' },
  ] },
  { id: 'r7-dhaba', at: 6200, when: 'before', title: 'The highway dhaba', lines: [
    { who: 'mary', text: 'A dhaba kitchen with tandoors! Clear it, and I’ll feed the whole camp.' },
  ] },
  { id: 'r7-grain', at: 6333, when: 'before', title: 'The grain market', lines: [
    { who: 'elder', text: 'The grain market has enough wheat for a year. But it’s full of them.' },
  ] },
  { id: 'r7-radio', at: 6500, when: 'before', title: 'Talking to the hills', lines: [
    { who: 'gurdeep', text: 'Dr. Ishaan, can you hear us? Over.' },
    { who: 'radio', text: 'Loud and clear! The herb is flowering. When you reach the mountains, we’ll have seeds for every region. Over.' },
    { who: 'anjali', text: 'Tell him we’re coming.' },
  ] },
  { id: 'r7-canal', at: 6640, when: 'before', title: 'The big canal', lines: [
    { who: 'narrator', text: 'The irrigation canal ran straight for miles. The water ones liked it as much as the farmers did.' },
  ] },
  { id: 'r7-harvest', at: 6700, when: 'after', title: 'Harvest time', lines: [
    { who: 'narrator', text: 'With the fields clear, the whole camp helped bring in the wheat. The tractors ran day and night.' },
    { who: 'bhimanna', text: 'This is what we were fighting for.' },
  ] },
  { id: 'r7-mill', at: 6750, when: 'before', title: 'The sugar mill', lines: [
    { who: 'lakhan', text: 'The sugar mill has a generator. If I get it running, the camp has electricity.' },
  ] },
  { id: 'r7-bridge', at: 6900, when: 'before', title: 'The river bridge', lines: [
    { who: 'gurdeep', text: 'The bridge over the river is the way east. It’s packed with them.' },
  ] },
  { id: 'r7-finale', at: 7000, when: 'before', title: 'The highway', lines: [
    { who: 'narrator', text: 'On the great highway, the last Khokhle of the plains walk in a long, slow line.' },
    { who: 'gurdeep', text: 'Let’s clear the road. Over and out.' },
  ] },
  { id: 'r7-leave', at: 7000, when: 'after', title: 'East to Bengal', lines: [
    { who: 'narrator', text: 'The fields were free, and the granaries were full.' },
    { who: 'anjali', text: 'The map goes east now, to the delta of Bengal, before we turn north to the mountains.' },
  ] },
  // ---------------------------------------------------------------- region 8: Bengal delta
  { id: 'r8-delta', at: 7001, when: 'before', title: 'A land of rivers', lines: [
    { who: 'narrator', text: 'In the Bengal delta, the land was half water. Mangroves grew thick, and boats were the only roads.' },
    { who: 'yusuf', text: 'More boats! Now I feel at home.' },
  ] },
  { id: 'r8-mangrove', at: 7050, when: 'before', title: 'The mangroves', lines: [
    { who: 'salma', text: 'The mangrove roots are like a maze. The water ones love it here.' },
  ] },
  { id: 'r8-nurse', at: 7100, when: 'after', title: 'The nurse of the island clinic', lines: [
    { who: 'mitali', text: 'Thank goodness, a doctor! I’m Mitali, the island’s nurse. I’ve been looking after forty people with one first-aid box.' },
    { who: 'anjali', text: 'Mitali, you’ve done the work of ten. Come, the camp clinic is yours to run.' },
  ] },
  { id: 'r8-boat', at: 7200, when: 'before', title: 'The ferry', lines: [
    { who: 'yusuf', text: 'The old ferry still floats. Everyone on, and no running on deck!' },
  ] },
  { id: 'r8-market', at: 7333, when: 'before', title: 'The floating market', lines: [
    { who: 'mary', text: 'Rice, fish, sweets… a floating market! Clear it and we’ll eat like kings.' },
  ] },
  { id: 'r8-radio', at: 7500, when: 'before', title: 'Seeds are ready', lines: [
    { who: 'radio', text: '…the first seeds are dry and ready… Dr. Ishaan here… come before the snow closes the passes…' },
    { who: 'gurdeep', text: 'We’ll be there, doctor. Over.' },
  ] },
  { id: 'r8-tide', at: 7640, when: 'before', title: 'The king tide', lines: [
    { who: 'narrator', text: 'The biggest tide of the year flooded the islands. Everyone waded through water up to their knees.' },
  ] },
  { id: 'r8-tigers', at: 7700, when: 'after', title: 'Stripes in the trees', lines: [
    { who: 'child', text: 'I saw a tiger! A real one!' },
    { who: 'mitali', text: 'The tigers stay away from people and Khokhle alike. Let’s leave them in peace.' },
  ] },
  { id: 'r8-jute', at: 7750, when: 'before', title: 'The jute mill', lines: [
    { who: 'lakhan', text: 'The jute mill’s storehouse has rope for every boat in the delta.' },
  ] },
  { id: 'r8-island', at: 7900, when: 'before', title: 'The new island', lines: [
    { who: 'yusuf', text: 'A new island has risen from the river silt. A group is stuck on it.' },
  ] },
  { id: 'r8-finale', at: 8000, when: 'before', title: 'The river crossing', lines: [
    { who: 'narrator', text: 'At the widest crossing, the last Khokhle of the delta stand on the sand bars.' },
    { who: 'mitali', text: 'Win this, and I’ll bandage every scraped knee for free. Forever.' },
  ] },
  { id: 'r8-leave', at: 8000, when: 'after', title: 'North-east to Assam', lines: [
    { who: 'narrator', text: 'The delta was free. The ferries ran again from island to island.' },
    { who: 'anjali', text: 'Up the Brahmaputra now, to the tea gardens of Assam. The mountains are close.' },
  ] },
  // ---------------------------------------------------------------- region 9: Assam and the Brahmaputra
  { id: 'r9-tea', at: 8001, when: 'before', title: 'The tea gardens', lines: [
    { who: 'narrator', text: 'Rows of tea bushes covered the hills like green waves. The great Brahmaputra river shone below.' },
    { who: 'bhimanna', text: 'So much tea. Salma, we’ll never run out of chai again.' },
  ] },
  { id: 'r9-river', at: 8050, when: 'before', title: 'The great river', lines: [
    { who: 'yusuf', text: 'This river is so wide, I can’t see the other bank. Good thing I love boats now.' },
  ] },
  { id: 'r9-scout', at: 8100, when: 'after', title: 'The scout from the hills', lines: [
    { who: 'tenzin', text: 'I’m Tenzin. Dr. Ishaan sent me down from the mountains to guide you. I know every path from here to the herb valley.' },
    { who: 'anjali', text: 'You’ve come all this way for us?' },
    { who: 'tenzin', text: 'For everyone. The doctor says the herb only grows if many hands plant it.' },
  ] },
  { id: 'r9-factory', at: 8200, when: 'before', title: 'The tea factory', lines: [
    { who: 'lakhan', text: 'The tea factory’s dryers could dry seeds too. We need them working.' },
  ] },
  { id: 'r9-island', at: 8333, when: 'before', title: 'The river island', lines: [
    { who: 'elder', text: 'Families went to the big river island when it began. The water kept most Khokhle away.' },
    { who: 'mitali', text: 'Most. Not all. Let’s go.' },
  ] },
  { id: 'r9-radio', at: 8500, when: 'before', title: 'Nearly there', lines: [
    { who: 'radio', text: '…Tenzin tells me you are in Assam… the passes are open… we are waiting with the seeds…' },
    { who: 'gurdeep', text: 'Doctor, we are nearly there. Over.' },
  ] },
  { id: 'r9-rain', at: 8640, when: 'before', title: 'The wettest place', lines: [
    { who: 'narrator', text: 'It rained harder than anywhere they had been. The tea hills turned to streams.' },
  ] },
  { id: 'r9-bihu', at: 8700, when: 'after', title: 'A spring festival', lines: [
    { who: 'narrator', text: 'The rescued families danced and drummed for their spring festival. Even Lakhan danced, badly.' },
    { who: 'tenzin', text: 'In the mountains, we will need that kind of heart.' },
  ] },
  { id: 'r9-bamboo', at: 8750, when: 'before', title: 'The bamboo forest', lines: [
    { who: 'salma', text: 'So much bamboo. I can make a hundred traps here.' },
  ] },
  { id: 'r9-foothills', at: 8900, when: 'before', title: 'The foothills', lines: [
    { who: 'tenzin', text: 'From here, the road climbs. The air gets thin and cold. Keep your lanterns close.' },
  ] },
  { id: 'r9-finale', at: 9000, when: 'before', title: 'The last plain', lines: [
    { who: 'narrator', text: 'At the foot of the mountains, the last Khokhle of the river valley stand between the team and the passes.' },
    { who: 'tenzin', text: 'Beyond them, the mountains begin.' },
  ] },
  { id: 'r9-leave', at: 9000, when: 'after', title: 'Into the Himalaya', lines: [
    { who: 'narrator', text: 'Assam was free. The tea factory dried its first seeds, and the camp sent them to every region on the way.' },
    { who: 'anjali', text: 'Now, the Himalaya. The herb. The cure.' },
  ] },
  // ---------------------------------------------------------------- region 10: The Himalaya
  { id: 'r10-climb', at: 9001, when: 'before', title: 'Into the mountains', lines: [
    { who: 'narrator', text: 'The road climbed through pine forests into the clouds. Snow lay on the peaks, and the air was thin and cold.' },
    { who: 'tenzin', text: 'Walk slowly. The mountains reward patience.' },
    { who: 'bhimanna', text: 'My knees disagree.' },
  ] },
  { id: 'r10-snow', at: 9050, when: 'before', title: 'The first snow', lines: [
    { who: 'salma', text: 'Snow! It slows us down. It slows them down too, I hope.' },
    { who: 'tenzin', text: 'It slows everyone. Keep moving.' },
  ] },
  { id: 'r10-apples', at: 9100, when: 'after', title: 'The apple orchard village', lines: [
    { who: 'elder', text: 'You came all the way from the south? For us?' },
    { who: 'anjali', text: 'For everyone. And there’s a camp waiting, with a school, a kitchen and a nurse.' },
    { who: 'mitali', text: 'And hot water, if Lakhan has fixed the heater.' },
  ] },
  { id: 'r10-bridge', at: 9200, when: 'before', title: 'The rope bridge', lines: [
    { who: 'tenzin', text: 'The rope bridge is old but strong. One at a time.' },
  ] },
  { id: 'r10-pass', at: 9333, when: 'before', title: 'The pass', lines: [
    { who: 'narrator', text: 'At the top of the pass there was only wind and stone. Below lay a valley of terraced fields.' },
    { who: 'tenzin', text: 'Three more valleys. Then the herb.' },
  ] },
  { id: 'r10-ishaan', at: 9500, when: 'before', title: 'Dr. Ishaan', lines: [
    { who: 'radio', text: 'I can see your lanterns from the hill station! Come up, come up!' },
    { who: 'narrator', text: 'Dr. Ishaan was small and grey-haired, with soil on his hands. Behind him, a terrace glowed green.' },
    { who: 'anjali', text: 'Is that…' },
    { who: 'radio', text: 'Sanjeevani. The real thing. Come and see.' },
  ] },
  { id: 'r10-seeds', at: 9640, when: 'before', title: 'Seeds for every region', lines: [
    { who: 'anjali', text: 'Doctor, every region we passed has a seed bed waiting. Kamala’s children, Mary’s kitchen garden, Rupa’s step well…' },
    { who: 'radio', text: 'Then the cure will grow everywhere you’ve been. That is why it had to be you.' },
  ] },
  { id: 'r10-mist', at: 9700, when: 'after', title: 'Making the mist', lines: [
    { who: 'salma', text: 'If we dry the leaves and grind them fine, we can throw it like a cloud. Sanjeevani mist.' },
    { who: 'radio', text: 'Gently, and close by. It works best when the hollow ones are near.' },
  ] },
  { id: 'r10-storm', at: 9750, when: 'before', title: 'The blizzard', lines: [
    { who: 'tenzin', text: 'A blizzard is coming down the valley. We dig in, and we wait for it to pass.' },
  ] },
  { id: 'r10-carry', at: 9901, when: 'before', title: 'Carrying the cure', lines: [
    { who: 'narrator', text: 'The team packed the first Sanjeevani mist into clay pots. Two for each mission, and not a pinch wasted.' },
    { who: 'anjali', text: 'Use it on the Khokhle close by. Watch what happens.' },
    { who: 'narrator', text: 'New: in these missions, press Mist (or M) when Khokhle are close. They become people again and walk to safety.' },
  ] },
  { id: 'r10-first', at: 9950, when: 'after', title: 'The first one back', lines: [
    { who: 'narrator', text: 'A Khokhla stopped, blinked, and sat down in the snow. Then it spoke.' },
    { who: 'elder', text: 'Where… where am I? Is it still winter?' },
    { who: 'mitali', text: 'You’re safe. You’ve been away a long time. Come, have some chai.' },
  ] },
  { id: 'r10-finale', at: 10000, when: 'before', title: 'The great hollow one', lines: [
    { who: 'narrator', text: 'At the top of the valley, beside the last snowfield, stands Mahakhokhla: the great hollow one, taller than a house, and every Khokhla left in the mountains around it.' },
    { who: 'anjali', text: 'This is it. For everyone we met on the way.' },
    { who: 'bhimanna', text: 'For the blue door.' },
    { who: 'salma', text: 'For the lighthouse.' },
    { who: 'tenzin', text: 'For the seeds.' },
  ] },
  { id: 'r10-ending', at: 10000, when: 'after', title: 'Bharat reborn', lines: [
    { who: 'narrator', text: 'Mahakhokhla fell to its knees. Salma threw the last pot of mist, and when it cleared, an old man in a shepherd’s coat was sitting in the snow, rubbing his eyes.' },
    { who: 'narrator', text: 'That spring, the seed beds in every region flowered. One by one, the hollow ones came home: to Deccan Nagar, the villages, the delta, the backwaters, the hills, the desert, the fields, the islands and the tea gardens.' },
    { who: 'anjali', text: 'We didn’t save India alone. Every person we rescued helped save the next one.' },
    { who: 'bhimanna', text: 'Now, can we please go home and plant something?' },
    { who: 'narrator', text: 'The chai stalls opened again. And the story goes on, in every camp, in every person who came back.' },
  ] },
];

const KEY = 'sanj_story_seen';
export function seenScenes(): string[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
export function markScene(id: string) { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...seenScenes(), id])])); } catch { /* ignore */ } }
/** The scene to show before or after a mission (if there is one and it hasn't been seen, unless `again`). */
export function sceneFor(mission: number, when: 'before' | 'after', again = false): Scene | null {
  const seen = again ? [] : seenScenes();
  return SCENES.find((s) => s.at === mission && s.when === when && !seen.includes(s.id)) ?? null;
}
