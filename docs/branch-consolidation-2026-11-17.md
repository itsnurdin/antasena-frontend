# Branch consolidation — 2026-11-17

Catalog/product/glossary navigation and mentor acceptance work were merged. Both login-return security coverage and the product navigation browser check were retained.

## Verification

42 targeted catalog, metadata and ontology tests passed; TypeScript and Biome lint passed. Browser tests were combined, but not run against the running older UI build.

## Branch disposition

Archive tags preserve complete alternative histories. Archived alternatives are not represented as merged executable source.

| Branch | Captured commit | Disposition |
|---|---|---|
| `origin/docs/mentor-acceptance-demo` | `0ae950d6d618cb4414fd166d0eeb54d9bd4a39ee` | Merged into the default branch; branch name can be removed. |
| `origin/feat/catalog-evidence-navigation` | `12f3ca3dfdd8e3d210ebc970922393a31cf100e3` | Merged into the default branch; branch name can be removed. |
| `origin/feat/glossary-quality-exploration` | `44f2c3ede4316b56b30f32039150a2722d5869ba` | Merged into the default branch; branch name can be removed. |
| `origin/feat/lil-nurdin-hover-pet` | `0804b3108053a2fe61b4388f84a4e8bbc019d643` | Archived as [archive/2026-11-17/feat/lil-nurdin-hover-pet](https://github.com/nurdins-dci/antasena-frontend/tree/archive/2026-11-17/feat/lil-nurdin-hover-pet): Alternative autonomous roaming pet; retained for future review because merging it would overwrite newer directional looks, local help and settings behavior. |
| `origin/feat/ontology-glossary-backlinks` | `439434beeac140dfac70a16b6db3ece55b618809` | Merged into the default branch; branch name can be removed. |
| `origin/feature/ontology-catalog-ui` | `47fbc5b70daef2d5db2b31e41c231f421216cff1` | Archived as [archive/2026-11-17/feature/ontology-catalog-ui](https://github.com/nurdins-dci/antasena-frontend/tree/archive/2026-11-17/feature/ontology-catalog-ui): Alternative operational review UI conflicts with the current record-only workflow contract. |
| `origin/feature/openmetadata-catalog` | `0d21b11677e6dd4b44a6ac6d4b169f8b980792d4` | Archived as [archive/2026-11-17/feature/openmetadata-catalog](https://github.com/nurdins-dci/antasena-frontend/tree/archive/2026-11-17/feature/openmetadata-catalog): Earlier catalog enrichment UI conflicts with the maintained typed metadata UI. |

Local Git bundles made before consolidation are stored outside the repositories in `branch-cleanup-20261117`. Remote deletion must use the captured branch SHA as a lease, so a concurrent push is preserved.
