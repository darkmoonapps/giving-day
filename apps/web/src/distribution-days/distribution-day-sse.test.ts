import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken, clearAccessToken } from '../auth/access-token';
import * as mutator from '../api/mutator';
import { subscribeDistributionDayEvents } from './distribution-day-sse';

const DAY_ID = '33333333-3333-4333-8333-333333333333';
const CITY_ID = '11111111-1111-4111-8111-111111111111';

function sseFrame(type: string, data: unknown, eol = '\n'): string {
  return `event:${type}${eol}data:${JSON.stringify(data)}${eol}${eol}`;
}

function emptyStreamResponse(status: number): Response {
  return new Response(new ReadableStream({ start: (c) => c.close() }), {
    status,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('subscribeDistributionDayEvents', () => {
  beforeEach(() => {
    setAccessToken('test-access-token');
  });

  afterEach(() => {
    clearAccessToken();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('parses SSE frames and notifies onEvent', async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            sseFrame('volunteer-confirmed', {
              type: 'volunteer-confirmed',
              dayId: DAY_ID,
              cityId: CITY_ID,
              at: '2026-10-29T10:00:00.000Z',
            })
          )
        );
        controller.close();
      },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        })
      )
    );

    const onEvent = vi.fn();
    const controller = new AbortController();

    const done = subscribeDistributionDayEvents({
      dayId: DAY_ID,
      onEvent,
      signal: controller.signal,
    });

    await vi.waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith({
        type: 'volunteer-confirmed',
        dayId: DAY_ID,
        cityId: CITY_ID,
        at: '2026-10-29T10:00:00.000Z',
      });
    });

    controller.abort();
    await done;
  });

  it('parses CRLF-delimited SSE frames', async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            sseFrame(
              'volunteer-confirmed',
              {
                type: 'volunteer-confirmed',
                dayId: DAY_ID,
                cityId: CITY_ID,
                at: '2026-10-29T10:00:00.000Z',
              },
              '\r\n'
            )
          )
        );
        controller.close();
      },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        })
      )
    );

    const onEvent = vi.fn();
    const controller = new AbortController();

    const done = subscribeDistributionDayEvents({
      dayId: DAY_ID,
      onEvent,
      signal: controller.signal,
    });

    await vi.waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith({
        type: 'volunteer-confirmed',
        dayId: DAY_ID,
        cityId: CITY_ID,
        at: '2026-10-29T10:00:00.000Z',
      });
    });

    controller.abort();
    await done;
  });

  it('sends the bearer access token on the SSE request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(emptyStreamResponse(200));
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    const done = subscribeDistributionDayEvents({
      dayId: DAY_ID,
      onEvent: vi.fn(),
      signal: controller.signal,
    });

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBe('Bearer test-access-token');
    expect(headers.get('Accept')).toBe('text/event-stream');
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      `/api/events/distribution-day/${DAY_ID}`
    );

    controller.abort();
    await done;
  });

  it('refreshes at most once on 401 then stops instead of tight-looping', async () => {
    const refresh = vi
      .spyOn(mutator, 'refreshAccessTokenFromCookie')
      .mockResolvedValue('refreshed-access-token');
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    const onDisconnect = vi.fn();
    const controller = new AbortController();
    const done = subscribeDistributionDayEvents({
      dayId: DAY_ID,
      onEvent: vi.fn(),
      onDisconnect,
      signal: controller.signal,
    });

    await done;

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onDisconnect).toHaveBeenCalledTimes(1);

    controller.abort();
  });

  it('does not reconnect on 403', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);

    const onDisconnect = vi.fn();
    const onStateChange = vi.fn();
    const controller = new AbortController();
    const done = subscribeDistributionDayEvents({
      dayId: DAY_ID,
      onEvent: vi.fn(),
      onDisconnect,
      onStateChange,
      signal: controller.signal,
    });

    await done;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onDisconnect).toHaveBeenCalledTimes(1);
    expect(onStateChange).not.toHaveBeenCalledWith('reconnecting');

    controller.abort();
  });

  it('does not reconnect on 404', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    const onDisconnect = vi.fn();
    const onStateChange = vi.fn();
    const controller = new AbortController();
    const done = subscribeDistributionDayEvents({
      dayId: DAY_ID,
      onEvent: vi.fn(),
      onDisconnect,
      onStateChange,
      signal: controller.signal,
    });

    await done;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onDisconnect).toHaveBeenCalledTimes(1);
    expect(onStateChange).not.toHaveBeenCalledWith('reconnecting');

    controller.abort();
  });
});
