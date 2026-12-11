# parts-api

REST API for an auto parts catalog: browse by category and vehicle, search by part number or text, and manage parts through a protected admin API. Backend for [parts-web](https://github.com/llianand94/vue-ssr-pet-project).

**Stack:** NestJS 12 (ESM), TypeScript, Prisma 7, MySQL 8.4 (Docker), JWT in an httpOnly cookie, Swagger, Vitest.

## Features

- **Catalog:** categories, vehicles (make, model, generation, engine) and parts with fitment, i.e. which vehicles a part fits.
- **Search** by part number and by text. Numbers are matched ignoring case, spaces, dashes, slashes and dots: `w712` finds `W 712/95`. The result shows the part number that matched.
- **Admin API:** list with search and paging, create, edit and delete parts together with their part numbers and fitment; one part is saved in one transaction.
- **CSV import:** add or update parts in bulk by slug. Each row is saved on its own, a bad row is reported (`row` is the row of your spreadsheet, the header is row 1) and the others are imported. The same file can be uploaded again safely. Sample files and the column rules are in [`examples/`](examples/README.md).
- **Auth:** login with an argon2-hashed password, JWT in an httpOnly cookie, roles (`ADMIN`, read-only `DEMO`, `USER`). The role is read from the database on every request, so a demoted or deleted user loses access at once.
- **Swagger** docs generated from the code.
- **Tests:** unit tests for services, guards and DTOs; e2e tests of the whole HTTP stack with a fake database.

## Setup

```bash
npm install
cp .env.example .env        # then fill in the passwords and JWT_SECRET
docker compose up -d        # MySQL on localhost:3307
npx prisma generate         # the client is generated, not committed
npx prisma migrate deploy   # create the tables
npx prisma db seed          # demo data and the users (needs SEED_ADMIN_PASSWORD in .env)
npm run start:dev           # http://localhost:3000
```

Swagger UI: http://localhost:3000/docs

**Users.** The seed creates them from `.env`, no password is written in the code, and it stops if `SEED_ADMIN_PASSWORD` is missing:

| Variable                           | Account                                                              |
| ---------------------------------- | -------------------------------------------------------------------- |
| `SEED_ADMIN_PASSWORD` (required)   | `admin@example.com`, role `ADMIN`: full access to `/api/admin/**`    |
| `SEED_DEMO_PASSWORD` (optional)    | `demo@example.com`, role `DEMO`: read-only admin for a public demo   |
| `SEED_USER_PASSWORD` (optional)    | `user@example.com`, role `USER`: no access to the admin              |

The emails can be changed with `SEED_ADMIN_EMAIL`, `SEED_DEMO_EMAIL` and `SEED_USER_EMAIL`. Use a strong password for the admin; the demo password may be public, but do not reuse it anywhere. The seed clears the parts, part numbers and fitment first, so run it once on a demo database, not again after people have edited data.

## API

All routes are under `/api`.

### Public

| Route                                  | Description                                                           |
| -------------------------------------- | --------------------------------------------------------------------- |
| `GET /api/categories`                  | Categories                                                            |
| `GET /api/vehicles/makes`              | Makes                                                                 |
| `GET /api/vehicles/makes/:make/models` | Models of a make                                                      |
| `GET /api/vehicles?make=&model=`       | Generations and engines                                               |
| `GET /api/parts`                       | Parts list: `category`, `make`, `model`, `vehicleId`, `page`, `limit` |
| `GET /api/parts/search?q=`             | Search by part number, name, description, brand or slug; the best match first |
| `GET /api/parts/slugs`                 | All slugs (for the sitemap)                                           |
| `GET /api/parts/:slug`                 | One part with all its part numbers, `404` if it does not exist        |

Search finds fragments of a part number, name, brand or slug (`rake` finds `brake`) and, through the MySQL `FULLTEXT` index, all words of the query in any order in the name or the description (`pads front` finds `Front brake pads`), ranked by relevance. Words of the stop list ("the", "of"…) are ignored.

List and search return `{ items, total, page, pageSize }`. Allowed page sizes are 2, 6, 12 and 24.

### Auth

| Route                   | Description                                                                     |
| ----------------------- | ------------------------------------------------------------------------------- |
| `POST /api/auth/login`  | `{ email, password }`, sets the `access_token` cookie, `401` on bad credentials |
| `GET /api/auth/me`      | The current user (`ADMIN` or `DEMO`), `401` without a valid cookie, `403` for a `USER` |
| `POST /api/auth/logout` | Clears the cookie, `204`                                                        |

### Admin (cookie required)

Role `ADMIN` can do everything. Role `DEMO` can only read: the two `GET` routes for parts and the stats; any change answers `403`.

| Route                         | Description                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| `GET /api/admin/stats`        | Dashboard data: totals, parts missing a price, numbers, specs or vehicles, per category, recently changed |
| `GET /api/admin/parts`        | Paged list; `q` searches name, brand, slug and part numbers; `category` and `missing` (`price`, `numbers`, `specs`, `vehicles`) filter |
| `GET /api/admin/parts/:id`    | The whole part for the edit form (part numbers, specs, vehicles)                          |
| `POST /api/admin/parts`       | Create a part, `409` if the slug is taken, `400` on unknown category or vehicle    |
| `PATCH /api/admin/parts/:id`  | Send only the changed fields; `vehicleIds`, `partNumbers` and `specs` replace the whole set. Answers `204` without a body |
| `DELETE /api/admin/parts/:id` | Delete a part with its part numbers and fitment, `204`                             |
| `POST /api/admin/import`      | Add or update parts from a CSV file (multipart, field `file`, UTF-8, up to 2 MB and 5000 rows). `ADMIN` only. Answers `{ created, updated, errors: [{ row, message }], stoppedAtRow? }`; `400` for a broken file (unknown or missing column, wrong number of cells, not UTF-8), `413` for a big one |

Without a cookie these routes return `401`, with the `USER` role `403`.

## Configuration

Everything is set in `.env`, see `.env.example` for the full list. Things worth knowing:

- `MIGRATE_DATABASE_URL` is used only by the Prisma CLI (migrations, root user). The running API uses the limited `DATABASE_*` user.
- `CORS_ORIGINS` is a comma separated list of browser origins allowed to call the API (with credentials), for example the frontend at `http://localhost:5173`.
- `TRUST_PROXY` is the number of proxies in front of the API (for example `1` behind Render). Login is limited to 5 attempts a minute per client address (`429` after that), and behind a proxy the address is only right with this set.
- `AUTH_ROLE_CACHE_MS` (for example `30000`) remembers a user found in the database for that many milliseconds, so an admin request does not read the `user` table every time (one round trip less, noticeable with a remote database). Off by default. The role is still read from the database, not from the token; the price is that a demoted or deleted user keeps access for at most that long.
- `SEARCH_FULLTEXT=false` turns off the full-text part of the search (`MATCH ... AGAINST`) for a database that does not support it, for example TiDB. Search by number, name, brand and slug keeps working; words in a different order are no longer found.
- `JWT_SECRET` signs the tokens. Generate it with `openssl rand -base64 48`.

## Deployment

The public demo runs like this:

- **API:** a Render Web Service (free plan, so the first request after a pause is slow while the instance wakes up). Build command `npm install --include=dev && npm run build` (the build runs `prisma generate` first, because the generated client is not in git), start command `npm run start:prod`, Node 24 from `engines`.
- **Database:** TiDB Cloud (MySQL compatible), with TLS (`DATABASE_SSL=true`) and the limited `DATABASE_*` user. TiDB has no `MATCH ... AGAINST`, so the demo sets `SEARCH_FULLTEXT=false`.
- **Frontend:** a second Render Web Service ([parts-web](https://github.com/llianand94/vue-ssr-pet-project)). Its server proxies `/api` to this API (`API_PROXY_TARGET`), so the browser talks to one site and the `SameSite=Lax` login cookie works. Two `onrender.com` subdomains are different sites, so a direct call from the page to the API would lose the cookie.

Environment of the API service (values are set in the Render dashboard, never in git): `DATABASE_*`, `DATABASE_SSL`, `JWT_SECRET`, `CORS_ORIGINS` (the frontend origin), `TRUST_PROXY`, `AUTH_ROLE_CACHE_MS=30000`, `SEARCH_FULLTEXT=false`, `NODE_ENV=production`. The tables come from `npx prisma migrate deploy` and the users from the seed, both run once against the remote database with `MIGRATE_DATABASE_URL` and the `SEED_*` passwords set.

Vercel does not work for this API: `@nestjs/throttler` is built as CommonJS, and its `require()` of the ESM-only Nest 12 packages fails in the Vercel runtime (`ERR_REQUIRE_ESM`), even on Node 24.

## Design notes

- **Cookie, not `localStorage`.** The token is in an httpOnly, `SameSite=Lax` cookie (`secure` in production), so scripts cannot read it. It works when the frontend and the API are on the same site, for example behind one domain or a proxy.
- **Two guards.** `JwtAuthGuard` answers "who are you" (`401`), `RolesGuard` answers "are you allowed" (`403`, `@Roles(['ADMIN'])`). Passport is not used on purpose: there is one login method, so a short guard on top of `@nestjs/jwt` is enough.
- **Search by a normalized number.** Each part number is stored twice: as written (`0 986 494 105`) and normalized (`0986494105`). The query is normalized the same way.
- **Validation.** DTOs with `class-validator`, `whitelist: true`, so unknown properties are dropped. Limits match the column sizes in MySQL.
- **Prisma errors become HTTP errors** (`P2002` to `409`, `P2025` to `404`, `P2003` to `400`) instead of a plain `500`.

## Project structure

```
src/
  auth/         login, guards, @Roles decorator
  parts/        public and admin controllers, service, DTOs
  vehicles/     makes, models, generations
  categories/
  prisma/       PrismaService and the database config
  common/       part number normalization, shared types
prisma/         schema, migrations, seed
test/           e2e tests
```

## Tests

```bash
npm run test       # unit tests
npm run test:e2e   # HTTP stack with a fake database, no Docker needed
npm run lint
```

## Roadmap

- [x] MySQL in Docker, schema, migrations, seed
- [x] Catalog and search endpoints, Swagger
- [x] Connect the frontend
- [x] Auth: login, cookie, roles
- [x] Admin: list, create, edit, delete parts
- [x] CSV import of parts (`POST /api/admin/import`)
- [x] Full-text search by name and description
- [x] Rate limiting on login
- [ ] Dockerfile for the API, CI
