# parts-api

REST API for an auto parts catalog with search by part number and by text. Backend for [parts-web](https://github.com/lliana94/vue-ssr-pet-project).

**Stack:** NestJS, MySQL 8.4, Prisma.

## Setup

```bash
npm install
cp .env.example .env        # then fill in the passwords
docker compose up -d        # MySQL on localhost:3307
npx prisma generate         # the client is generated, not committed
npx prisma migrate deploy   # create the tables
npx prisma db seed          # demo data: 4 categories, 8 vehicles, 17 parts
npm run start:dev           # http://localhost:3000
```

## API

All routes are under `/api`. Interactive docs (Swagger): http://localhost:3000/docs

| Route                                  | Description                                                           |
| -------------------------------------- | --------------------------------------------------------------------- |
| `GET /api/categories`                  | Categories                                                            |
| `GET /api/vehicles/makes`              | Makes                                                                 |
| `GET /api/vehicles/makes/:make/models` | Models of a make                                                      |
| `GET /api/vehicles?make=&model=`       | Generations and engines                                               |
| `GET /api/parts`                       | Parts list: `category`, `make`, `model`, `vehicleId`, `page`, `limit` |
| `GET /api/parts/search?q=`             | Search by part number prefix or by name, same filters as the list     |
| `GET /api/parts/:slug`                 | One part, `404` if it does not exist                                  |

List and search return `{ items, total, page, pageSize }`. Allowed page sizes are 2, 6, 12 and 24.

Part numbers are matched ignoring case, spaces, dashes, slashes and dots: `w712` finds `W 712/95`.

## Configuration

Everything is set in `.env`, see `.env.example` for the full list. Two things worth knowing:

- `MIGRATE_DATABASE_URL` is used only by the Prisma CLI (migrations, root user). The running API uses the limited `DATABASE_*` user.
- `CORS_ORIGINS` is a comma separated list of browser origins allowed to call the API, for example the frontend at `http://localhost:5173`.

## Tests

```bash
npm run test       # unit tests
npm run test:e2e   # HTTP stack with a fake database, no Docker needed
```

## Roadmap

- [x] MySQL in Docker, schema, migrations, seed
- [x] Catalog and search endpoints, Swagger
- [ ] Full-text search by name and description
- [ ] Connect the frontend
- [ ] Dockerfile for the API
