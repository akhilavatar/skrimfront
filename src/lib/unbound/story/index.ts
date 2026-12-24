/** India Unbound — every district's story missions, in district order. */
import type { StorySpec } from './build';
import { HAFTA } from './hafta';
import { FRAUD } from './fraud';
import { GAADI } from './gaadi';
import { DAWA } from './dawa';
import { ZAMEEN } from './zameen';

export const STORIES: StorySpec[][] = [HAFTA, FRAUD, GAADI, DAWA, ZAMEEN];
