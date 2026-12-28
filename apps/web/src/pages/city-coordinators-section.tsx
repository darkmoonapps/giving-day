import { Group, Paper, Stack, Table, TextInput } from '@mantine/core';
import {
  AppAlert,
  AppButton,
  AppText,
  AppTitle,
  LoadingState,
  SEMANTIC_COLORS,
} from '@giving-day/ui';
import { useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getListCityCoordinatorsQueryKey,
  useAddCityCoordinator,
  useListCityCoordinators,
  useRemoveCityCoordinator,
  type CityCoordinatorDto,
  type CityCoordinatorsResponseDto,
} from '../api/generated/api';
import {
  coordinatorErrorMessage,
  emptyAddCoordinatorEmailFormValues,
  isAddCoordinatorValidationKey,
  parseAddCoordinatorEmailForm,
  removeCoordinatorFromList,
  type AddCoordinatorEmailFormValues,
} from '../cities/city-coordinators';
import { membershipDisplayName } from '../memberships/pending-membership';

const MEMBERSHIP_STATUS_KEYS = {
  pending: 'membership_status_pending',
  active: 'membership_status_active',
  paused: 'membership_status_paused',
  removed: 'membership_status_removed',
} as const;

interface CityCoordinatorsSectionProps {
  cityId: string;
}

function validationMessage(t: TFunction<'validation'>, key: string): string {
  return t(isAddCoordinatorValidationKey(key) ? key : 'required');
}

function inputValue(event: ChangeEvent<HTMLInputElement>): string {
  return event.currentTarget.value;
}

export function CityCoordinatorsSection({
  cityId,
}: CityCoordinatorsSectionProps): JSX.Element {
  const { t } = useTranslation('admin');
  const { t: tCommon } = useTranslation('common');
  const { t: tValidation } = useTranslation('validation');
  const queryClient = useQueryClient();
  const queryKey = getListCityCoordinatorsQueryKey(cityId);

  const [emailForm, setEmailForm] = useState<AddCoordinatorEmailFormValues>(
    emptyAddCoordinatorEmailFormValues
  );
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [added, setAdded] = useState(false);
  const [confirmingUserId, setConfirmingUserId] = useState<string | null>(null);

  const coordinatorsQuery = useListCityCoordinators(cityId);
  const addMutation = useAddCityCoordinator({
    mutation: {
      onSuccess: async (coordinator) => {
        setEmailForm(emptyAddCoordinatorEmailFormValues());
        setEmailError(undefined);
        setAdded(true);
        queryClient.setQueryData(
          queryKey,
          (current: CityCoordinatorsResponseDto | undefined) => {
            const existing = current?.coordinators ?? [];
            if (existing.some((item) => item.userId === coordinator.userId)) {
              return {
                coordinators: existing.map((item) =>
                  item.userId === coordinator.userId ? coordinator : item
                ),
              };
            }
            return { coordinators: [...existing, coordinator] };
          }
        );
        await queryClient.invalidateQueries({ queryKey });
      },
      onError: () => {
        setAdded(false);
      },
    },
  });
  const removeMutation = useRemoveCityCoordinator({
    mutation: {
      onSuccess: async (_data, variables) => {
        setConfirmingUserId(null);
        queryClient.setQueryData(
          queryKey,
          (current: CityCoordinatorsResponseDto | undefined) => {
            if (current === undefined) {
              return current;
            }
            return {
              coordinators: removeCoordinatorFromList(
                current.coordinators,
                variables.userId
              ),
            };
          }
        );
        await queryClient.invalidateQueries({ queryKey });
      },
    },
  });

  const coordinators = coordinatorsQuery.data?.coordinators ?? [];
  const loading =
    coordinatorsQuery.isLoading || coordinatorsQuery.data === undefined;
  const removeErrorMessage =
    removeMutation.isError && removeMutation.error !== null
      ? coordinatorErrorMessage(t, removeMutation.error)
      : null;
  const addErrorMessage =
    addMutation.isError && addMutation.error !== null
      ? coordinatorErrorMessage(t, addMutation.error)
      : null;

  const handleAdd = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setAdded(false);
    const parsed = parseAddCoordinatorEmailForm(emailForm);
    if (!parsed.success) {
      setEmailError(validationMessage(tValidation, parsed.error));
      return;
    }

    setEmailError(undefined);
    addMutation.mutate({
      cityId,
      data: { email: parsed.email },
    });
  };

  const handleConfirmRemove = (coordinator: CityCoordinatorDto): void => {
    removeMutation.reset();
    removeMutation.mutate({
      cityId,
      userId: coordinator.userId,
    });
  };

  return (
    <Paper
      withBorder
      p="md"
      radius="md"
      component="section"
      data-testid="city-coordinators"
    >
      <Stack gap="md">
        <div>
          <AppTitle order={2}>{t('settings_section_coordinators')}</AppTitle>
          <AppText c="dimmed" mt="xs">
            {t('coordinators_subtitle')}
          </AppText>
        </div>

        {coordinatorsQuery.isError ? (
          <AppAlert color="red" data-testid="city-coordinators-load-error">
            {t('coordinators_load_error')}
          </AppAlert>
        ) : loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : (
          <>
            {coordinators.length === 0 ? (
              <AppText c="dimmed" data-testid="city-coordinators-empty">
                {t('coordinators_empty')}
              </AppText>
            ) : (
              <Table
                striped
                highlightOnHover
                data-testid="city-coordinators-table"
              >
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t('coordinators_column_name')}</Table.Th>
                    <Table.Th>{t('coordinators_column_email')}</Table.Th>
                    <Table.Th>{t('coordinators_column_status')}</Table.Th>
                    <Table.Th>{t('coordinators_column_actions')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {coordinators.map((coordinator) => {
                    const displayName = membershipDisplayName(
                      coordinator.firstName,
                      coordinator.lastName,
                      t('unnamed_coordinator')
                    );
                    const confirming = confirmingUserId === coordinator.userId;
                    const removing =
                      removeMutation.isPending &&
                      removeMutation.variables?.userId === coordinator.userId;

                    return (
                      <Table.Tr
                        key={coordinator.membershipId}
                        data-testid={`city-coordinator-row-${coordinator.userId}`}
                      >
                        <Table.Td>{displayName}</Table.Td>
                        <Table.Td>
                          {coordinator.email !== null ? (
                            <span dir="ltr">{coordinator.email}</span>
                          ) : null}
                        </Table.Td>
                        <Table.Td>
                          {t(MEMBERSHIP_STATUS_KEYS[coordinator.status])}
                        </Table.Td>
                        <Table.Td>
                          {confirming ? (
                            <Stack gap="xs">
                              <AppText size="sm">
                                {t('coordinators_remove_confirm', {
                                  name: displayName,
                                })}
                              </AppText>
                              <Group gap="sm">
                                <AppButton
                                  size="sm"
                                  color="red"
                                  data-testid={`confirm-remove-coordinator-${coordinator.userId}`}
                                  loading={removing}
                                  onClick={() => {
                                    handleConfirmRemove(coordinator);
                                  }}
                                >
                                  {t('confirm_remove_coordinator')}
                                </AppButton>
                                <AppButton
                                  size="sm"
                                  variant="light"
                                  data-testid={`cancel-remove-coordinator-${coordinator.userId}`}
                                  disabled={removing}
                                  onClick={() => {
                                    setConfirmingUserId(null);
                                    removeMutation.reset();
                                  }}
                                >
                                  {t('cancel_remove_coordinator')}
                                </AppButton>
                              </Group>
                            </Stack>
                          ) : (
                            <AppButton
                              size="sm"
                              variant="light"
                              color="red"
                              data-testid={`remove-coordinator-${coordinator.userId}`}
                              disabled={removeMutation.isPending}
                              onClick={() => {
                                setConfirmingUserId(coordinator.userId);
                                removeMutation.reset();
                              }}
                            >
                              {t('remove_coordinator')}
                            </AppButton>
                          )}
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            )}

            {removeErrorMessage !== null ? (
              <AppAlert
                color="red"
                data-testid="city-coordinators-remove-error"
              >
                {removeErrorMessage}
              </AppAlert>
            ) : null}

            <form
              noValidate
              onSubmit={handleAdd}
              data-testid="add-coordinator-form"
            >
              <Stack gap="sm">
                <AppTitle order={3}>{t('coordinators_add_title')}</AppTitle>
                <AppText c="dimmed" size="sm">
                  {t('coordinators_add_hint')}
                </AppText>
                {added ? (
                  <AppAlert
                    color={SEMANTIC_COLORS.success}
                    data-testid="city-coordinators-add-success"
                  >
                    {t('coordinators_add_success')}
                  </AppAlert>
                ) : null}
                {addErrorMessage !== null ? (
                  <AppAlert
                    color="red"
                    data-testid="city-coordinators-add-error"
                  >
                    {addErrorMessage}
                  </AppAlert>
                ) : null}
                <TextInput
                  name="email"
                  type="email"
                  dir="ltr"
                  label={t('coordinators_email_label')}
                  value={emailForm.email}
                  onChange={(event) => {
                    setAdded(false);
                    setEmailForm({ email: inputValue(event) });
                  }}
                  error={emailError}
                  required
                  withAsterisk
                  data-testid="add-coordinator-email"
                />
                <AppButton
                  type="submit"
                  data-testid="add-coordinator-submit"
                  loading={addMutation.isPending}
                >
                  {addMutation.isPending
                    ? t('coordinators_adding')
                    : t('coordinators_add')}
                </AppButton>
              </Stack>
            </form>
          </>
        )}
      </Stack>
    </Paper>
  );
}
