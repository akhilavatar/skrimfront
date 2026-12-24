/**
 * Sanjeevani — story scenes. Short scenes before or after some missions tell
 * the journey from Deccan Nagar to the Himalaya, where the Sanjeevani herb
 * may still grow. Everything here is made up: the illness (the "hollowing"),
 * the herb's power and the cure. No real disease, medicine or vaccine is
 * named, there is no modern politics, and no group of people is blamed.
 * The story ends on hope. Region 1's scenes are here; each later round adds
 * its region's scenes.
 */
export type Speaker = 'anjali' | 'bhimanna' | 'salma' | 'radio' | 'child' | 'elder' | 'narrator';
export const SPEAKER_EMOJI: Record<Speaker, string> = { anjali: '🩺', bhimanna: '🌾', salma: '🔧', radio: '📻', child: '🧒', elder: '👵', narrator: '🌿' };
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
];

const KEY = 'sanj_story_seen';
export function seenScenes(): string[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
export function markScene(id: string) { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...seenScenes(), id])])); } catch { /* ignore */ } }
/** The scene to show before or after a mission (if there is one and it hasn't been seen, unless `again`). */
export function sceneFor(mission: number, when: 'before' | 'after', again = false): Scene | null {
  const seen = again ? [] : seenScenes();
  return SCENES.find((s) => s.at === mission && s.when === when && !seen.includes(s.id)) ?? null;
}
