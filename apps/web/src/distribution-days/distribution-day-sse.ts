import {
  distributionDayLiveEventSchema,
  type DistributionDayLiveEvent,
} from '@giving-day/shared';
import { getAccessToken } from '../auth/access-token';
import { refreshAccessTokenFromCookie, resolveApiUrl } from '../api/mutator';

export type DaySseConnectionState = 'connecting' | 'live' | 'reconnecting';

export interface SubscribeDistributionDayEventsOptions {
  dayId: string;
  onEvent: (event: DistributionDayLiveEvent) => void;
  onStateChange?: (state: DaySseConnectionState) => void;
  /**
   * Invoked when the stream drops so callers can fall back to REST refresh.
   */
  onDisconnect?: () => void;
  signal?: AbortSignal;
}

const SSE_FRAME_BOUNDARY = /\r?\n\r?\n/;
const SSE_LINE_BOUNDARY = /\r?\n/;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function parseSseChunk(
  chunk: string,
  onEvent: (event: DistributionDayLiveEvent) => void
): void {
  const blocks = chunk.split(SSE_FRAME_BOUNDARY);
  for (const block of blocks) {
    if (block.trim().length === 0) {
      continue;
    }

    let eventType = 'message';
    const dataLines: string[] = [];
    for (const rawLine of block.split(SSE_LINE_BOUNDARY)) {
      const line = rawLine.replace(/\r$/, '');
      if (line.startsWith('event:')) {
        eventType = line.slice('event:'.length).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice('data:'.length).trim());
      }
    }

    if (dataLines.length === 0) {
      continue;
    }

    try {
      const parsed: unknown = JSON.parse(dataLines.join('\n'));
      const event = distributionDayLiveEventSchema.safeParse(
        typeof parsed === 'object' &&
          parsed !== null &&
          !('type' in parsed) &&
          eventType !== 'message'
          ? { ...(parsed as Record<string, unknown>), type: eventType }
          : parsed
      );
      if (event.success) {
        onEvent(event.data);
      }
    } catch {
      // Ignore malformed frames; keep the stream open.
    }
  }
}

async function readEventStream(
  response: Response,
  onEvent: (event: DistributionDayLiveEvent) => void,
  signal: AbortSignal
): Promise<void> {
  if (response.body === null) {
    throw new Error('SSE response has no body');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(SSE_FRAME_BOUNDARY);
      buffer = parts.pop() ?? '';
      for (const part of parts) {
        parseSseChunk(`${part}\n\n`, onEvent);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function isTerminalSseStatus(status: number): boolean {
  return status === 403 || status === 404;
}

async function fetchSseResponse(
  dayId: string,
  accessToken: string,
  signal: AbortSignal
): Promise<Response> {
  return fetch(resolveApiUrl(`/api/events/distribution-day/${dayId}`), {
    method: 'GET',
    headers: {
      Accept: 'text/event-stream',
      Authorization: `Bearer ${accessToken}`,
    },
    credentials: 'include',
    signal,
  });
}

/**
 * Opens a city-authorized SSE stream for one distribution day using fetch so
 * the in-memory access token can be sent as an Authorization bearer header
 * (ADR 0005). Reconnects with backoff; callers keep REST as the source of truth.
 */
export async function subscribeDistributionDayEvents(
  options: SubscribeDistributionDayEventsOptions
): Promise<void> {
  const signal = options.signal ?? new AbortController().signal;
  let attempt = 0;
  let state: DaySseConnectionState = 'connecting';

  const setState = (next: DaySseConnectionState): void => {
    if (state === next) {
      return;
    }
    state = next;
    options.onStateChange?.(next);
  };

  setState('connecting');

  while (!signal.aborted) {
    try {
      let accessToken = getAccessToken();
      if (accessToken === null) {
        accessToken = await refreshAccessTokenFromCookie();
      }
      if (accessToken === null) {
        throw new Error('Missing access token for SSE');
      }

      let response = await fetchSseResponse(options.dayId, accessToken, signal);

      // Cap immediate 401 refresh retries to once per connection attempt so a
      // repeated 401 cannot spin in a tight infinite loop.
      if (response.status === 401) {
        const refreshed = await refreshAccessTokenFromCookie();
        if (refreshed === null) {
          throw new Error('SSE unauthorized');
        }
        response = await fetchSseResponse(options.dayId, refreshed, signal);
        if (response.status === 401) {
          throw new Error('SSE unauthorized');
        }
      }

      if (isTerminalSseStatus(response.status)) {
        options.onDisconnect?.();
        return;
      }

      if (!response.ok) {
        throw new Error(`SSE HTTP ${response.status}`);
      }

      attempt = 0;
      setState('live');
      await readEventStream(response, options.onEvent, signal);
      if (signal.aborted) {
        return;
      }
      options.onDisconnect?.();
    } catch (error) {
      if (signal.aborted) {
        return;
      }
      options.onDisconnect?.();
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      if (
        error instanceof Error &&
        (error.message === 'SSE unauthorized' ||
          error.message === 'Missing access token for SSE')
      ) {
        // Auth failure after the capped refresh — stop reconnecting.
        return;
      }
    }

    attempt += 1;
    setState('reconnecting');
    const delayMs = Math.min(10_000, 500 * 2 ** Math.min(attempt, 4));
    try {
      await sleep(delayMs, signal);
    } catch {
      return;
    }
  }
}
