// public/sw.js
//
// Real Web Push service worker. Registered unconditionally at app load from
// src/main.tsx ('/sw.js') — that registration already existed before this
// pass; what was missing was ever actually calling
// registration.pushManager.subscribe() anywhere (src/store/signalStore.ts's
// requestPushPermission was a literal no-op stub) and a deep-link mapping
// for notificationclick (the old handler read a bare notification.data.url
// that nothing ever set for a REAL push, since the backend's payload has no
// such field — see below).
//
// Push payload shape is fixed by skrimchat-signaling's
// src/services/pushSubscriptionsService.ts's deliverWebPush — confirmed by
// reading that file directly, it always sends exactly:
//   { title, body, data: { type, notificationId, contentType, contentId } }
// No icon/image/badge/tag/actions fields are ever sent by this backend, and
// no `metadata` travels with the push (only the bare row's
// contentType/contentId) — this worker fills in safe local defaults for the
// display fields and derives a best-effort deep link from what's actually
// available.

const FALLBACK_ICON = '/favicon.svg';

/**
 * Maps a pushed notification's {type, contentType, contentId} onto this
 * app's real routes, mirroring SignalScreen.tsx's own in-app tap-routing as
 * closely as the push payload allows. The push payload never carries
 * `metadata` (deliverWebPush only ever sends contentType/contentId, not the
 * full notification row) — so a few in-app routes this worker cannot
 * reconstruct fall back to the Signal tab rather than guessing:
 *   - new_follower: no actor identity travels in the payload (only a bare
 *     notificationId) — the in-app route needs a resolved display-name
 *     slug this worker has no way to produce.
 *   - world_event / world_announcement: contentId is the WORLD POST's id,
 *     not the worldId (worldId only lives in metadata, which isn't sent) —
 *     and this app has no /world/:id/post/:postId route to reach a specific
 *     post inside a World anyway, so there is nowhere more precise to send
 *     this even with the id.
 * spark_reshare / vibe_reshare are a partial case: the payload's
 * contentType/contentId point at the ORIGINAL reshared content (the newly
 * created Spark/Vibe id only exists in metadata.newSparkId/newVibeId,
 * which isn't sent) — this deep-links to the original instead, a real,
 * valid destination, just not the identical one the in-app tap uses.
 */
function resolveDeepLinkPath(data) {
  const type = data && data.type;
  const contentType = data && data.contentType;
  const contentId = data && data.contentId;

  const routeForOriginalContent = () => {
    if (!contentId) return null;
    if (contentType === 'vibe') return `/vibes?id=${encodeURIComponent(contentId)}`;
    if (contentType === 'spark') return `/spark/${encodeURIComponent(contentId)}`;
    if (contentType === 'pulse_post') return `/post/${encodeURIComponent(contentId)}`;
    return null;
  };

  switch (type) {
    case 'reaction':
    case 'comment':
    case 'repost':
    case 'quote_repost':
    case 'spark_reshare':
    case 'vibe_reshare':
      return routeForOriginalContent() || '/signal';
    case 'spark_collab_accepted':
      return contentId ? `/spark/${encodeURIComponent(contentId)}` : '/signal';
    case 'world_join_approved':
      // contentType is "world" / contentId is the worldId for this one type
      // specifically (confirmed by reading worldsService.ts's respondToJoinRequest
      // directly) — unlike world_event/world_announcement above.
      return contentId ? `/world/${encodeURIComponent(contentId)}` : '/signal';
    case 'new_message':
      // contentId is the real conversationId (contentType "conversation").
      return contentId ? `/chat/${encodeURIComponent(contentId)}` : '/signal';
    case 'jyotish_daily':
      // Jyotish Mitra round 9: the daily horoscope opens the horoscope screen.
      return '/jyotish/horoscope';
    case 'quiet':
      // Connect & Veil round 3: the quiet "Skrim" push (Veil, app closed).
      // Opens the home screen so nothing about Veil shows.
      return '/';
    case 'calendar_reminder':
      // No per-event deep link exists anywhere in this app — lands on the
      // whole Social Calendar screen.
      return '/calendar';
    case 'new_follower':
    case 'world_event':
    case 'world_announcement':
    default:
      return '/signal';
  }
}

self.addEventListener('push', function (event) {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch (e) {
    return;
  }

  const data = payload.data || {};
  const path = resolveDeepLinkPath(data);

  event.waitUntil(
    self.registration.showNotification(payload.title || 'SkrimChat', {
      body: payload.body || '',
      icon: payload.icon || FALLBACK_ICON,
      image: payload.image,
      badge: payload.badge || FALLBACK_ICON,
      tag: payload.tag || data.notificationId,
      data: { ...data, path },
      actions: payload.actions,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification.data || {};

  // Improvement round 5 (CALL-I02): the incoming-call notification. Accept,
  // Decline or a tap on the body goes back to the open app, which answers.
  if (notifData.kind === 'incoming-call') {
    const action = event.action === 'accept' || event.action === 'decline' ? event.action : 'open';
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
        for (const windowClient of clientsArr) {
          if ('focus' in windowClient) windowClient.focus();
          windowClient.postMessage({ type: 'CALL_ACTION', action });
          return;
        }
      })
    );
    return;
  }

  if (event.action === 'remind_later') {
    // Send message to clients to schedule next reminder
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then((clientsArr) => {
        clientsArr.forEach((client) => {
          client.postMessage({ type: 'REMIND_LATER' });
        });
      })
    );
    return;
  }

  // Backward-compatible: an older/local caller (e.g. a future non-push
  // caller of showNotification) may still set `data.url` directly instead
  // of going through resolveDeepLinkPath's `path`.
  const targetPath = notifData.path || notifData.url || '/signal';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
      for (const windowClient of clientsArr) {
        if ('focus' in windowClient) {
          windowClient.focus();
          // The app (src/main.tsx) listens for this and calls its own
          // React Router navigate() via window.__skrimNavigate — a real,
          // client-side route change rather than a full reload.
          windowClient.postMessage({ type: 'PUSH_NAVIGATE', path: targetPath });
          return;
        }
      }
      // No window currently open — a fresh page load already lands on the
      // right screen via React Router's own URL-based routing.
      if (clients.openWindow) {
        return clients.openWindow(targetPath);
      }
    })
  );
});
