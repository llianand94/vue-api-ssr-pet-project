import { Controller, Get, Param, Query } from '@nestjs/common';
import { PartsService } from './parts.service.js';
import { PartsQueryDto } from './dto/parts-query.dto.js';
import { PartDto } from './dto/part.dto.js';
import { SearchPartsQueryDto } from './dto/search-parts-query.dto.js';
import { PartsPageDto } from './dto/parts-page.dto.js';

@Controller('parts')
export class PartsController {
  constructor(private readonly partsService: PartsService) {}

  @Get()
  async getParts(@Query() query: PartsQueryDto): Promise<PartsPageDto> {
    return this.partsService.getParts(query);
  }

  @Get('search')
  async searchParts(@Query() query: SearchPartsQueryDto):Promise<PartsPageDto>{
    return this.partsService.searchParts(query);
  }

  @Get(':slug')
  async getPart(@Param('slug') slug: string): Promise<PartDto> {
    return this.partsService.getPart(slug);
  }
}
