import {
  Controller,
  Get,
  Param,
  Query,
} from '@nestjs/common';
import { VehiclesService } from './vehicles.service.js';
import { VehicleQueryDto } from './dto/vehicle-query.dto.js';

@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get('makes')
  async getMakes() {
    return this.vehiclesService.getMakes();
  }

  @Get('makes/:make/models')
  async getModels(@Param('make') makeSlug: string) {
    return this.vehiclesService.getModels(makeSlug);
  }

  @Get('')
  async getVehicles(@Query() query: VehicleQueryDto) {
    return this.vehiclesService.getVehicles(query.make, query.model);
  }
}
