/**
 * Medium round 11 (SET-B06): keeps the settings that belong to the account
 * in step with the server.
 *
 *  - After sign-in, the server's values are put into the app (typing
 *    indicators, read receipts and their per-chat choices, Data Saver,
 *    Regional Boost, the screen-time timer, accessibility and chat themes).
 *    The first time an account syncs, what this phone already had is saved
 *    to the account instead, so nobody loses their choices.
 *  - After that, every change made here is sent to the server (a short
 *    pause first, so quick taps become one save).
 *  - Signing out already puts this phone's copies away under the account
 *    (accountLocalData.ts) and reloads, so the next person starts clean.
 *
 * Online status is synced by useOnlineStatus.ts (it also controls the
 * heartbeat).
 */
import { useSettingsStore, type FontScale, type ScreenTimerDuration, type ScreenTimerMode } from "../store/settingsStore";
import { useDataModeStore } from "../store/dataModeStore";
import { fetchAccountSettings, patchAccountSettings, type AccountPrefs, type AccountSettingsPatch } from "./accountSettingsApi";
import { getAllReadReceiptOverrides, replaceAllReadReceiptOverrides, READ_RECEIPT_OVERRIDES_CHANGED_EVENT } from "./readReceiptSettings";

export const CHAT_THEME_KEY_PREFIX = "chat_theme_";
export const CHAT_THEME_CHANGED_EVENT = "skrimchat_chat_theme_changed";

const FONT_SCALES: FontScale[] = ["small", "normal", "large", "xl"];
const TIMER_MODES: ScreenTimerMode[] = ["off", "reminder", "soft_lock", "hard_logout"];
const TIMER_DURATIONS: ScreenTimerDuration[] = [30, 60, 90, 120, 180, 240, 360, 480, 600, 720];

let applying = false;
let started = false;
let syncedFor: string | null = null;
let pending: AccountSettingsPatch = {};
let timer: ReturnType<typeof setTimeout> | null = null;

function readChatThemes(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(CHAT_THEME_KEY_PREFIX)) continue;
      const chatId = key.slice(CHAT_THEME_KEY_PREFIX.length);
      try {
        const v = JSON.parse(localStorage.getItem(key) || "{}");
        if (typeof v.themeId === "string" && v.themeId.length <= 36 && chatId.length <= 128) out[chatId] = `${v.themeId}|${v.energyOn === false ? 0 : 1}`;
      } catch { /* skip a broken entry */ }
    }
  } catch { /* storage unavailable */ }
  return out;
}

function writeChatThemes(themes: Record<string, string>): void {
  try {
    for (const [chatId, value] of Object.entries(themes)) {
      const [themeId, energy] = String(value).split("|");
      if (!themeId) continue;
      localStorage.setItem(`${CHAT_THEME_KEY_PREFIX}${chatId}`, JSON.stringify({ themeId, energyOn: energy !== "0" }));
    }
  } catch { /* storage unavailable */ }
}

/** Everything the account keeps, read from this phone. */
function localPrefs(): AccountPrefs {
  const s = useSettingsStore.getState();
  return {
    dataMode: useDataModeStore.getState().dataMode,
    regionalBoost: s.regionalBoostEnabled,
    screenTimer: s.screenTimerMode === "off" ? null : { mode: s.screenTimerMode, limitMinutes: s.screenTimerDuration },
    accessibility: { fontSize: s.fontScale, reduceMotion: s.reduceMotion, highContrast: s.highContrast },
    chatThemes: readChatThemes(),
    readReceiptOverrides: getAllReadReceiptOverrides(),
  };
}

function applyPrefs(p: AccountPrefs): void {
  const s = useSettingsStore.getState();
  if (typeof p.dataMode === "string" && p.dataMode !== useDataModeStore.getState().dataMode) useDataModeStore.getState().setDataMode(p.dataMode);
  if (typeof p.regionalBoost === "boolean" && p.regionalBoost !== s.regionalBoostEnabled) s.setRegionalBoost(p.regionalBoost);
  if (p.screenTimer === null) {
    if (s.screenTimerMode !== "off") s.setScreenTimerMode("off");
  } else if (p.screenTimer) {
    const mode = TIMER_MODES.includes(p.screenTimer.mode as ScreenTimerMode) ? (p.screenTimer.mode as ScreenTimerMode) : "off";
    const duration = TIMER_DURATIONS.includes(p.screenTimer.limitMinutes as ScreenTimerDuration) ? (p.screenTimer.limitMinutes as ScreenTimerDuration) : 60;
    if (duration !== s.screenTimerDuration) s.setScreenTimerDuration(duration);
    if (mode !== s.screenTimerMode) s.setScreenTimerMode(mode);
  }
  const a = p.accessibility;
  if (a) {
    if (a.fontSize && FONT_SCALES.includes(a.fontSize as FontScale) && a.fontSize !== s.fontScale) s.setFontScale(a.fontSize as FontScale);
    if (typeof a.reduceMotion === "boolean" && a.reduceMotion !== useSettingsStore.getState().reduceMotion) useSettingsStore.getState().setReduceMotion(a.reduceMotion);
    if (typeof a.highContrast === "boolean" && a.highContrast !== useSettingsStore.getState().highContrast) useSettingsStore.getState().setHighContrast(a.highContrast);
  }
  if (p.chatThemes) writeChatThemes(p.chatThemes);
  if (p.readReceiptOverrides) replaceAllReadReceiptOverrides(p.readReceiptOverrides);
}

function queue(patch: AccountSettingsPatch): void {
  if (applying || !syncedFor) return;
  pending = { ...pending, ...patch, prefs: patch.prefs || pending.prefs ? { ...pending.prefs, ...patch.prefs } : undefined };
  if (!pending.prefs) delete pending.prefs;
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 600);
}

async function flush(): Promise<void> {
  timer = null;
  const patch = pending;
  pending = {};
  if (Object.keys(patch).length === 0) return;
  try {
    await patchAccountSettings(patch);
  } catch (err) {
    // Kept on this phone; tried again with the next change or next sign-in.
    console.warn("Couldn't save your settings to your account yet", err);
  }
}

function startWatching(): void {
  if (started) return;
  started = true;
  useSettingsStore.subscribe((s, prev) => {
    const patch: AccountSettingsPatch = {};
    if (s.typingIndicatorsEnabled !== prev.typingIndicatorsEnabled) patch.showTyping = s.typingIndicatorsEnabled;
    if (s.readReceiptsEnabled !== prev.readReceiptsEnabled) patch.sendReadReceipts = s.readReceiptsEnabled;
    const prefs: AccountPrefs = {};
    if (s.regionalBoostEnabled !== prev.regionalBoostEnabled) prefs.regionalBoost = s.regionalBoostEnabled;
    if (s.screenTimerMode !== prev.screenTimerMode || s.screenTimerDuration !== prev.screenTimerDuration) {
      prefs.screenTimer = s.screenTimerMode === "off" ? null : { mode: s.screenTimerMode, limitMinutes: s.screenTimerDuration };
    }
    if (s.fontScale !== prev.fontScale || s.reduceMotion !== prev.reduceMotion || s.highContrast !== prev.highContrast) {
      prefs.accessibility = { fontSize: s.fontScale, reduceMotion: s.reduceMotion, highContrast: s.highContrast };
    }
    if (Object.keys(prefs).length) patch.prefs = prefs;
    if (Object.keys(patch).length) queue(patch);
  });
  useDataModeStore.subscribe((s, prev) => {
    if (s.dataMode !== prev.dataMode) queue({ prefs: { dataMode: s.dataMode } });
  });
  window.addEventListener(READ_RECEIPT_OVERRIDES_CHANGED_EVENT, () => queue({ prefs: { readReceiptOverrides: getAllReadReceiptOverrides() } }));
  window.addEventListener(CHAT_THEME_CHANGED_EVENT, () => queue({ prefs: { chatThemes: readChatThemes() } }));
}

/** Call once a signed-in account is known. Safe to call again; it syncs once per account. */
export async function syncAccountSettings(userId: string): Promise<void> {
  if (!userId || syncedFor === userId) return;
  startWatching();
  const server = await fetchAccountSettings();
  applying = true;
  try {
    const s = useSettingsStore.getState();
    const hasPrefs = Object.keys(server.prefs || {}).some((k) => k !== "retentionSetupDone");
    if (hasPrefs) {
      if (server.showTyping !== s.typingIndicatorsEnabled) s.setTypingIndicatorsEnabled(server.showTyping);
      if (server.sendReadReceipts !== useSettingsStore.getState().readReceiptsEnabled) useSettingsStore.getState().setReadReceiptsEnabled(server.sendReadReceipts);
      applyPrefs(server.prefs);
    }
    syncedFor = userId;
    if (!hasPrefs) {
      // First sync for this account: keep what this phone already had.
      await patchAccountSettings({ showTyping: s.typingIndicatorsEnabled, sendReadReceipts: s.readReceiptsEnabled, prefs: localPrefs() }).catch((err) =>
        console.warn("Couldn't save your settings to your account yet", err),
      );
    }
  } finally {
    applying = false;
  }
}
