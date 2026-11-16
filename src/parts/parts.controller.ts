import { Controller, Get, Param, Query } from '@nestjs/common';
import { PartsService } from './parts.service.js';
import { PartsQueryDto } from './dto/parts-query.dto.js';
import { PartDto } from './dto/part.dto.js';

@Controller('parts')
export class PartsController {
  constructor(private readonly partsService: PartsService) {}

  @Get()
  async getParts(@Query() query: PartsQueryDto) {
    return this.partsService.getParts(query);
  }

  @Get(':slug')
  async getPart(@Param('slug') slug: string): Promise<PartDto> {
    return this.partsService.getPart(slug);
  }
}
