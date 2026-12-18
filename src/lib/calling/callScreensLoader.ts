/**
 * Improvement round 5 (CALL-I09): the two call screens are big, so they now
 * load the first time a call starts instead of with the app. Opening a chat
 * warms them up in the background, so a call from there still opens at once.
 */
export const loadAudioCallScreen = () => import("../../components/AudioCallScreen");
export const loadVideoCallScreen = () => import("../../components/VideoCallScreen");

let preloaded = false;
export function preloadCallScreens(): void {
  if (preloaded) return;
  preloaded = true;
  void loadAudioCallScreen().catch(() => { preloaded = false; });
  void loadVideoCallScreen().catch(() => { preloaded = false; });
}
