import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';

// TRUST_PROXY tells Express how many proxies sit in front of the API (1 behind Render or
// a Vercel rewrite). Without it req.ip is the proxy's address and the login limit
// would be shared by all visitors. "true", a number of hops or an address list.
export function parseTrustProxy(value: string | undefined): boolean | number | string {
  if (!value) return false;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return /^\d+$/.test(value) ? Number(value) : value;
}

// Everything that main.ts configures, in one place, so the e2e test
// runs exactly the same setup as the real app.
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);

  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', parseTrustProxy(config.get('TRUST_PROXY')));

  // before Swagger: the document is built from the routes and must see the prefix
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // browser origins that may call the API, comma separated
  const origins = config
    .getOrThrow<string>('CORS_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: origins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    credentials: true,
  });
  app.use(cookieParser());

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('parts-api')
      .setDescription('Auto parts catalog: search by part number and by text')
      .setVersion('1.0')
      .addCookieAuth('access_token')
      .build(),
  );
  // UI at /docs, the raw OpenAPI document at /docs-json (outside the prefix)
  SwaggerModule.setup('docs', app, document);
}
