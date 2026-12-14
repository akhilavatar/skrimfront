# SkrimChat — Cross-Module User Journeys

1. Login screen → accept Terms & Conditions → Pulse home (first screen after sign-in)
2. Profile (`/profile/:username`) → Follow → Message → Connect chat (`/chat/dm-…`)
3. Profile → Follow a private account → Follow request → owner approves in Settings → Privacy → Follow Requests → follower sees their content
4. Profile → Message (not mutual followers) → Message request → recipient accepts in Connect → Requests → chat opens
5. Profile → Call (voice/video) → call screen → hang up → back to chat
6. Profile → Block / Mute / Restrict / Close Friends → effect shows in Pulse, Sparks, Connect
7. Profile → Rate creator (stars) → rating shows on their profile and in their Identity stats
8. Discover → search person → Profile → Follow → their posts appear in Pulse "Following" tab
9. Discover → Suggested creators → Follow → Profile
10. Discover → Vibe (Trending / Rising / From Your People) → Vibes screen (`/vibes?id=`)
11. Discover → Worlds card → Worlds → World page (`/world/:id`)
12. Discover → Vyapora card (phone) → Vyapora (`/vyapora`)
13. Discover → Games → play a game → Leaderboard (`/games/leaderboard`)
14. Pulse post → Share → Send in Connect → pick contact → post card arrives in recipient's chat → tap card → post (`/post/:postId`)
15. Pulse post → Reshare (instant / quote) → appears in Identity → Reposts tab and in followers' feeds
16. Pulse post → Share as Spark → new Spark in Sparks tray
17. Pulse post → Save → Identity → Saved tab
18. Pulse post → Copy link → open link (`/post/:id`) → post pinned at top of Pulse
19. Pulse post → author name → Profile
20. Pulse post → #hashtag → Hashtag screen (`/hashtag/:tag`) → another post
21. Pulse post → tag @person → tagged person gets Signal notification → tap → post; post shows in their Identity → Tagged tab
22. Pulse post → "⋯" menu → Follow / Mute / Block / Report
23. Pulse → Promote post → Promote screen (`/promote`) → pay (Coins / UPI / card) → campaign in Creator dashboard
24. Spark (tray) → viewer → Reply → reply reaches creator → creator's Signal "replied to your Spark" → tap → Spark insights (`/spark/:id?insights=1`)
25. Spark viewer → Send in Connect → contact → Spark card in chat → tap → Spark (`/spark/:sparkId`)
26. Spark viewer → Add to Highlight → shows on Identity highlights and on Profile for visitors
27. Spark viewer → Report → report sheet
28. Spark → Close Friends only → only close friends (set in Profile / Settings) can see it
29. Vibes → Share → Send in Connect → contact → Vibe card in chat
30. Vibes → Reshare → followers' Vibes feed shows "🔁 X reshared"
31. Vibes → creator name → Profile → Follow
32. Vibes → comment / react → creator gets Signal notification → tap → the Vibe
33. Orbit → set up Orbit profile → nearby people → Say Hi (icebreaker) → other person's Signal → tap → Orbit requests (`/orbit?inbox=1`)
34. Orbit → icebreaker accepted → "Your matches" (`/orbit?matches=1`) → Message → reveal → 1:1 chat in Connect
35. Orbit → matched person → Follow (after reveal)
36. Orbit → Report / Block a nearby person → they disappear from both sides
37. Orbit → Love (`/orbit/love`) → date-of-birth check → Identity (if missing) → back to Love
38. Love → like → match → Signal notification → Matches → Chat (`/chat/dm-…`)
39. Love → match → The Experiment → reveal
40. Worlds (`/worlds`) → World page → Join (free) or Request to Join (private) → owner approves → member
41. Worlds → paid World → pay (Coins / UPI / card) → My Membership
42. World → Members tab → member → Profile → Message → Connect chat (DM)
43. World → Members tab → member → Follow
44. World → join request list → requester → Follow
45. World → announcement / event post → members get Signal notification → tap → World page
46. World → Voice room → Start / Join → speakers, raise hand → host ends room for everyone
47. World → Report World
48. Connect → New Chat → search anyone → mutual → chat opens / not mutual → message request
49. Connect → Add contact by username → chat → voice/video call
50. Connect → New group → group chat → group call (collab panel: polls, tasks, reactions)
51. Connect → group → Group Info (`/group/info`) → invite link → other person opens `/join/:token` → joins group
52. Connect → group → Group Info → Announcement / Poll → appears in group chat
53. Connect chat → Game Challenge → opponent accepts → game screen (Tic Tac Toe / Snakes & Ladders / Quiz Battle online, or Snake / Emoji Guess) → result posted back in chat
54. Connect chat → share contact card → recipient taps "View Profile" → Profile
55. Connect chat → share location → recipient taps "Open Map"
56. Connect chat → Vibe Story reply / reaction → arrives as chat message
57. Connect chat → header → peer Profile
58. Connect → Requests tab → accept → chat
59. Veil (`/veil`) → PIN → Invite contact → other person accepts invite → Veil chat on both sides
60. Veil → new message while Veil closed → Veil signal banner → open Veil
61. Veil → Remove from Veil → chat removed on both sides
62. Vyapora listing → Get best price (enquiry) → chat with seller in Connect
63. Vyapora listing → Call seller / Share listing link (`/vyapora?listing=<id>`) → open link → listing
64. Vyapora listing → seller name → Shop (`/vyapora?shop=<userId>`) → reviews
65. Vyapora → post a buyer request → seller sends quote → chat → accept quote
66. Vyapora → group buy → others join → reaches target → Signal notification
67. Vyapora → new enquiry → seller's Signal notification → tap → the chat
68. Signal (notifications) → new follower → Profile
69. Signal → new message → chat (`/chat/:id`)
70. Signal → follow request → approve / decline inline
71. Signal → message request → Connect → Requests tab
72. Signal → game challenge → chat
73. Signal → reaction / comment / mention → the post, Spark or Vibe
74. Signal → World announcement / event / join approved → World page
75. Signal → Orbit icebreaker / match → Orbit requests / matches
76. Signal → Love like / match / experiment → Love screen
77. Signal → Vyapora enquiry / quote / group buy → chat or Vyapora tab
78. Signal → calendar reminder → Social Calendar (`/calendar`)
79. Social Calendar → birthday → Spark Wish → chat opens with wish typed in (or message request)
80. Social Calendar → link a SkrimChat account → their Profile data shows on the reminder
81. Games → finish a game → coins → Coin Wallet (`/wallet`)
82. Games (Snake / Emoji Guess) → score → Leaderboard → player → Profile
83. Coin Wallet → buy coins (UPI / card) → spend in Promote / paid World / Vyapora
84. Identity (`/identity`) → Edit profile → visitor sees the change on Profile
85. Identity → Books (`/books`) → visitor opens `/books/:username`
86. Identity → Share profile / QR → other person scans → Profile
87. Identity → Creator dashboard (`/creator`) → Promote / Monetization (tips, subscriptions, tickets, premium)
88. Identity → Settings → Privacy (Close Friends, Blocked, Keyword filters, Hidden words) → effect in Pulse comments, feeds, Sparks
89. Identity → Settings → Devices & Sessions → remove a device → device stops receiving messages
90. Identity → Settings → Data retention → old content removed later
91. Identity → Settings → Personal details (date of birth) → Orbit age filter and Love unlock
92. Identity → Settings → Online status / Typing indicators off → others stop seeing them in Connect
93. Live stream (`/live`) → viewer requests to join → host approves → guest on stream; chat, polls, reactions
94. Shared link opened while logged out → login → lands on the shared item
