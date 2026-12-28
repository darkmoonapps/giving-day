import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CityRole } from '@prisma/client';
import type {
  City,
  CityCoordinator,
  CityCoordinatorsResponse,
  CityJoinLinkCreated,
  CityJoinLinksResponse,
  CityMembershipRecord,
  CityPendingMembershipsResponse,
  CitySettings,
  CityVolunteerListItem,
  CityVolunteersResponse,
  ListCityVolunteersQuery,
  VolunteerDayResponseStatus,
} from '@giving-day/shared';
import type { UserWithMemberships } from '../abilities/ability.factory';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAbilities } from '../auth/decorators/require-abilities.decorator';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CitiesService } from './cities.service';
import { AddCoordinatorDto } from './dto/add-coordinator.dto';
import { CityResponseDto } from './dto/city-response.dto';
import { CreateCityDto } from './dto/create-city.dto';
import {
  CityCoordinatorDto,
  CityCoordinatorsResponseDto,
} from './dto/coordinator-response.dto';
import {
  CityJoinLinkCreatedDto,
  CityJoinLinksResponseDto,
} from './dto/join-link-response.dto';
import { CitySettingsResponseDto } from './dto/city-settings-response.dto';
import {
  CityMembershipRecordDto,
  CityPendingMembershipsResponseDto,
} from './dto/membership-response.dto';
import { UpdateCitySettingsDto } from './dto/update-city-settings.dto';
import { UpdateVolunteerProfileDto } from './dto/update-volunteer-profile.dto';
import {
  CityVolunteerListItemDto,
  CityVolunteersResponseDto,
} from './dto/volunteer-list-response.dto';

enum VolunteerMembershipStatusQuery {
  pending = 'pending',
  active = 'active',
  paused = 'paused',
}

enum VolunteerDayResponseQuery {
  confirmed = 'confirmed',
  declined = 'declined',
  no_response = 'no_response',
}

@ApiTags('cities')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AbilitiesGuard)
@Controller('cities')
export class CitiesController {
  constructor(private readonly citiesService: CitiesService) {}

  @Post()
  @RequireAbilities({ action: 'create', subject: 'City' })
  @ApiBody({ type: CreateCityDto })
  @ApiOperation({
    operationId: 'createCity',
    summary: 'Create a city (super admin only)',
  })
  @ApiCreatedResponse({ type: CityResponseDto })
  async createCity(
    @Body() dto: CreateCityDto,
    @CurrentUser() user: UserWithMemberships
  ): Promise<City> {
    return this.citiesService.createCity(dto, user);
  }

  @Get(':cityId/settings')
  @RequireAbilities({ action: 'read', subject: 'CitySettings' })
  @ApiOperation({
    operationId: 'getCitySettings',
    summary: 'Get settings for a city',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CitySettingsResponseDto })
  async getSettings(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CitySettings> {
    return this.citiesService.getSettings(cityId, user);
  }

  @Patch(':cityId/settings')
  @RequireAbilities({ action: 'update', subject: 'CitySettings' })
  @ApiBody({ type: UpdateCitySettingsDto })
  @ApiOperation({
    operationId: 'updateCitySettings',
    summary: 'Update settings for a city',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CitySettingsResponseDto })
  async updateSettings(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Body() dto: UpdateCitySettingsDto,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CitySettings> {
    return this.citiesService.updateSettings(cityId, dto, user);
  }

  @Get(':cityId/join-links')
  @RequireAbilities({ action: 'read', subject: 'CityInvite' })
  @ApiOperation({
    operationId: 'listCityJoinLinks',
    summary:
      'Get active join-link status for a city (no secret token; regenerate to get a new URL)',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityJoinLinksResponseDto })
  async listJoinLinks(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityJoinLinksResponse> {
    return this.citiesService.listJoinLinks(cityId, user);
  }

  @Post(':cityId/join-links/:role/regenerate')
  @RequireAbilities({ action: 'create', subject: 'CityInvite' })
  @ApiOperation({
    operationId: 'regenerateCityJoinLink',
    summary: 'Revoke the current join link and return a new raw token once',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiParam({ name: 'role', type: String, enum: CityRole })
  @ApiCreatedResponse({ type: CityJoinLinkCreatedDto })
  async regenerateJoinLink(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('role', new ParseEnumPipe(CityRole)) role: CityRole,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityJoinLinkCreated> {
    return this.citiesService.regenerateJoinLink(cityId, role, user);
  }

  @Get(':cityId/coordinators')
  @RequireAbilities({ action: 'read', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'listCityCoordinators',
    summary: 'List coordinators for a city',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityCoordinatorsResponseDto })
  async listCoordinators(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityCoordinatorsResponse> {
    return this.citiesService.listCoordinators(cityId, user);
  }

  @Post(':cityId/coordinators')
  @RequireAbilities({
    action: 'create',
    subject: 'CityMembership',
    conditions: { role: 'coordinator' },
  })
  @ApiBody({ type: AddCoordinatorDto })
  @ApiOperation({
    operationId: 'addCityCoordinator',
    summary: 'Add a coordinator to a city',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiCreatedResponse({ type: CityCoordinatorDto })
  async addCoordinator(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Body() dto: AddCoordinatorDto,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityCoordinator> {
    return this.citiesService.addCoordinator(cityId, dto, user);
  }

  @Delete(':cityId/coordinators/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAbilities({ action: 'delete', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'removeCityCoordinator',
    summary: 'Remove a coordinator from a city',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiParam({ name: 'userId', type: String, format: 'uuid' })
  @ApiNoContentResponse()
  async removeCoordinator(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<void> {
    await this.citiesService.removeCoordinator(cityId, userId, user);
  }

  @Get(':cityId/volunteers')
  @RequireAbilities({ action: 'read', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'listCityVolunteers',
    summary:
      'List city volunteers with membership status filters, search, and optional day response filters',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: VolunteerMembershipStatusQuery,
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Match volunteer name, phone, or email',
  })
  @ApiQuery({
    name: 'dayId',
    required: false,
    type: String,
    format: 'uuid',
    description: 'Include and optionally filter by day participation response',
  })
  @ApiQuery({
    name: 'dayResponse',
    required: false,
    enum: VolunteerDayResponseQuery,
  })
  @ApiOkResponse({ type: CityVolunteersResponseDto })
  async listVolunteers(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @CurrentUser() user: UserWithMemberships,
    @Query(
      'status',
      new ParseEnumPipe(VolunteerMembershipStatusQuery, { optional: true })
    )
    status?: VolunteerMembershipStatusQuery,
    @Query('search') search?: string,
    @Query('dayId') dayId?: string,
    @Query(
      'dayResponse',
      new ParseEnumPipe(VolunteerDayResponseQuery, { optional: true })
    )
    dayResponse?: VolunteerDayResponseStatus
  ): Promise<CityVolunteersResponse> {
    const query: ListCityVolunteersQuery = {
      ...(status ? { status } : {}),
      ...(search !== undefined ? { search } : {}),
      ...(dayId !== undefined ? { dayId } : {}),
      ...(dayResponse !== undefined ? { dayResponse } : {}),
    };
    return this.citiesService.listVolunteers(cityId, query, user);
  }

  @Patch(':cityId/volunteers/:membershipId')
  @RequireAbilities({ action: 'update', subject: 'CityMembership' })
  @ApiBody({ type: UpdateVolunteerProfileDto })
  @ApiOperation({
    operationId: 'updateCityVolunteerProfile',
    summary:
      'Update a volunteer home area (neighborhood only) and coordinator notes',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiParam({ name: 'membershipId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityVolunteerListItemDto })
  async updateVolunteerProfile(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Body() dto: UpdateVolunteerProfileDto,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityVolunteerListItem> {
    return this.citiesService.updateVolunteerProfile(
      cityId,
      membershipId,
      dto,
      user
    );
  }

  @Post(':cityId/volunteers/:membershipId/pause')
  @HttpCode(HttpStatus.OK)
  @RequireAbilities({ action: 'update', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'pauseCityVolunteer',
    summary:
      'Pause an active volunteer membership (drops out of assignment pools)',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiParam({ name: 'membershipId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityVolunteerListItemDto })
  async pauseVolunteer(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityVolunteerListItem> {
    return this.citiesService.pauseVolunteer(cityId, membershipId, user);
  }

  @Post(':cityId/volunteers/:membershipId/reactivate')
  @HttpCode(HttpStatus.OK)
  @RequireAbilities({ action: 'update', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'reactivateCityVolunteer',
    summary: 'Reactivate a paused volunteer membership',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiParam({ name: 'membershipId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityVolunteerListItemDto })
  async reactivateVolunteer(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityVolunteerListItem> {
    return this.citiesService.reactivateVolunteer(cityId, membershipId, user);
  }

  @Post(':cityId/volunteers/:membershipId/remove')
  @HttpCode(HttpStatus.OK)
  @RequireAbilities({ action: 'delete', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'removeCityVolunteer',
    summary:
      'Remove an active or paused volunteer membership and revoke their sessions',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiParam({ name: 'membershipId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityVolunteerListItemDto })
  async removeVolunteer(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityVolunteerListItem> {
    return this.citiesService.removeVolunteer(cityId, membershipId, user);
  }

  @Get(':cityId/memberships/pending')
  @RequireAbilities({ action: 'read', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'listPendingCityMemberships',
    summary:
      'List pending join-link memberships waiting for coordinator approval',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityPendingMembershipsResponseDto })
  async listPendingMemberships(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityPendingMembershipsResponse> {
    return this.citiesService.listPendingMemberships(cityId, user);
  }

  @Post(':cityId/memberships/:membershipId/approve')
  @HttpCode(HttpStatus.OK)
  @RequireAbilities({ action: 'approve', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'approveCityMembership',
    summary: 'Approve a pending city membership (one tap; grants city access)',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiParam({ name: 'membershipId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityMembershipRecordDto })
  async approveMembership(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityMembershipRecord> {
    return this.citiesService.approveMembership(cityId, membershipId, user);
  }

  @Post(':cityId/memberships/:membershipId/reject')
  @HttpCode(HttpStatus.OK)
  @RequireAbilities({ action: 'reject', subject: 'CityMembership' })
  @ApiOperation({
    operationId: 'rejectCityMembership',
    summary: 'Reject a pending city membership (does not grant city access)',
  })
  @ApiParam({ name: 'cityId', type: String, format: 'uuid' })
  @ApiParam({ name: 'membershipId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CityMembershipRecordDto })
  async rejectMembership(
    @Param('cityId', ParseUUIDPipe) cityId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @CurrentUser() user: UserWithMemberships
  ): Promise<CityMembershipRecord> {
    return this.citiesService.rejectMembership(cityId, membershipId, user);
  }
}
