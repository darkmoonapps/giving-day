import { Injectable, type MessageEvent } from '@nestjs/common';
import {
  distributionDayLiveEventSchema,
  type DistributionDayLiveEvent,
  type DistributionDayLiveEventType,
} from '@giving-day/shared';
import { Observable, Subject } from 'rxjs';

@Injectable()
export class DistributionDayEventsService {
  private readonly streams = new Map<
    string,
    Subject<DistributionDayLiveEvent>
  >();

  stream(dayId: string): Observable<MessageEvent> {
    const subject = this.getOrCreate(dayId);

    return new Observable<MessageEvent>((subscriber) => {
      // Nest defers text/event-stream headers until the first write. A comment
      // flushes the stream open without a dashboard payload.
      subscriber.next({ comment: 'connected' });

      const subscription = subject.subscribe({
        next: (event) => {
          subscriber.next({
            type: event.type,
            data: event,
          });
        },
        error: (error: unknown) => {
          subscriber.error(error);
        },
        complete: () => {
          subscriber.complete();
        },
      });

      return () => {
        subscription.unsubscribe();
        this.cleanupIfIdle(dayId, subject);
      };
    });
  }

  publish(
    type: DistributionDayLiveEventType,
    params: { dayId: string; cityId: string }
  ): void {
    const subject = this.streams.get(params.dayId);
    if (subject === undefined || subject.observed === false) {
      return;
    }

    const event = distributionDayLiveEventSchema.parse({
      type,
      dayId: params.dayId,
      cityId: params.cityId,
      at: new Date().toISOString(),
    });

    subject.next(event);
  }

  private getOrCreate(dayId: string): Subject<DistributionDayLiveEvent> {
    const existing = this.streams.get(dayId);
    if (existing !== undefined) {
      return existing;
    }

    const created = new Subject<DistributionDayLiveEvent>();
    this.streams.set(dayId, created);
    return created;
  }

  private cleanupIfIdle(
    dayId: string,
    subject: Subject<DistributionDayLiveEvent>
  ): void {
    if (subject.observed) {
      return;
    }

    subject.complete();
    this.streams.delete(dayId);
  }
}
