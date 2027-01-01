/**
 * The Spicy deck for Truth or Dare's "Together" mode (one phone, 18+ only).
 * The other packs (Fun, Friends, Family, Couples) come from the main prompt
 * bank (lib/truthdare/bank). Jan 2027: the old Friendly, Bollywood and
 * Cricket decks were dropped when Classic and levels became one page.
 */
export type ContentPack = {
  id: string;
  label: string;
  emoji: string;
  isSpicy?: boolean;
  truths: string[];
  dares: string[];
};

export const SPICY_DECK: ContentPack = {
  id: "spicy",
  label: "🌶️ Spicy",
  emoji: "🌶️",
  isSpicy: true,
  truths: [
    "Who in this room do you think is the best looking?",
    "What is your biggest turn-on?",
    "Have you ever sent a risky text to the wrong person? If so, what did it say?",
    "What's your wildest, most adventurous fantasy?",
    "Tell us a juicy secret about your most recent romantic date.",
    "What is the most scandalous rumor you've ever heard about yourself or someone in this room?",
    "Have you ever lied about your age, relationship status, or job to impress a crush?",
    "Who was your most memorable first kiss, and where did it happen?",
    "What is your biggest regret about a past relationship?",
    "Have you ever had a crush on a friend's sibling or partner?",
    "What is a secret about yourself that you've never shared with anyone in this room?",
    "What is the first thing you look for in a potential partner?"
  ],
  dares: [
    "Kiss the cheek of the person to your left.",
    "Send a flirty text to the 5th contact on your phone list.",
    "Let another player sit on your lap for the next round of this game.",
    "Show the group the last three photos in your camera roll.",
    "Maintain intense eye contact with the person across from you for 30 seconds without laughing.",
    "Give a warm, dramatic 10-second hug to the person of your choice.",
    "Whisper a secret about yourself in the ear of the player on your right.",
    "Do a slow, dramatic model walk across the room.",
    "Serenade the person across from you with a love song for 30 seconds.",
    "Let the player to your right send a text of their choice to any contact in your phone.",
    "Let the group style your hair in any way they want, and keep it that way for the rest of the game.",
    "Speak in a seductive whisper for the next two rounds of the game."
  ]
};
