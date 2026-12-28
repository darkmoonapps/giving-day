import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  getGetDistributionDayDashboardQueryKey,
  getListDayDeliveriesQueryKey,
  getListDayParticipationsQueryKey,
} from '../api/generated/api';
import {
  subscribeDistributionDayEvents,
  type DaySseConnectionState,
} from './distribution-day-sse';

export function useDistributionDaySse(
  cityId: string | undefined,
  dayId: string | undefined,
  enabled: boolean
): DaySseConnectionState {
  const queryClient = useQueryClient();
  const [state, setState] = useState<DaySseConnectionState>('connecting');

  useEffect(() => {
    if (!enabled || cityId === undefined || dayId === undefined) {
      setState('connecting');
      return;
    }

    // Reset immediately when switching days so the UI does not stay on `live`.
    setState('connecting');

    const controller = new AbortController();
    let cancelled = false;

    const refreshFromRest = (): void => {
      void queryClient.invalidateQueries({
        queryKey: getGetDistributionDayDashboardQueryKey(cityId, dayId),
      });
      void queryClient.invalidateQueries({
        queryKey: getListDayParticipationsQueryKey(cityId, dayId),
      });
      void queryClient.invalidateQueries({
        queryKey: getListDayDeliveriesQueryKey(cityId, dayId),
      });
    };

    void subscribeDistributionDayEvents({
      dayId,
      signal: controller.signal,
      onStateChange: (next) => {
        if (!cancelled) {
          setState(next);
        }
      },
      onEvent: () => {
        refreshFromRest();
      },
      onDisconnect: () => {
        refreshFromRest();
      },
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [cityId, dayId, enabled, queryClient]);

  return state;
}
