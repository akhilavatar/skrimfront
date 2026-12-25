/**
 * Gaganyaan Docking — short real-science notes that open as you dock (why
 * docking is slow, what an orbit is …). Every note is a DRAFT until someone
 * who knows spaceflight checks it. The server setting SPACE_NOTES_CHECKED
 * lists the checked note ids (shared with Chandrayaan Rover Run); on the
 * live site an unchecked note does not show at all. On test servers
 * (SPACE_NOTES_SHOW_DRAFTS) drafts show, marked "Draft". Text is English for
 * now; it is translated once checked.
 */
export interface SciNote { id: string; mission: number; at: number; title: string; text: string }
const N = (id: string, mission: number, at: number, title: string, text: string): SciNote => ({ id: `dock_${id}`, mission, at, title, text });

export const SCIENCE: SciNote[] = [
  N('slow', 1, 1, 'Why docking is slow', 'Two spacecraft that touch too fast can be damaged, so real dockings end very slowly, a few centimetres a second, and the last metres can take minutes.'),
  N('drift', 1, 50, 'Things keep moving', 'In space there is almost no air to slow you down. Once a capsule is moving, it keeps moving at the same speed until a thruster pushes it the other way.'),
  N('orbit', 2, 1, 'What an orbit is', 'A station in orbit is falling all the time, but it moves sideways so fast that it keeps missing the Earth. That is why the crew float: they are falling together with the station.'),
  N('fast', 2, 50, 'How fast a station goes', 'A station in low orbit goes round the Earth in about an hour and a half, at close to 8 km every second. Up close, though, the capsule and the station move almost together, so the docking itself is slow.'),
  N('drift2', 3, 1, 'Stopping a drift', 'To stop a drift you push the opposite way for about as long as the drift was pushed. Push too long, and you drift the other way.'),
  N('turn', 4, 1, 'A turning target', 'A station can slowly turn as it orbits. Pilots match its movement first, so that the port seems still, and only then come in.'),
  N('night', 5, 1, 'Sixteen sunrises a day', 'In low orbit a station goes round the Earth about 16 times a day, so the crew sees a sunrise and a sunset roughly every 45 minutes. Docking in the dark uses lights, cameras and distance sensors.'),
  N('keepout', 6, 1, 'A safe distance', 'Real stations have a safe zone around them. A visiting spacecraft waits outside it, lines up, and only then is cleared to come straight in.'),
  N('fuel', 7, 1, 'Every push costs fuel', 'A spacecraft carries only so much fuel, and every push uses some. Good pilots make short, gentle pushes and let the craft glide in between.'),
  N('weak', 8, 1, 'When a thruster is weak', 'Spacecraft carry more thrusters than they need, so that if one is weak, others can do its work. A weak side just means pushing a little longer.'),
  N('ports', 9, 1, 'Many ports', 'Large stations have several docking ports, so that different visiting ships can stay at the same time.'),
  N('sound', 10, 1, 'No sound in space', 'Sound needs air to travel. Outside the capsule there is no sound at all; the crew only hear the thrusters as soft thumps through the capsule itself.'),
];

export const scienceAt = (mission: number, local: number) => SCIENCE.find((x) => x.mission === mission && x.at === local) ?? null;
