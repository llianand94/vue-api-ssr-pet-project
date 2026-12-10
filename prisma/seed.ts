import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { databaseConfig } from '../src/prisma/database-config.js';
import { normalizeNumber } from '../src/common/normalize-part-number.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import argon2 from "argon2";
import { buildSeedUsers } from './seed-users.js';

const adapter = new PrismaMariaDb(databaseConfig((key) => process.env[key]));
const prisma = new PrismaClient({ adapter });

// the single source of truth for categories: rows to insert and the slug -> id map
const CATEGORIES = [
  { id: 1, slug: 'brakes', name: 'Brakes' },
  { id: 2, slug: 'filters', name: 'Filters' },
  { id: 3, slug: 'engine', name: 'Engine' },
  { id: 4, slug: 'suspension', name: 'Suspension' },
];

// used when inserting parts: categoryId: CATEGORY_ID[part.categorySlug]
const CATEGORY_ID: Record<string, number> = Object.fromEntries(
  CATEGORIES.map((c) => [c.slug, c.id]),
);

interface Vehicle {
  id: number
  make: string
  makeSlug: string
  model: string
  modelSlug: string
  // generation / body code, for example "VII" or "F30"
  generation: string
  yearFrom: number
  // null = still in production
  yearTo: number | null
  engine: string
}

const VEHICLES: Vehicle[] = [
  { id: 1, make: 'Volkswagen', makeSlug: 'volkswagen', model: 'Golf', modelSlug: 'golf', generation: 'VII', yearFrom: 2012, yearTo: 2019, engine: '1.6 TDI' },
  { id: 2, make: 'Volkswagen', makeSlug: 'volkswagen', model: 'Golf', modelSlug: 'golf', generation: 'VIII', yearFrom: 2019, yearTo: null, engine: '2.0 TDI' },
  { id: 3, make: 'Volkswagen', makeSlug: 'volkswagen', model: 'Passat', modelSlug: 'passat', generation: 'B8', yearFrom: 2014, yearTo: 2023, engine: '2.0 TDI' },
  { id: 4, make: 'BMW', makeSlug: 'bmw', model: '3 Series', modelSlug: '3-series', generation: 'F30', yearFrom: 2011, yearTo: 2019, engine: '320d' },
  { id: 5, make: 'BMW', makeSlug: 'bmw', model: '3 Series', modelSlug: '3-series', generation: 'G20', yearFrom: 2018, yearTo: null, engine: '320d' },
  { id: 6, make: 'BMW', makeSlug: 'bmw', model: 'X5', modelSlug: 'x5', generation: 'G05', yearFrom: 2018, yearTo: null, engine: 'xDrive30d' },
  { id: 7, make: 'Toyota', makeSlug: 'toyota', model: 'Corolla', modelSlug: 'corolla', generation: 'E210', yearFrom: 2018, yearTo: null, engine: '1.8 Hybrid' },
  { id: 8, make: 'Toyota', makeSlug: 'toyota', model: 'Camry', modelSlug: 'camry', generation: 'XV70', yearFrom: 2017, yearTo: null, engine: '2.5' },
]

interface Part {
  id: number
  slug: string
  name: string
  brand: string
  description: string
  // string: numbers like "0 986 494 105" contain spaces, dashes and leading zeros
  partNumber: string
  // null = price on request
  price: number | null
  categorySlug: string
}

const TEMPLATES = [
  {
    category: "brakes",
    slug: "brake-pads",
    name: "Brake pads",
    brand: "Bosch",
  },
  {
    category: "filters",
    slug: "oil-filter",
    name: "Oil filter",
    brand: "MANN-FILTER",
  },
  { category: "engine", slug: "spark-plug", name: "Spark plug", brand: "NGK" },
  {
    category: "suspension",
    slug: "shock-absorber",
    name: "Shock absorber",
    brand: "Sachs",
  },
];

const GENERATED: Part[] = Array.from({ length: 15 }, (_, i) => {
  const t = TEMPLATES[i % TEMPLATES.length]!;
  const n = i + 3;
  return {
    id: n,
    slug: `${t.slug}-${n}`,
    name: `${t.name} #${n}`,
    brand: t.brand,
    description: `${t.name} for various models`,
    partNumber: `0 986 ${String(400 + i).padStart(3, "0")} 105`,
    price: i % 5 === 0 ? null : 10 + i * 3.5,
    categorySlug: t.category,
  };
});

// mock data until parts-api exists; only this file changes when the real API appears
const MOCK_PARTS: Part[] = [
  {
    id: 1,
    slug: "brake-pads-bosch",
    name: "Front brake pads",
    brand: "Bosch",
    description: "Front brake pad set",
    partNumber: "0 986 494 105",
    price: 49.9,
    categorySlug: "brakes",
  },
  {
    id: 2,
    slug: "oil-filter-mann",
    name: "Oil filter",
    brand: "MANN-FILTER",
    description: "Spin-on oil filter",
    partNumber: "W 712/95",
    price: null,
    categorySlug: "filters",
  },
];

const ALL_PARTS: Part[] = [...MOCK_PARTS, ...GENERATED];

// passwords come from the environment (see seed-users.ts). It runs before main(), so a
// missing password stops the seed before it clears any table
const users = buildSeedUsers((key) => process.env[key]);

async function main () {
  // 1 clear the tables in reverse order of dependencies (children first),
  // so the seed can be run again without duplicates
  await prisma.fitment.deleteMany();
  await prisma.partNumber.deleteMany();
  await prisma.part.deleteMany();
  await prisma.category.deleteMany();
  await prisma.vehicle.deleteMany();

  // 2 categories
  const categories = await prisma.category.createMany({ data: CATEGORIES });
  console.log(`categories: ${categories.count}`);

  // 3 vehicles
  const vehicles = await prisma.vehicle.createMany({ data : VEHICLES});
  console.log(`vehicles: ${vehicles.count}`);

  // 4 parts: drop partNumber and categorySlug (no such columns), add categoryId
  const parts = await prisma.part.createMany({ data: ALL_PARTS.map(({ categorySlug, partNumber, ...p}) => ({
    ...p, categoryId: CATEGORY_ID[categorySlug]
  })) })
  console.log(`parts: ${parts.count}`);

  // 5 part numbers: as printed + normalized form for search
  const partNumbers = await prisma.partNumber.createMany({
    data: ALL_PARTS.map((p) => ({
      number: p.partNumber,
      numberNormalized: normalizeNumber(p.partNumber),
      partId: p.id,
    })),
  });
  console.log(`part numbers: ${partNumbers.count}`);

  // 6 fitment: same rule as the frontend mock. pi / vi are positions in the arrays,
  // the rows store the real ids
  const fitmentRows = ALL_PARTS.flatMap((p, pi) =>
    VEHICLES.filter((_, vi) => pi % 6 === 0 || (pi + vi) % 3 === 0).map((v) => ({
      partId: p.id,
      vehicleId: v.id,
    })),
  );
  const fitment = await prisma.fitment.createMany({ data: fitmentRows });
  console.log(`fitment: ${fitment.count}`);


  for (const { email, password, role } of users) {
    const passwordHash = await argon2.hash(password);
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, passwordHash, role },
    });
  }
  const usersRows = await prisma.user.count({});
  console.log(`users: ${usersRows}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });