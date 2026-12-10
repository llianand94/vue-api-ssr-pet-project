import { Module } from '@nestjs/common';
import { PartsService } from './parts.service.js';
import { PartsController } from './parts.controller.js';
import { AdminPartsController } from './admin-parts.controller.js';
import { AdminStatsController } from './admin-stats.controller.js';
import { AdminImportController } from './import/admin-import.controller.js';
import { PartsImportService } from './import/parts-import.service.js';

@Module({
  controllers: [
    PartsController,
    AdminPartsController,
    AdminStatsController,
    AdminImportController,
  ],
  providers: [PartsService, PartsImportService],
})
export class PartsModule {}
