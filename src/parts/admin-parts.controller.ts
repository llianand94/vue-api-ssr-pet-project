import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { PartsService } from './parts.service.js';
import { AdminPartDto } from './dto/admin-part.dto.js';

@ApiTags('admin/parts')
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Not an admin' })
@Controller('admin/parts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ADMIN'])
export class AdminPartsController {
  constructor(private readonly partsService: PartsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get the whole part by id, for the edit form' })
  @ApiOkResponse({ type: AdminPartDto })
  @ApiNotFoundResponse({ description: 'No part with this id' })
  async getPart(@Param('id', ParseIntPipe) id: number): Promise<AdminPartDto> {
    return this.partsService.getPartForAdmin(id);
  }
}
