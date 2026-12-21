import { Drawer, Stack, Textarea, TextInput } from '@mantine/core';
import {
  COORDINATOR_NOTES_MAX_LENGTH,
  HOME_AREA_MAX_LENGTH,
  type CityVolunteerListItem,
} from '@giving-day/shared';
import { AppAlert, AppButton, AppText } from '@giving-day/ui';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  usePauseCityVolunteer,
  useReactivateCityVolunteer,
  useRemoveCityVolunteer,
  useUpdateCityVolunteerProfile,
} from '../api/generated/api';
import { volunteerDisplayName } from './volunteer-list-query';

const MEMBERSHIP_STATUS_KEYS = {
  pending: 'membership_status_pending',
  active: 'membership_status_active',
  paused: 'membership_status_paused',
  removed: 'membership_status_removed',
} as const;

type ConfirmAction = 'pause' | 'reactivate' | 'remove' | null;

export interface VolunteerProfileDrawerProps {
  cityId: string;
  volunteer: CityVolunteerListItem | null;
  opened: boolean;
  onClose: () => void;
  onChanged: (updated: CityVolunteerListItem) => Promise<unknown>;
}

interface VolunteerProfileDrawerBodyProps {
  cityId: string;
  volunteer: CityVolunteerListItem;
  opened: boolean;
  onClose: () => void;
  onChanged: (updated: CityVolunteerListItem) => Promise<unknown>;
}

function VolunteerProfileDrawerBody({
  cityId,
  volunteer,
  opened,
  onClose,
  onChanged,
}: VolunteerProfileDrawerBodyProps): JSX.Element {
  const { t } = useTranslation('admin');
  const [homeArea, setHomeArea] = useState(volunteer.homeArea ?? '');
  const [coordinatorNotes, setCoordinatorNotes] = useState(
    volunteer.coordinatorNotes ?? ''
  );
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const updateMutation = useUpdateCityVolunteerProfile({
    mutation: {
      onSuccess: async (updated) => {
        setHomeArea(updated.homeArea ?? '');
        setCoordinatorNotes(updated.coordinatorNotes ?? '');
        await onChanged(updated);
      },
    },
  });
  const pauseMutation = usePauseCityVolunteer({
    mutation: {
      onSuccess: async (updated) => {
        setConfirmAction(null);
        await onChanged(updated);
      },
      onError: () => {
        setConfirmAction(null);
      },
    },
  });
  const reactivateMutation = useReactivateCityVolunteer({
    mutation: {
      onSuccess: async (updated) => {
        setConfirmAction(null);
        await onChanged(updated);
      },
      onError: () => {
        setConfirmAction(null);
      },
    },
  });
  const removeMutation = useRemoveCityVolunteer({
    mutation: {
      onSuccess: async (updated) => {
        setConfirmAction(null);
        await onChanged(updated);
        onClose();
      },
      onError: () => {
        setConfirmAction(null);
      },
    },
  });

  const mutating =
    updateMutation.isPending ||
    pauseMutation.isPending ||
    reactivateMutation.isPending ||
    removeMutation.isPending;
  const canEdit =
    volunteer.status === 'pending' ||
    volunteer.status === 'active' ||
    volunteer.status === 'paused';
  const canPause = volunteer.status === 'active';
  const canReactivate = volunteer.status === 'paused';
  const canRemove =
    volunteer.status === 'active' || volunteer.status === 'paused';

  const displayName = volunteerDisplayName(
    volunteer.firstName,
    volunteer.lastName,
    t('unnamed_volunteer')
  );

  const saveProfile = (event: FormEvent): void => {
    event.preventDefault();
    if (mutating) {
      return;
    }
    updateMutation.mutate({
      cityId,
      membershipId: volunteer.membershipId,
      data: {
        homeArea: homeArea.trim().length === 0 ? null : homeArea,
        coordinatorNotes:
          coordinatorNotes.trim().length === 0 ? null : coordinatorNotes,
      },
    });
  };

  return (
    <Drawer
      opened={opened}
      onClose={() => {
        if (!mutating) {
          onClose();
        }
      }}
      position="right"
      size="md"
      title={t('volunteer_profile_title')}
      transitionProps={{ duration: 0 }}
    >
      <Stack gap="md" data-testid="volunteer-profile-drawer">
        <div>
          <AppText fw={600} data-testid="volunteer-profile-name">
            {displayName}
          </AppText>
          <AppText size="sm" c="dimmed">
            {t(MEMBERSHIP_STATUS_KEYS[volunteer.status])}
          </AppText>
          {volunteer.phone !== null ? (
            <AppText size="sm">
              <span dir="ltr">{volunteer.phone}</span>
            </AppText>
          ) : null}
          {volunteer.email !== null ? (
            <AppText size="sm">
              <span dir="ltr">{volunteer.email}</span>
            </AppText>
          ) : null}
        </div>

        {updateMutation.isError ? (
          <AppAlert color="red" data-testid="volunteer-profile-save-error">
            {t('volunteer_profile_save_error')}
          </AppAlert>
        ) : null}
        {pauseMutation.isError ? (
          <AppAlert color="red" data-testid="pause-volunteer-error">
            {t('pause_volunteer_error')}
          </AppAlert>
        ) : null}
        {reactivateMutation.isError ? (
          <AppAlert color="red" data-testid="reactivate-volunteer-error">
            {t('reactivate_volunteer_error')}
          </AppAlert>
        ) : null}
        {removeMutation.isError ? (
          <AppAlert color="red" data-testid="remove-volunteer-error">
            {t('remove_volunteer_error')}
          </AppAlert>
        ) : null}

        {canEdit ? (
          <Stack gap="sm" component="form" onSubmit={saveProfile}>
            <TextInput
              label={t('home_area_label')}
              description={t('home_area_hint')}
              aria-label={t('home_area_label')}
              value={homeArea}
              maxLength={HOME_AREA_MAX_LENGTH}
              autoComplete="off"
              data-testid="volunteer-home-area"
              disabled={mutating}
              onChange={(event) => {
                setHomeArea(event.currentTarget.value);
              }}
            />
            <Textarea
              label={t('coordinator_notes_label')}
              description={t('coordinator_notes_hint')}
              aria-label={t('coordinator_notes_label')}
              value={coordinatorNotes}
              maxLength={COORDINATOR_NOTES_MAX_LENGTH}
              minRows={3}
              autosize
              data-testid="volunteer-coordinator-notes"
              disabled={mutating}
              onChange={(event) => {
                setCoordinatorNotes(event.currentTarget.value);
              }}
            />
            <AppButton
              type="submit"
              data-testid="save-volunteer-profile"
              loading={updateMutation.isPending}
              disabled={mutating && !updateMutation.isPending}
            >
              {t('save_volunteer_profile')}
            </AppButton>
          </Stack>
        ) : null}

        <Stack gap="xs">
          {canPause ? (
            confirmAction === 'pause' ? (
              <>
                <AppText size="sm">{t('pause_volunteer_confirm')}</AppText>
                <AppButton
                  size="xs"
                  data-testid={`confirm-pause-volunteer-${volunteer.membershipId}`}
                  loading={pauseMutation.isPending}
                  onClick={() => {
                    pauseMutation.mutate({
                      cityId,
                      membershipId: volunteer.membershipId,
                    });
                  }}
                >
                  {t('confirm_pause_volunteer')}
                </AppButton>
                <AppButton
                  size="xs"
                  variant="light"
                  data-testid={`cancel-pause-volunteer-${volunteer.membershipId}`}
                  disabled={mutating}
                  onClick={() => {
                    setConfirmAction(null);
                  }}
                >
                  {t('cancel_pause_volunteer')}
                </AppButton>
              </>
            ) : (
              <AppButton
                size="xs"
                variant="light"
                data-testid={`pause-volunteer-${volunteer.membershipId}`}
                disabled={mutating}
                onClick={() => {
                  setConfirmAction('pause');
                }}
              >
                {t('pause_volunteer')}
              </AppButton>
            )
          ) : null}

          {canReactivate ? (
            confirmAction === 'reactivate' ? (
              <>
                <AppText size="sm">{t('reactivate_volunteer_confirm')}</AppText>
                <AppButton
                  size="xs"
                  data-testid={`confirm-reactivate-volunteer-${volunteer.membershipId}`}
                  loading={reactivateMutation.isPending}
                  onClick={() => {
                    reactivateMutation.mutate({
                      cityId,
                      membershipId: volunteer.membershipId,
                    });
                  }}
                >
                  {t('confirm_reactivate_volunteer')}
                </AppButton>
                <AppButton
                  size="xs"
                  variant="light"
                  data-testid={`cancel-reactivate-volunteer-${volunteer.membershipId}`}
                  disabled={mutating}
                  onClick={() => {
                    setConfirmAction(null);
                  }}
                >
                  {t('cancel_reactivate_volunteer')}
                </AppButton>
              </>
            ) : (
              <AppButton
                size="xs"
                variant="light"
                data-testid={`reactivate-volunteer-${volunteer.membershipId}`}
                disabled={mutating}
                onClick={() => {
                  setConfirmAction('reactivate');
                }}
              >
                {t('reactivate_volunteer')}
              </AppButton>
            )
          ) : null}

          {canRemove ? (
            confirmAction === 'remove' ? (
              <>
                <AppText size="sm">{t('remove_volunteer_confirm')}</AppText>
                <AppButton
                  size="xs"
                  color="red"
                  data-testid={`confirm-remove-volunteer-${volunteer.membershipId}`}
                  loading={removeMutation.isPending}
                  onClick={() => {
                    removeMutation.mutate({
                      cityId,
                      membershipId: volunteer.membershipId,
                    });
                  }}
                >
                  {t('confirm_remove_volunteer')}
                </AppButton>
                <AppButton
                  size="xs"
                  variant="light"
                  data-testid={`cancel-remove-volunteer-${volunteer.membershipId}`}
                  disabled={mutating}
                  onClick={() => {
                    setConfirmAction(null);
                  }}
                >
                  {t('cancel_remove_volunteer')}
                </AppButton>
              </>
            ) : (
              <AppButton
                size="xs"
                variant="light"
                color="red"
                data-testid={`remove-volunteer-${volunteer.membershipId}`}
                disabled={mutating}
                onClick={() => {
                  setConfirmAction('remove');
                }}
              >
                {t('remove_volunteer')}
              </AppButton>
            )
          ) : null}
        </Stack>
      </Stack>
    </Drawer>
  );
}

export function VolunteerProfileDrawer({
  cityId,
  volunteer,
  opened,
  onClose,
  onChanged,
}: VolunteerProfileDrawerProps): JSX.Element | null {
  if (volunteer === null) {
    return null;
  }

  return (
    <VolunteerProfileDrawerBody
      key={volunteer.membershipId}
      cityId={cityId}
      volunteer={volunteer}
      opened={opened}
      onClose={onClose}
      onChanged={onChanged}
    />
  );
}
