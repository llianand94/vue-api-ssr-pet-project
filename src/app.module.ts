import { Module } from '@nestjs/common';

import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule } from '@nestjs/config';
import { CategoriesModule } from './categories/categories.module.js';
import { VehiclesModule } from './vehicles/vehicles.module.js';
import { PartsModule } from './parts/parts.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [
    PrismaModule,
    ConfigModule.forRoot({ isGlobal: true }),
    CategoriesModule,
    VehiclesModule,
    PartsModule,
    AuthModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
