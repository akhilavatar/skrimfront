/**
 * Vanik — the maps. Round 1 has the first Deccan plateau map: black-soil
 * country with cotton fields, jowar and handloom towns joined by cart roads,
 * and a river ferry. Neelgaon, Jowarwadi and Kalyani Haat stand on the
 * river. Every town is fictional.
 */
import type { Link, Town } from './sim';

export interface MapDef { id: string; region: number; towns: Town[]; links: Link[] }

const L = (id: number, a: number, b: number, cost: number, kind: Link['kind'] = 'cart'): Link => ({ id, a, b, kind, cost });

export const DECCAN_1: MapDef = {
  id: 'deccan-1',
  region: 1,
  towns: [
    { id: 0, name: 'tKapaspur', x: 2, y: 7, makes: ['kapas', 'jowar'], wants: { jowar: 2 } },
    { id: 1, name: 'tJowarwadi', x: 4.5, y: 8.5, makes: ['jowar'], wants: { kapas: 2, handloom: 1 }, river: true },
    { id: 2, name: 'tNeelgaon', x: 5, y: 5.5, makes: ['handloom', 'kapas'], wants: { jowar: 3, kapas: 2 }, river: true },
    { id: 3, name: 'tGhatpalli', x: 8, y: 6, makes: ['jowar'], wants: { handloom: 2, kapas: 3 } },
    { id: 4, name: 'tPattupeta', x: 7.5, y: 3, makes: ['handloom'], wants: { jowar: 3, kapas: 2 } },
    { id: 5, name: 'tBhimnagar', x: 3.5, y: 3, makes: ['kapas'], wants: { handloom: 2, jowar: 2 } },
    { id: 6, name: 'tSonapet', x: 1, y: 4, makes: ['jowar', 'handloom'], wants: { kapas: 3 } },
    { id: 7, name: 'tKalyaniHaat', x: 9.5, y: 8.5, makes: [], wants: { kapas: 3, jowar: 3, handloom: 2 }, river: true },
  ],
  links: [
    L(0, 0, 1, 20), L(1, 0, 2, 25), L(2, 1, 2, 20), L(3, 2, 3, 25), L(4, 2, 5, 20),
    L(5, 5, 6, 20), L(6, 0, 6, 25), L(7, 3, 4, 20), L(8, 4, 5, 30), L(9, 3, 7, 20),
    L(10, 1, 7, 35, 'boat'), L(11, 2, 4, 25),
  ],
};

export const MAPS: MapDef[] = [DECCAN_1];
