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

Phase 4 additions: backend `9e0f082`, except the Phase 4.5 job schema noted below.

| File | sha256 |
| --- | --- |
| `audit-list.json` | `315bf5dfa8632d3bba2a680ba272bf581e208b3eb08749c6641cb10d9c112229` |
| `error-422-job-invalid.json` | `df26a6fb7e086df667dadac04ad3341a49e26781beeaeab86b6e23c63411dffc` |
| `error-422-unknown-field.json` | `14295a9886ecb53e86998f2211ef5d1e294bf389e0e941f91c7df34ff5ea8061` |
| `job-record.json` | `7795e29d07e3812bc16b6a21ccf3f938551724d9d06d47b86792eb1fc85e9d87` |
| `job-schemas.json` | `d557007f30a873683087dfb3d775c7a85228eed3c9a38f33afbde7499a7afb71` |
| `job-source.json` | `9e39900bc1cfa0b650d6de895c3bac32e692332863a018f1ae254816576b2330` |
| `validate-job.json` | `4b364aeabb479da328f3f425ae9e59c7694dbf27d268a34a3a22e56d94323969` |

Phase 4.5 replaced only `job-schemas.json` with the response fixture from backend `d3c8607`.

Newest-first audit paging adds `audit-list-desc.json` from backend `2aaf522` (2026-11-19). Moving the parity
pin to that commit also requires the two fixtures the backend added after `b8a310b`; they are copied byte-exact
for parity only (no frontend type reads them yet).

| File | sha256 |
| --- | --- |
| `audit-list-desc.json` | `42e9658597ab8fbcd08b94d0b8e887f3a177dc428041f9f371c9a4a0ec68345e` |
| `glossary.json` | `b48400702fd0005c61223ec3ba50097ac7ac705baa7d7fa5ed6e6c357f24dc97` |
| `product-detail.json` | `bc6dd9aaa44ff58705daea1be5968ab3a9362fa15ed68f0f156082881af07516` |

The P-02 parity gate uses backend
`2aaf522d90f517265ad24e1bd8c23c1de64090de` (previously `b8a310b69a93a9d0038a564c8653c87cf1bb56cb`).
All thirteen copied files match that revision. The older refs above record where the files originally came from.

GitHub Actions requires an operator-provisioned `ANTASENA_BACKEND_SOURCE_READ_TOKEN`
with Contents read access to the backend repository. The GitLab runner must provide
`BACKEND_CHECKOUT` pointing to a backend Git checkout containing the pinned commit.
Both gates fail if the source is unavailable or any fixture is missing or different.

```sh
BACKEND_CHECKOUT=/path/to/approved/backend sh scripts/check-contract-fixtures.sh
```
