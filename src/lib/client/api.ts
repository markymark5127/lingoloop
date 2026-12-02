"use client";
import type { z } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type ApiInit = RequestInit & { json?: unknown };

/**
 * Called when a request comes back 401 (the session expired). `AuthRedirect` registers one that
 * sends the learner to the login page with the Next.js router.
 */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request(path: string, init?: ApiInit): Promise<Response> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(path, {
    ...rest,
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...rest.headers },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (!res.ok) {
    if (res.status === 401) onUnauthorized?.();
    const body: unknown = await res.json().catch(() => null);
    const message = body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return res;
}

/**
 * Call one of our API routes and parse the JSON response with `schema`. The return type is
 * inferred from the schema, so the response is checked at runtime instead of only asserted: a
 * route that drifts from what the page expects fails here, with a clear error, instead of
 * somewhere in the render.
 *
 *   const { items } = await api(`/api/content?kind=video`, VideoList);
 */
export async function api<S extends z.ZodType>(path: string, schema: S, init?: ApiInit): Promise<z.infer<S>> {
  const res = await request(path, init);
  const data: unknown = await res.json();
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error(`[api] unexpected response from ${path}`, parsed.error.issues);
    throw new ApiError(res.status, "Unexpected response from the server");
  }
  return parsed.data;
}

/** Call an API route for its effect only (saves, deletes): the response body is ignored. */
export async function apiSend(path: string, init?: ApiInit): Promise<void> {
  await request(path, init);
}
