import { Module } from '@nestjs/common';
import { PartsService } from './parts.service.js';
import { PartsController } from './parts.controller.js';
import { AdminPartsController } from './admin-parts.controller.js';

@Module({
  controllers: [PartsController, AdminPartsController],
  providers: [PartsService],
})
export class PartsModule {}
