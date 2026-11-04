# Contract fixtures copied from antasena-backend

Source: repo `antasena-backend`, commit `8174524` (local main, 2026-11-04), directory `tests/fixtures/contract/`.
They are generated there from the real API responses (volatile values zeroed) by `tests/test_api_contract.py`.

| File | sha256 (byte-exact copy, LF) |
|---|---|
| `me.json` | `dcf61d9d9c5c335ee30b37e7d629533ce9ef14110b0d9d9eb7d620ac78ffe57d` |
| `record.json` | `1eaa849f3361828630f5b98fa696786cb592d4d6f791228b41214f72c656c61e` |
| `records-list.json` | `409385dc32585f9c72f74f53f3cabf2ddd1834440435ecefa7e5310ccd9ece01` |

Do not edit these files and do not let biome reformat them (they are excluded in `biome.json`).
When the backend changes a shape deliberately it regenerates its fixtures and tells the frontend: copy the new
files here, update the hashes and the commit above, and let `src/lib/contract.test.ts` show what the types must follow.
