import type {
  DayParticipationCoordinatorRowDto,
  DeliveryResponseDto,
} from '../api/generated/api';

export type ElderCoverageConfirmation =
  DayParticipationCoordinatorRowDto['responseStatus'] | 'none';

export interface ElderCoverageRow {
  deliveryId: string;
  elderId: string;
  elderName: string;
  volunteerId: string | null;
  volunteerFirstName: string | null;
  volunteerLastName: string | null;
  confirmation: ElderCoverageConfirmation;
  deliveryStatus: DeliveryResponseDto['status'];
}

function participationByVolunteerId(
  responses: DayParticipationCoordinatorRowDto[]
): Map<string, DayParticipationCoordinatorRowDto> {
  return new Map(responses.map((row) => [row.volunteerId, row]));
}

/**
 * Compose elder coverage from coordinator deliveries + day participations.
 * Joins on volunteerId so each elder row shows assignment and confirmation.
 */
export function buildElderCoverageRows(
  deliveries: DeliveryResponseDto[],
  responses: DayParticipationCoordinatorRowDto[]
): ElderCoverageRow[] {
  const byVolunteer = participationByVolunteerId(responses);

  return deliveries.map((delivery) => {
    const volunteerId = delivery.volunteerId ?? delivery.volunteer?.id ?? null;
    const participation =
      volunteerId === null ? undefined : byVolunteer.get(volunteerId);

    return {
      deliveryId: delivery.id,
      elderId: delivery.elder.id,
      elderName: delivery.elder.fullName,
      volunteerId,
      volunteerFirstName: delivery.volunteer?.firstName ?? null,
      volunteerLastName: delivery.volunteer?.lastName ?? null,
      confirmation:
        volunteerId === null
          ? 'none'
          : (participation?.responseStatus ?? 'no_response'),
      deliveryStatus: delivery.status,
    };
  });
}

export function personDisplayName(
  firstName: string | null,
  lastName: string | null,
  fallback: string
): string {
  const name = [firstName, lastName]
    .filter(
      (part): part is string => typeof part === 'string' && part.length > 0
    )
    .join(' ');
  return name.length > 0 ? name : fallback;
}
