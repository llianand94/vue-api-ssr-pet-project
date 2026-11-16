import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // whitelist: unknown query params are dropped before they reach the services;
  // a value that breaks a DTO rule gets a 400 with the reason
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const config = new DocumentBuilder()
    .setTitle('parts-api')
    .setDescription('Auto parts catalog: search by part number and by text')
    .setVersion('1.0')
    .build();
  // UI at /docs, the raw OpenAPI document at /docs-json
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
