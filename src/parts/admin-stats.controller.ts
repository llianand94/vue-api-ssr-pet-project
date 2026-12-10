import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { PartsService } from './parts.service.js';
import { AdminStatsDto } from './dto/admin-stats.dto.js';

// its own controller: the path is /admin/stats, outside /admin/parts/:id
@ApiTags('admin/stats')
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Not an admin' })
@Controller('admin/stats')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ADMIN'])
export class AdminStatsController {
  constructor(private readonly partsService: PartsService) {}

  @Get()
  @Roles(['ADMIN', 'DEMO'])
  @ApiOperation({
    summary: 'Dashboard numbers',
    description:
      'Total parts, how many lack a price, part numbers, specs or vehicles, the count per category (all categories, by name) and the 5 most recently updated parts.',
  })
  @ApiOkResponse({ type: AdminStatsDto })
  async getStats(): Promise<AdminStatsDto> {
    return this.partsService.getAdminStats();
  }
}
