import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PartsService } from './parts.service.js';
import { PartsQueryDto } from './dto/parts-query.dto.js';
import { PartDetailDto } from './dto/part-detail.dto.js';
import { PartsPageDto } from './dto/parts-page.dto.js';
import { SearchPartsQueryDto } from './dto/search-parts-query.dto.js';

@ApiTags('parts')
@Controller('parts')
export class PartsController {
  constructor(private readonly partsService: PartsService) {}

  @Get()
  @ApiOperation({
    summary: 'List parts',
    description:
      'Paginated catalog listing. Filter by category and by the vehicle the part fits.',
  })
  @ApiOkResponse({ type: PartsPageDto })
  async getParts(@Query() query: PartsQueryDto): Promise<PartsPageDto> {
    return this.partsService.getParts(query);
  }

  @Get('search')
  @ApiOperation({
    summary: 'Search parts',
    description:
      'By part number (prefix; spaces, dashes, slashes, dots and case are ignored) or by a word from the name.',
  })
  @ApiOkResponse({ type: PartsPageDto })
  async searchParts(
    @Query() query: SearchPartsQueryDto,
  ): Promise<PartsPageDto> {
    return this.partsService.searchParts(query);
  }

  @Get('slugs')
  @ApiOperation({ summary: 'All part slugs, for the sitemap' })
  @ApiOkResponse({ type: [String] })
  async getSlugs() {
    return this.partsService.getSlugs();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get one part by slug' })
  @ApiOkResponse({ type: PartDetailDto })
  @ApiNotFoundResponse({ description: 'No part with this slug' })
  async getPart(@Param('slug') slug: string): Promise<PartDetailDto> {
    return this.partsService.getPart(slug);
  }
}
