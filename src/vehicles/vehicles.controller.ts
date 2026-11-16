import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { VehiclesService } from './vehicles.service.js';
import { VehicleQueryDto } from './dto/vehicle-query.dto.js';
import { OptionDto } from './dto/option.dto.js';
import { VehicleDto } from './dto/vehicle.dto.js';

@ApiTags('vehicles')
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get('makes')
  @ApiOperation({ summary: 'List makes' })
  @ApiOkResponse({ type: [OptionDto] })
  async getMakes(): Promise<OptionDto[]> {
    return this.vehiclesService.getMakes();
  }

  @Get('makes/:make/models')
  @ApiOperation({ summary: 'List models of one make' })
  @ApiOkResponse({
    type: [OptionDto],
    description: 'Empty if the make is unknown',
  })
  async getModels(@Param('make') makeSlug: string): Promise<OptionDto[]> {
    return this.vehiclesService.getModels(makeSlug);
  }

  @Get()
  @ApiOperation({
    summary: 'List vehicles',
    description:
      'Generations and engines, optionally narrowed by make and model.',
  })
  @ApiOkResponse({ type: [VehicleDto] })
  async getVehicles(@Query() query: VehicleQueryDto): Promise<VehicleDto[]> {
    return this.vehiclesService.getVehicles(query.make, query.model);
  }
}
