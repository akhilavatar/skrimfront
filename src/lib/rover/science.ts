/**
 * Chandrayaan Rover Run — short real Moon-science notes that open before
 * some drives (why rovers drive slowly, why ice hides near the south pole
 * …). Every note is a DRAFT until someone who knows space science checks
 * it. The server setting SPACE_NOTES_CHECKED lists the checked note ids
 * (shared with Gaganyaan Docking); on the live site an unchecked note does
 * not show at all. On test servers (SPACE_NOTES_SHOW_DRAFTS) drafts show,
 * marked "Draft". Text is English for now; it is translated once checked.
 */
export interface SciNote { id: string; region: number; at: number; title: string; text: string }
const N = (id: string, region: number, at: number, title: string, text: string): SciNote => ({ id: `rover_${id}`, region, at, title, text });

export const SCIENCE: SciNote[] = [
  N('slow', 1, 1, 'Why Moon rovers drive slowly', 'A rover far from home cannot be fixed if it gets stuck, and every move is planned with care. Real Moon rovers drive at walking pace or slower, often a few centimetres a second.'),
  N('delay', 1, 50, 'A message takes time', 'Radio signals travel at the speed of light, but the Moon is about 384,000 km away, so a message from Earth takes a little over a second to arrive, and the answer another second to come back.'),
  N('craters', 2, 1, 'Why craters last so long', 'Craters are made by rocks from space hitting the Moon. With no air, wind or rain to wear them down, many craters stay sharp for millions or even billions of years.'),
  N('wheels', 3, 1, 'Why six wheels', 'Many rovers have six wheels on hinged frames, so that when one wheel climbs a rock the others stay on the ground and the rover keeps its balance.'),
  N('gravity', 4, 1, 'One-sixth gravity', 'Things on the Moon weigh about one-sixth of what they weigh on Earth. A rover is lighter there, but it also grips the ground less, so slopes need care.'),
  N('ice', 5, 1, 'Ice in the shadows', 'Near the Moon\'s poles the Sun stays low, and the floors of some deep craters never see sunlight. They can be colder than minus 200 °C, cold enough to keep water ice for a very long time.'),
  N('shadows', 6, 1, 'Long shadows at the pole', 'Near the south pole the Sun always skims the horizon, so even small rocks cast long shadows, and a rover can pass from bright light to deep cold in a few metres.'),
  N('night', 7, 1, 'A Moon day is long', 'From one sunrise to the next takes about 29 and a half Earth days on the Moon, so a place gets roughly two weeks of light and then two weeks of night. Solar-powered rovers must rest through the cold night.'),
  N('dust', 8, 1, 'Moon dust', 'Moon soil is fine, sharp dust made by billions of years of tiny impacts. With no air to hold it up, dust kicked by a wheel flies in a neat arc and falls straight back down.'),
  N('tracks', 8, 50, 'Tracks that stay', 'There is no wind on the Moon, so wheel tracks and footprints are not blown away. They can stay for a very long time, until new tiny impacts slowly blur them.'),
  N('heat', 9, 1, 'Hot and cold', 'With no air to spread heat around, sunlit ground on the Moon can get hotter than boiling water near the equator, and the same ground at night falls to well below minus 150 °C.'),
  N('earth', 10, 1, 'The Earth stays put', 'The Moon always shows the same face to the Earth, so from the near side the Earth hangs in about the same place in the sky. Near the south pole it sits low, close to the horizon.'),
];

export const scienceAt = (region: number, local: number) => SCIENCE.find((x) => x.region === region && x.at === local) ?? null;
