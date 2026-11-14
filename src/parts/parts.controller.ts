import { Controller, Get, Query } from '@nestjs/common';
import { PartsService } from './parts.service.js';
import { PartsQueryDto } from './dto/parts-query.dto.js';

@Controller('parts')
export class PartsController {
  constructor(private readonly partsService: PartsService) {}

  @Get()
  async getParts (@Query() query: PartsQueryDto) {
    return this.partsService.getParts(query)
  } 
}
