/** Bharat 2047 City Builder — where your free city is saved: on this phone, and on the server as the city_free save (level 1). */
import { levelSave } from '../levelSave';

export const freeSave = levelSave<string>('city_free', 'city_free_v1');
