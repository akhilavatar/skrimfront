/**
 * India Unbound — the help lines the game shows, in one place (round 22), so
 * they can be checked and changed in one spot. Checked against the official
 * sites in the plan; check them again before launch.
 * - Childline 1098: free, all day, for any child who needs help in India.
 * - National Cyber Crime Helpline 1930, and cybercrime.gov.in to report online.
 */
export const HELPLINES = {
  childline: { number: '1098', key: 'helplineChild' },
  cyber: { number: '1930', site: 'cybercrime.gov.in', key: 'helplineCyber' },
} as const;
export type Helpline = keyof typeof HELPLINES;
/** The text key for a case's help line card. */
export const helplineKey = (h: Helpline) => HELPLINES[h].key;
