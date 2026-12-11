import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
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
import { UpdatePartDto } from './dto/update-part.dto.js';
import { CreatePartDto } from './dto/create-part.dto.js';
import { AdminPartsQueryDto } from './dto/admin-parts-query.dto.js';
import { PartsPageDto } from './dto/parts-page.dto.js';

@ApiTags('admin/parts')
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Not an admin' })
@Controller('admin/parts')
@UseGuards(JwtAuthGuard, RolesGuard)
// writes are for ADMIN only; the reads below are also open to the read-only DEMO role
@Roles(['ADMIN'])
export class AdminPartsController {
  constructor(private readonly partsService: PartsService) {}

  @Get()
  @Roles(['ADMIN', 'DEMO'])
  @ApiOperation({
    summary: 'List parts, with search',
    description:
      'Paginated. Without q it is the whole list, with q it searches the name, brand, slug and part numbers. The part number shown is the one that matched.',
  })
  @ApiOkResponse({ type: PartsPageDto })
  async getParts(@Query() query: AdminPartsQueryDto): Promise<PartsPageDto> {
    return this.partsService.getPartsForAdmin(query);
  }

  @Get(':id')
  @Roles(['ADMIN', 'DEMO'])
  @ApiOperation({ summary: 'Get the whole part by id, for the edit form' })
  @ApiOkResponse({ type: AdminPartDto })
  @ApiNotFoundResponse({ description: 'No part with this id' })
  async getPart(@Param('id', ParseIntPipe) id: number): Promise<AdminPartDto> {
    return this.partsService.getPartForAdmin(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a part',
    description:
      'Send only the fields that change. vehicleIds is the whole set of vehicles the part fits. Answers 204 without a body: the client already holds what it sent.',
  })
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'The part is updated' })
  @ApiBadRequestResponse({
    description: 'Invalid fields, or an unknown category or vehicle',
  })
  @ApiNotFoundResponse({ description: 'No part with this id' })
  @ApiConflictResponse({ description: 'This slug is already taken' })
  async updatePart(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdatePartDto,
  ): Promise<void> {
    return this.partsService.updatePartForAdmin(id, body);
  }

  @Post()
  @ApiOperation({
    summary: 'Create a part',
    description:
      'Returns the created part in the same shape as GET. Part numbers, vehicles and specs may be set here.',
  })
  @ApiCreatedResponse({ type: AdminPartDto })
  @ApiBadRequestResponse({
    description: 'Invalid fields, or an unknown category or vehicle',
  })
  @ApiConflictResponse({ description: 'This slug is already taken' })
  async createPart(@Body() body: CreatePartDto): Promise<AdminPartDto> {
    return this.partsService.createPart(body);
  }

  @Delete(':id')
  @HttpCode(204)
  async deletePart(@Param('id', ParseIntPipe) id: number) {
    return this.partsService.deletePart(id);
  }
}
