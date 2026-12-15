/**
 * src/lib/streaming/streamApi.ts
 *
 * REST client for skrimchat-signaling's Signaling Phase 4 endpoints
 * (src/streamRegistry.ts). Every route requires a real Cognito JWT
 * (`Authorization: Bearer <token>`) — this module doesn't know how your
 * app obtains one; call `configureStreamApiAuthHeader` with a function
 * that returns the current bearer header, same pattern as the E2 session
 * module's `configureBundleFetchHeaders`.
 *
 * Visibility enforcement note: `authorizedCreatorIds` in `listStreams`
 * must be resolved by the APP (follows/subscriptions/community
 * membership) — this service has no social-graph of its own (see
 * streamSchemas.ts's doc comment server-side). Pass whatever creator ids
 * the current user is authorized to see non-public streams from.
 */

import type { CreateStreamInput, ListStreamsParams, StreamSummary } from "./types.js";
import { getSignalingHttpUrl } from "../getSignalingUrl";

let baseUrl = "";
let authHeaderProvider: () => Record<string, string> = () => ({});

export function configureStreamApiBaseUrl(url: string): void {
  baseUrl = url;
}

export function configureStreamApiAuthHeader(provider: () => Record<string, string>): void {
  authHeaderProvider = provider;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!baseUrl) baseUrl = getSignalingHttpUrl();
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...authHeaderProvider(),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = (await response.json().catch(() => undefined)) as { success?: boolean; error?: string } | undefined;
  if (!response.ok || !json?.success) {
    // Never show the raw address or status code to people.
    throw new Error(json?.error ?? "Couldn't reach the live server. Please try again.");
  }
  return json as T;
}

export async function createStream(input: CreateStreamInput): Promise<StreamSummary> {
  const result = await request<{ stream: StreamSummary }>("POST", "/streams", input);
  return result.stream;
}

export async function startStream(roomId: string): Promise<StreamSummary> {
  const result = await request<{ stream: StreamSummary }>("POST", `/streams/${encodeURIComponent(roomId)}/start`, {});
  return result.stream;
}

export async function pauseStream(roomId: string): Promise<StreamSummary> {
  const result = await request<{ stream: StreamSummary }>("POST", `/streams/${encodeURIComponent(roomId)}/pause`, {});
  return result.stream;
}

export async function resumeStream(roomId: string): Promise<StreamSummary> {
  const result = await request<{ stream: StreamSummary }>("POST", `/streams/${encodeURIComponent(roomId)}/resume`, {});
  return result.stream;
}

export async function endStream(roomId: string): Promise<StreamSummary> {
  const result = await request<{ stream: StreamSummary }>("POST", `/streams/${encodeURIComponent(roomId)}/end`, {});
  return result.stream;
}

export async function listStreams(params: ListStreamsParams = {}): Promise<{ streams: StreamSummary[]; total: number }> {
  const query = new URLSearchParams();
  if (params.category) query.set("category", params.category);
  if (params.status) query.set("status", params.status);
  if (params.sort) query.set("sort", params.sort);
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("pageSize", String(params.pageSize));
  if (params.authorizedCreatorIds?.length) query.set("authorizedCreatorIds", params.authorizedCreatorIds.join(","));

  return request("GET", `/streams?${query.toString()}`);
}

export async function inviteCoHost(roomId: string, userId: string): Promise<void> {
  await request("POST", `/streams/${encodeURIComponent(roomId)}/co-hosts/invite`, { userId });
}

export async function acceptCoHostInvite(roomId: string): Promise<void> {
  await request("POST", `/streams/${encodeURIComponent(roomId)}/co-hosts/accept`, {});
}

export async function transferPrimaryHost(roomId: string, newPrimaryHostUserId: string): Promise<void> {
  await request("POST", `/streams/${encodeURIComponent(roomId)}/host-transfer`, { newPrimaryHostUserId });
}

export async function removeCoHost(roomId: string, userId: string): Promise<void> {
  await request("DELETE", `/streams/${encodeURIComponent(roomId)}/hosts/${encodeURIComponent(userId)}`);
}
