# Contract fixtures copied from antasena-backend

Source: repo `antasena-backend`, commit `9e0f082` (main, 2026-11-04; content unchanged since `8174524`, only the generator's JSON formatting), directory `tests/fixtures/contract/`.
They are generated there from the real API responses (volatile values zeroed) by `tests/test_api_contract.py`.

| File | sha256 (byte-exact copy, LF) |
|---|---|
| `me.json` | `6099387ae7e5b82c0553880a18ba6df174462fad151da1f615dbe730fcf49236` |
| `record.json` | `70799c31c4219d01d124df4205311ad83a527b41070789b80e066ec16db68531` |
| `records-list.json` | `b5fa2f3bd984dc3fca5a32d837d951634e6f9d230574c6543175834b99e629a1` |

Do not edit these files and do not let biome reformat them (they are excluded in `biome.json`).
When the backend changes a shape deliberately it regenerates its fixtures and tells the frontend: copy the new
files here, update the hashes and the commit above, and let `src/lib/contract.test.ts` show what the types must follow.
