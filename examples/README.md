# CSV import examples

Files for `POST /api/admin/import` (multipart, field `file`, admin cookie). They match the data of `prisma/seed.ts`.

| File | What it does |
|---|---|
| `parts-import.csv` | Four valid parts: quoted commas, a line break inside a cell, an empty price (price on request), empty `vehicles`. Result: `created: 4, updated: 0, errors: []`. Import it again and it is `created: 0, updated: 4`. |
| `parts-import-with-errors.csv` | Two valid rows and seven bad ones. The bad rows are reported and skipped, the good ones are imported. |

Expected result for `parts-import-with-errors.csv`:

| Row | Problem |
|---|---|
| 3 | Unknown category "tyres" |
| 4 | price must be a number like 49.90, got "49,90" |
| 5 | Unknown vehicle: bmw:x5:G05:40i |
| 6 | Duplicate part numbers (`0 986-494 105` and `0986494105` are one number) |
| 7 | name should not be empty |
| 8 | Slug "spark-plug-ngk-iridium" is repeated in the file |
| 10 | Two problems in one row, both are listed: `Unknown category "exhaust"; price must be a number like 49.90, got "1,5"` |

Rows 2 and 9 are imported, so the result is `created: 2`. A row with several problems lists all of them in one `message`, joined by `; `.

Columns: `slug, name, brand, description, category` are required; `price`, `partNumbers`, `vehicles` are optional. `category` is a category slug. In `partNumbers` and `vehicles` the items are joined with `|`; a vehicle is `makeSlug:modelSlug:generation:engine`. A column that is in the header is the truth (an empty cell clears the list); a column that is not there is left alone.

Row numbers are the ones of a spreadsheet: the header is row 1, an empty line is a row too, a cell with line breaks is one row. A line of commas only is ignored.

The file must be UTF-8. A row with a wrong number of cells rejects the whole file (400), and so does an unknown or missing column.

Limits: a `|` cannot be part of a part number or of a vehicle key, it is always the separator. At most 5000 rows and 2 MB.
