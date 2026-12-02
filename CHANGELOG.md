# Changelog


## v4.2.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v4.2.3...v4.2.4)

## v4.2.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v4.2.2...v4.2.3)

### 🚀 Enhancements

- **guard-pin:** Fail when a scheduled slot produced no run ([a87855a](https://github.com/TouchFlows/buzzcasting-storage/commit/a87855a))

### 🩹 Fixes

- **release:** Push the version tag explicitly and verify it peels ([b19cd52](https://github.com/TouchFlows/buzzcasting-storage/commit/b19cd52))
- **release:** Restore the 4.2.2 version in package.json ([c258645](https://github.com/TouchFlows/buzzcasting-storage/commit/c258645))
- **release:** Refuse lightweight release tags and stray newer ones ([b7a1abb](https://github.com/TouchFlows/buzzcasting-storage/commit/b7a1abb))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v4.2.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v4.2.1...v4.2.2)

### 🩹 Fixes

- **guard-pin:** Resolve the latest release tag with ls-remote ([c4422c1](https://github.com/TouchFlows/buzzcasting-storage/commit/c4422c1))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v4.2.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v4.2.0...v4.2.1)

### 🩹 Fixes

- **guard-pin:** Compare the pin with the latest release, not main ([73a2992](https://github.com/TouchFlows/buzzcasting-storage/commit/73a2992))

### 📖 Documentation

- **storage:** Record why PGlite is not a backend option ([b376f07](https://github.com/TouchFlows/buzzcasting-storage/commit/b376f07))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v4.2.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v4.1.0...v4.2.0)

### 🚀 Enhancements

- **bin:** Check the bundle of a www-only tenant ([f1030ad](https://github.com/TouchFlows/buzzcasting-storage/commit/f1030ad))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v4.0.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.22.2...v4.0.0)

### 🚀 Enhancements

- ⚠️  Drop the local and session storage backends ([5ce51ed](https://github.com/TouchFlows/buzzcasting-storage/commit/5ce51ed))

### 🔥 Performance

- Externalize the runtime dependencies from the library build ([d4e4ecc](https://github.com/TouchFlows/buzzcasting-storage/commit/d4e4ecc))

### 🩹 Fixes

- Keep the window globals out of the published types ([eec4753](https://github.com/TouchFlows/buzzcasting-storage/commit/eec4753))

### 🏡 Chore

- Align eslint config with the codebase and run the formatter ([ce5b822](https://github.com/TouchFlows/buzzcasting-storage/commit/ce5b822))

#### ⚠️ Breaking Changes

- ⚠️  Drop the local and session storage backends ([5ce51ed](https://github.com/TouchFlows/buzzcasting-storage/commit/5ce51ed))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.22.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.22.1...v3.22.2)

### 🩹 Fixes

- Add the repository field npm's provenance verification requires ([34780d4](https://github.com/TouchFlows/buzzcasting-storage/commit/34780d4))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.22.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.22.0...v3.22.1)

### 🩹 Fixes

- Upgrade npm before publish so OIDC Trusted Publishing actually works ([085ce3c](https://github.com/TouchFlows/buzzcasting-storage/commit/085ce3c))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.22.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.21.8...v3.22.0)

### 🚀 Enhancements

- Add createSlide() client method (backend route not built yet) ([36ea11a](https://github.com/TouchFlows/buzzcasting-storage/commit/36ea11a))

### 🩹 Fixes

- Move buzzcasting-utils from devDependencies to dependencies ([18a1fb3](https://github.com/TouchFlows/buzzcasting-storage/commit/18a1fb3))

### 📖 Documentation

- Note Trusted Publisher link is now configured on npmjs.com ([168b6f7](https://github.com/TouchFlows/buzzcasting-storage/commit/168b6f7))

### 🏡 Chore

- Bump dev-tooling deps to close Dependabot-class vulnerabilities ([003756f](https://github.com/TouchFlows/buzzcasting-storage/commit/003756f))
- Migrate to pnpm ([a874bf5](https://github.com/TouchFlows/buzzcasting-storage/commit/a874bf5))
- Use pnpm in the release script, not npm ([d3f89f1](https://github.com/TouchFlows/buzzcasting-storage/commit/d3f89f1))

### 🤖 CI

- Move npm publish into CI, triggered by tag push, via OIDC trusted publishing ([69f1d7f](https://github.com/TouchFlows/buzzcasting-storage/commit/69f1d7f))
- Bump main.yml to Node 22 for pnpm 11.5.2's minimum version ([03af48c](https://github.com/TouchFlows/buzzcasting-storage/commit/03af48c))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.21.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.21.5...v3.21.8)

### 🩹 Fixes

- Local/session storage backends swapped, LocalStorageClient recursion bug ([02001cd](https://github.com/TouchFlows/buzzcasting-storage/commit/02001cd))
- Moderation gating dead code, add local-only message approve ([be4a1e2](https://github.com/TouchFlows/buzzcasting-storage/commit/be4a1e2))
- Widget never unsubscribed from BuzzcastingStorageManager's subscribers map ([aa267a1](https://github.com/TouchFlows/buzzcasting-storage/commit/aa267a1))
- StorePreference() never actually reached the backoffice ([c5a2fcf](https://github.com/TouchFlows/buzzcasting-storage/commit/c5a2fcf))
- Bump buzzcasting-utils range to ^1.13.9 to pick up EVENTS.UNSUBSCRIBE ([4a383e5](https://github.com/TouchFlows/buzzcasting-storage/commit/4a383e5))

### 📖 Documentation

- Mark the buzzcasting-app subscribers duplicate as removed, not just found ([23396a8](https://github.com/TouchFlows/buzzcasting-storage/commit/23396a8))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.21.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.21.4...v3.21.5)

### 🏡 Chore

- **release:** V3.21.4 ([b826083](https://github.com/TouchFlows/buzzcasting-storage/commit/b826083))
- Deps ([3ec55d7](https://github.com/TouchFlows/buzzcasting-storage/commit/3ec55d7))
- Deps ([197026b](https://github.com/TouchFlows/buzzcasting-storage/commit/197026b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.21.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.21.2...v3.21.4)

## v3.21.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.21.1...v3.21.2)

### 🏡 Chore

- **release:** V3.21.1 ([81388d6](https://github.com/TouchFlows/buzzcasting-storage/commit/81388d6))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.21.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.21.0...v3.21.1)

### 🩹 Fixes

- Force code 201 when refresh is true  so that widget data is broadcast ([e0fbff7](https://github.com/TouchFlows/buzzcasting-storage/commit/e0fbff7))

### 🏡 Chore

- **release:** V3.21.0 ([0e6cb2e](https://github.com/TouchFlows/buzzcasting-storage/commit/0e6cb2e))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.21.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.20.0...v3.21.0)

### 🚀 Enhancements

- Force refresh updates, table clear methods ([aa44bd4](https://github.com/TouchFlows/buzzcasting-storage/commit/aa44bd4))

### 🏡 Chore

- **release:** V3.20.0 ([9bc666a](https://github.com/TouchFlows/buzzcasting-storage/commit/9bc666a))

### ❤️ Contributors

- Mark Tamis <mark.tamis@gmail.com>

## v3.20.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.19.4...v3.20.0)

### 🚀 Enhancements

- Add bulk, set, and get accessors ([70ab887](https://github.com/TouchFlows/buzzcasting-storage/commit/70ab887))

### 🏡 Chore

- **release:** V3.19.4 ([b8c9487](https://github.com/TouchFlows/buzzcasting-storage/commit/b8c9487))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.19.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.19.3...v3.19.4)

### 🩹 Fixes

- Typo deleteDashboards ([f366cf6](https://github.com/TouchFlows/buzzcasting-storage/commit/f366cf6))

### 🏡 Chore

- **release:** V3.19.3 ([72be14d](https://github.com/TouchFlows/buzzcasting-storage/commit/72be14d))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.19.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.19.2...v3.19.3)

### 🩹 Fixes

- DeletePresentations typo ([c84b248](https://github.com/TouchFlows/buzzcasting-storage/commit/c84b248))

### 🏡 Chore

- **release:** V3.19.2 ([3aef285](https://github.com/TouchFlows/buzzcasting-storage/commit/3aef285))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.19.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.19.0...v3.19.2)

### 🩹 Fixes

- Remove query param from deleteXXXs ([af39bde](https://github.com/TouchFlows/buzzcasting-storage/commit/af39bde))

### 🏡 Chore

- **release:** V3.19.0 ([1b3af74](https://github.com/TouchFlows/buzzcasting-storage/commit/1b3af74))
- **release:** V3.19.1 ([dca50bb](https://github.com/TouchFlows/buzzcasting-storage/commit/dca50bb))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.19.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.19.0...v3.19.1)

## v3.19.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.18.4...v3.19.0)

### 🚀 Enhancements

- Add delete methods ([e192221](https://github.com/TouchFlows/buzzcasting-storage/commit/e192221))

### 🏡 Chore

- **release:** V3.18.4 ([07944ee](https://github.com/TouchFlows/buzzcasting-storage/commit/07944ee))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.18.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.18.2...v3.18.4)

### 🩹 Fixes

- Rename idb hashes to hashtable ([7bf6112](https://github.com/TouchFlows/buzzcasting-storage/commit/7bf6112))

### 🏡 Chore

- **release:** V3.18.2 ([882a25e](https://github.com/TouchFlows/buzzcasting-storage/commit/882a25e))
- **release:** V3.18.3 ([1bc5c36](https://github.com/TouchFlows/buzzcasting-storage/commit/1bc5c36))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.18.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.18.2...v3.18.3)

## v3.18.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.18.0...v3.18.2)

### 🩹 Fixes

- Hashes table remove presentation id ([d5abff1](https://github.com/TouchFlows/buzzcasting-storage/commit/d5abff1))

### 🏡 Chore

- **release:** V3.18.0 ([ac80754](https://github.com/TouchFlows/buzzcasting-storage/commit/ac80754))
- **release:** V3.18.1 ([b855cda](https://github.com/TouchFlows/buzzcasting-storage/commit/b855cda))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.18.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.18.0...v3.18.1)

## v3.18.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.17.5...v3.18.0)

### 🚀 Enhancements

- Add period for messages ([7e485a2](https://github.com/TouchFlows/buzzcasting-storage/commit/7e485a2))

### 🏡 Chore

- **release:** V3.17.5 ([a8ad4f7](https://github.com/TouchFlows/buzzcasting-storage/commit/a8ad4f7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.17.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.17.4...v3.17.5)

### 🩹 Fixes

- Hashes table as string in dexi ([31c8635](https://github.com/TouchFlows/buzzcasting-storage/commit/31c8635))

### 🏡 Chore

- **release:** V3.17.4 ([c20e26b](https://github.com/TouchFlows/buzzcasting-storage/commit/c20e26b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.17.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.17.3...v3.17.4)

### 🩹 Fixes

- API enum hashes ([68c9af9](https://github.com/TouchFlows/buzzcasting-storage/commit/68c9af9))

### 🏡 Chore

- **release:** V3.17.3 ([303603c](https://github.com/TouchFlows/buzzcasting-storage/commit/303603c))
- **release:** V3.17.3 ([7a5047b](https://github.com/TouchFlows/buzzcasting-storage/commit/7a5047b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.17.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.17.3...v3.17.3)

## v3.17.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.17.2...v3.17.3)

### 🩹 Fixes

- Hash idb table to hashes for when upgrading ([fc95f9d](https://github.com/TouchFlows/buzzcasting-storage/commit/fc95f9d))

### 🏡 Chore

- **release:** V3.17.2 ([472de41](https://github.com/TouchFlows/buzzcasting-storage/commit/472de41))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.17.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.17.1...v3.17.2)

### 🩹 Fixes

- Dexie hashing ([d30607b](https://github.com/TouchFlows/buzzcasting-storage/commit/d30607b))

### 🏡 Chore

- **release:** V3.17.1 ([2becb34](https://github.com/TouchFlows/buzzcasting-storage/commit/2becb34))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.17.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.17.0...v3.17.1)

### 🏡 Chore

- **release:** V3.17.0 ([57e64e1](https://github.com/TouchFlows/buzzcasting-storage/commit/57e64e1))
- Deps buzzcasting-utils ([90ccddb](https://github.com/TouchFlows/buzzcasting-storage/commit/90ccddb))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.17.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.16.1...v3.17.0)

### 🚀 Enhancements

- Update hash logic ([c4ac4a0](https://github.com/TouchFlows/buzzcasting-storage/commit/c4ac4a0))

### 🏡 Chore

- **release:** V3.16.1 ([c3083c3](https://github.com/TouchFlows/buzzcasting-storage/commit/c3083c3))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.16.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.16.0...v3.16.1)

### 🩹 Fixes

- Start stream on EVENTS.STREAM ([9d9ad1e](https://github.com/TouchFlows/buzzcasting-storage/commit/9d9ad1e))

### 🏡 Chore

- **release:** V3.16.0 ([9e07ee7](https://github.com/TouchFlows/buzzcasting-storage/commit/9e07ee7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.16.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.14...v3.16.0)

### 🚀 Enhancements

- Send ndjson ([de49bd1](https://github.com/TouchFlows/buzzcasting-storage/commit/de49bd1))

### 🏡 Chore

- **release:** V3.15.14 ([ccbeb59](https://github.com/TouchFlows/buzzcasting-storage/commit/ccbeb59))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.14

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.13...v3.15.14)

### 🩹 Fixes

- DlearCards to all storages ([4b47d88](https://github.com/TouchFlows/buzzcasting-storage/commit/4b47d88))

### 🏡 Chore

- **release:** V3.15.13 ([83d48a7](https://github.com/TouchFlows/buzzcasting-storage/commit/83d48a7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.13

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.12...v3.15.13)

### 🏡 Chore

- **release:** V3.15.12 ([0bd591e](https://github.com/TouchFlows/buzzcasting-storage/commit/0bd591e))
- Dexie,  clear card hashes added ([1af443b](https://github.com/TouchFlows/buzzcasting-storage/commit/1af443b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.12

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.11...v3.15.12)

## v3.15.11

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.10...v3.15.11)

### 🩹 Fixes

- Log channel ([927d80b](https://github.com/TouchFlows/buzzcasting-storage/commit/927d80b))

### 🏡 Chore

- **release:** V3.15.10 ([bc50504](https://github.com/TouchFlows/buzzcasting-storage/commit/bc50504))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.10

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.9...v3.15.10)

### 🩹 Fixes

- Log ([08f91eb](https://github.com/TouchFlows/buzzcasting-storage/commit/08f91eb))

### 🏡 Chore

- **release:** V3.15.9 ([952a17d](https://github.com/TouchFlows/buzzcasting-storage/commit/952a17d))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.9

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.8...v3.15.9)

### 🏡 Chore

- **release:** V3.15.8 ([5e0b81f](https://github.com/TouchFlows/buzzcasting-storage/commit/5e0b81f))
- Deps ([996f79b](https://github.com/TouchFlows/buzzcasting-storage/commit/996f79b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.7...v3.15.8)

### 🏡 Chore

- **release:** V3.15.7 ([177ad5b](https://github.com/TouchFlows/buzzcasting-storage/commit/177ad5b))
- Deps ([6a97c93](https://github.com/TouchFlows/buzzcasting-storage/commit/6a97c93))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.6...v3.15.7)

### 🏡 Chore

- **release:** V3.15.6 ([f7bdc0c](https://github.com/TouchFlows/buzzcasting-storage/commit/f7bdc0c))
- Deps utils, api prep for ndjson ([385dedf](https://github.com/TouchFlows/buzzcasting-storage/commit/385dedf))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.5...v3.15.6)

### 🩹 Fixes

- Do not subscribe or make call if no dashboard widget and type ([55a1132](https://github.com/TouchFlows/buzzcasting-storage/commit/55a1132))

### 🏡 Chore

- **release:** V3.15.5 ([2efc34d](https://github.com/TouchFlows/buzzcasting-storage/commit/2efc34d))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.4...v3.15.5)

### 🩹 Fixes

- Dexie getPreferences wrong table ([5b730df](https://github.com/TouchFlows/buzzcasting-storage/commit/5b730df))

### 🏡 Chore

- **release:** V3.15.4 ([fa59eae](https://github.com/TouchFlows/buzzcasting-storage/commit/fa59eae))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.3...v3.15.4)

### 🩹 Fixes

- __ interface ([8d3c559](https://github.com/TouchFlows/buzzcasting-storage/commit/8d3c559))

### 🏡 Chore

- **release:** V3.15.3 ([e60aba1](https://github.com/TouchFlows/buzzcasting-storage/commit/e60aba1))
- Deps ([e4df54b](https://github.com/TouchFlows/buzzcasting-storage/commit/e4df54b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.2...v3.15.3)

### 🏡 Chore

- **release:** V3.15.2 ([0ca400f](https://github.com/TouchFlows/buzzcasting-storage/commit/0ca400f))
- Deps ([c0b7012](https://github.com/TouchFlows/buzzcasting-storage/commit/c0b7012))
- Deps ([0a2f5fb](https://github.com/TouchFlows/buzzcasting-storage/commit/0a2f5fb))
- Deps ([02d4e82](https://github.com/TouchFlows/buzzcasting-storage/commit/02d4e82))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.1...v3.15.2)

### 🩹 Fixes

- Install deps & release ([b80e79f](https://github.com/TouchFlows/buzzcasting-storage/commit/b80e79f))

### 🏡 Chore

- **release:** V3.15.1 ([a718240](https://github.com/TouchFlows/buzzcasting-storage/commit/a718240))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.15.0...v3.15.1)

### 🏡 Chore

- **release:** V3.15.0 ([0f454e0](https://github.com/TouchFlows/buzzcasting-storage/commit/0f454e0))
- Deps bc-utils ([d7c416a](https://github.com/TouchFlows/buzzcasting-storage/commit/d7c416a))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.15.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.14.6...v3.15.0)

### 🚀 Enhancements

- Hash management for updates ([1cda42c](https://github.com/TouchFlows/buzzcasting-storage/commit/1cda42c))

### 🏡 Chore

- **release:** V3.14.6 ([cb6cc7a](https://github.com/TouchFlows/buzzcasting-storage/commit/cb6cc7a))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.14.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.14.5...v3.14.6)

### 🩹 Fixes

- Widget debug message ([f29d090](https://github.com/TouchFlows/buzzcasting-storage/commit/f29d090))

### 🏡 Chore

- **release:** V3.14.5 ([b11eaaf](https://github.com/TouchFlows/buzzcasting-storage/commit/b11eaaf))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.14.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.14.4...v3.14.5)

### 🏡 Chore

- **release:** V3.14.4 ([98b0837](https://github.com/TouchFlows/buzzcasting-storage/commit/98b0837))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.14.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.14.3...v3.14.4)

### 🏡 Chore

- **release:** V3.14.3 ([6a93983](https://github.com/TouchFlows/buzzcasting-storage/commit/6a93983))
- Deps & cleanup- remove ts-ignore ([0c18b1a](https://github.com/TouchFlows/buzzcasting-storage/commit/0c18b1a))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.14.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.14.2...v3.14.3)

### 🩹 Fixes

- Visible and approve on dexie getMessages ([e68641d](https://github.com/TouchFlows/buzzcasting-storage/commit/e68641d))
- Friendly errors ([8843a7d](https://github.com/TouchFlows/buzzcasting-storage/commit/8843a7d))

### 🏡 Chore

- **release:** V3.14.2 ([8dcebbf](https://github.com/TouchFlows/buzzcasting-storage/commit/8dcebbf))
- Deps ([2798096](https://github.com/TouchFlows/buzzcasting-storage/commit/2798096))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.14.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.14.1...v3.14.2)

### 🩹 Fixes

- Export IDynamics ([f622e7b](https://github.com/TouchFlows/buzzcasting-storage/commit/f622e7b))

### 🏡 Chore

- **release:** V3.14.1 ([8af0371](https://github.com/TouchFlows/buzzcasting-storage/commit/8af0371))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.14.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.14.0...v3.14.1)

## v3.14.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.13.0...v3.14.0)

### 🚀 Enhancements

- Add/delete subscribers ([93b16de](https://github.com/TouchFlows/buzzcasting-storage/commit/93b16de))

### 🏡 Chore

- **release:** V3.13.0 ([aa53b1e](https://github.com/TouchFlows/buzzcasting-storage/commit/aa53b1e))
- Deps ([f49d860](https://github.com/TouchFlows/buzzcasting-storage/commit/f49d860))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.13.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.8...v3.13.0)

### 🚀 Enhancements

- Dexie geslide return simplified ([17a657c](https://github.com/TouchFlows/buzzcasting-storage/commit/17a657c))

### 🏡 Chore

- **release:** V3.12.8 ([cc51116](https://github.com/TouchFlows/buzzcasting-storage/commit/cc51116))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.7...v3.12.8)

### 🏡 Chore

- **release:** V3.12.7 ([9e1db1d](https://github.com/TouchFlows/buzzcasting-storage/commit/9e1db1d))
- Deps ([3905477](https://github.com/TouchFlows/buzzcasting-storage/commit/3905477))
- Deps ([8f878e1](https://github.com/TouchFlows/buzzcasting-storage/commit/8f878e1))
- Deps ([454adfc](https://github.com/TouchFlows/buzzcasting-storage/commit/454adfc))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.6...v3.12.7)

### 🩹 Fixes

- Load presentation slides from  dexie ([8e95a74](https://github.com/TouchFlows/buzzcasting-storage/commit/8e95a74))

### 🏡 Chore

- **release:** V3.12.6 ([401b533](https://github.com/TouchFlows/buzzcasting-storage/commit/401b533))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.5...v3.12.6)

### 🏡 Chore

- **release:** V3.12.5 ([95d8b2d](https://github.com/TouchFlows/buzzcasting-storage/commit/95d8b2d))
- Deps ([a327091](https://github.com/TouchFlows/buzzcasting-storage/commit/a327091))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.4...v3.12.5)

### 🩹 Fixes

- Load slides, presentations, preferences ([20b361e](https://github.com/TouchFlows/buzzcasting-storage/commit/20b361e))

### 🏡 Chore

- **release:** V3.12.4 ([b312142](https://github.com/TouchFlows/buzzcasting-storage/commit/b312142))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.3...v3.12.4)

### 🩹 Fixes

- Get slides of presentation ([609ec3f](https://github.com/TouchFlows/buzzcasting-storage/commit/609ec3f))

### 🏡 Chore

- **release:** V3.12.3 ([f09a0e6](https://github.com/TouchFlows/buzzcasting-storage/commit/f09a0e6))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.2...v3.12.3)

### 🩹 Fixes

- StoreImage remove foldername ([2018a58](https://github.com/TouchFlows/buzzcasting-storage/commit/2018a58))

### 🏡 Chore

- **release:** V3.12.2 ([6734909](https://github.com/TouchFlows/buzzcasting-storage/commit/6734909))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.1...v3.12.2)

### 🩹 Fixes

- Store image take folder name from image ([15c931a](https://github.com/TouchFlows/buzzcasting-storage/commit/15c931a))

### 🏡 Chore

- **release:** V3.12.1 ([d78e52a](https://github.com/TouchFlows/buzzcasting-storage/commit/d78e52a))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.12.0...v3.12.1)

### 🩹 Fixes

- Add folder param fo image get, put, delete ([a42f0c5](https://github.com/TouchFlows/buzzcasting-storage/commit/a42f0c5))

### 🏡 Chore

- **release:** V3.12.0 ([007dd56](https://github.com/TouchFlows/buzzcasting-storage/commit/007dd56))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.12.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.11.6...v3.12.0)

### 🚀 Enhancements

- Handle cdn images ([b8506c0](https://github.com/TouchFlows/buzzcasting-storage/commit/b8506c0))

### 🏡 Chore

- **release:** V3.11.6 ([1c1772a](https://github.com/TouchFlows/buzzcasting-storage/commit/1c1772a))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.11.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.11.5...v3.11.6)

### 🏡 Chore

- **release:** V3.11.5 ([37d1bfb](https://github.com/TouchFlows/buzzcasting-storage/commit/37d1bfb))
- Deps & set widget cheannel to presentation id ([b16778d](https://github.com/TouchFlows/buzzcasting-storage/commit/b16778d))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.11.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.11.4...v3.11.5)

### 🩹 Fixes

- GetImages id filter ([368f482](https://github.com/TouchFlows/buzzcasting-storage/commit/368f482))

### 🏡 Chore

- **release:** V3.11.4 ([55f9264](https://github.com/TouchFlows/buzzcasting-storage/commit/55f9264))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.11.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.11.3...v3.11.4)

### 🩹 Fixes

- Api storeImage takes FormData ([48cb779](https://github.com/TouchFlows/buzzcasting-storage/commit/48cb779))

### 🏡 Chore

- **release:** V3.11.3 ([17a6af7](https://github.com/TouchFlows/buzzcasting-storage/commit/17a6af7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.11.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.11.2...v3.11.3)

### 🩹 Fixes

- Add Fileheaders ([c99c3bf](https://github.com/TouchFlows/buzzcasting-storage/commit/c99c3bf))

### 🏡 Chore

- **release:** V3.11.2 ([4ac8f20](https://github.com/TouchFlows/buzzcasting-storage/commit/4ac8f20))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.11.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.11.1...v3.11.2)

### 🩹 Fixes

- Change api storeImage from PUT to POST ([a6aa830](https://github.com/TouchFlows/buzzcasting-storage/commit/a6aa830))

### 🏡 Chore

- **release:** V3.11.1 ([6463d46](https://github.com/TouchFlows/buzzcasting-storage/commit/6463d46))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.11.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.11.0...v3.11.1)

### 🩹 Fixes

- Api.storeImage ([bd4abb7](https://github.com/TouchFlows/buzzcasting-storage/commit/bd4abb7))

### 🏡 Chore

- **release:** V3.11.0 ([b666802](https://github.com/TouchFlows/buzzcasting-storage/commit/b666802))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.11.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.10.0...v3.11.0)

### 🚀 Enhancements

- Image handling in storage ([24ea36f](https://github.com/TouchFlows/buzzcasting-storage/commit/24ea36f))

### 🩹 Fixes

- Import cleanup in api.ts ([0ab5835](https://github.com/TouchFlows/buzzcasting-storage/commit/0ab5835))

### 🏡 Chore

- **release:** V3.10.0 ([aea915e](https://github.com/TouchFlows/buzzcasting-storage/commit/aea915e))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.10.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.15...v3.10.0)

### 🚀 Enhancements

- Images on cdn ([8002710](https://github.com/TouchFlows/buzzcasting-storage/commit/8002710))

### 🏡 Chore

- **release:** V3.9.15 ([843b7bf](https://github.com/TouchFlows/buzzcasting-storage/commit/843b7bf))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.15

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.14...v3.9.15)

### 🏡 Chore

- **release:** V3.9.14 ([d3b72cf](https://github.com/TouchFlows/buzzcasting-storage/commit/d3b72cf))
- Deps ([6128c41](https://github.com/TouchFlows/buzzcasting-storage/commit/6128c41))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.14

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.13...v3.9.14)

### 🩹 Fixes

- Bc utils ICloud ([178be25](https://github.com/TouchFlows/buzzcasting-storage/commit/178be25))

### 🏡 Chore

- **release:** V3.9.13 ([5caef3f](https://github.com/TouchFlows/buzzcasting-storage/commit/5caef3f))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.13

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.12...v3.9.13)

### 🏡 Chore

- **release:** V3.9.12 ([e4eb649](https://github.com/TouchFlows/buzzcasting-storage/commit/e4eb649))
- Deps bc utils ([4651ab7](https://github.com/TouchFlows/buzzcasting-storage/commit/4651ab7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.12

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.11...v3.9.12)

### 🏡 Chore

- **release:** V3.9.11 ([11bd829](https://github.com/TouchFlows/buzzcasting-storage/commit/11bd829))
- Deps ([6603b42](https://github.com/TouchFlows/buzzcasting-storage/commit/6603b42))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.11

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.10...v3.9.11)

## v3.9.10

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.9...v3.9.10)

### 🩹 Fixes

- Loadslide json ([0912574](https://github.com/TouchFlows/buzzcasting-storage/commit/0912574))

### 🏡 Chore

- **release:** V3.9.9 ([18a1909](https://github.com/TouchFlows/buzzcasting-storage/commit/18a1909))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.9

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.8...v3.9.9)

### 🩹 Fixes

- Hash of 'none' when no messages retrieved ([4c21d1b](https://github.com/TouchFlows/buzzcasting-storage/commit/4c21d1b))

### 🏡 Chore

- **release:** V3.9.8 ([0ed7dd6](https://github.com/TouchFlows/buzzcasting-storage/commit/0ed7dd6))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.7...v3.9.8)

### 🏡 Chore

- **release:** V3.9.7 ([8c40457](https://github.com/TouchFlows/buzzcasting-storage/commit/8c40457))
- Deps ([9e4e87e](https://github.com/TouchFlows/buzzcasting-storage/commit/9e4e87e))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.6...v3.9.7)

### 🩹 Fixes

- Inttostring formatting ([ca96742](https://github.com/TouchFlows/buzzcasting-storage/commit/ca96742))

### 🏡 Chore

- **release:** V3.9.6 ([ea4cf31](https://github.com/TouchFlows/buzzcasting-storage/commit/ea4cf31))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.5...v3.9.6)

### 🏡 Chore

- **release:** V3.9.5 ([d9311a7](https://github.com/TouchFlows/buzzcasting-storage/commit/d9311a7))
- Deps ([178583c](https://github.com/TouchFlows/buzzcasting-storage/commit/178583c))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.4...v3.9.5)

### 🩹 Fixes

- Cloud check widget id ([d33f594](https://github.com/TouchFlows/buzzcasting-storage/commit/d33f594))

### 🏡 Chore

- **release:** V3.9.4 ([6956bf1](https://github.com/TouchFlows/buzzcasting-storage/commit/6956bf1))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.3...v3.9.4)

### 🩹 Fixes

- Check for empty widget id ([e5177be](https://github.com/TouchFlows/buzzcasting-storage/commit/e5177be))

### 🏡 Chore

- **release:** V3.9.3 ([3d56e79](https://github.com/TouchFlows/buzzcasting-storage/commit/3d56e79))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.2...v3.9.3)

### 🏡 Chore

- **release:** V3.9.2 ([a3ee5ab](https://github.com/TouchFlows/buzzcasting-storage/commit/a3ee5ab))
- Deps ([127e605](https://github.com/TouchFlows/buzzcasting-storage/commit/127e605))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.1...v3.9.2)

### 🩹 Fixes

- Dexie set dashboard ([2a31798](https://github.com/TouchFlows/buzzcasting-storage/commit/2a31798))

### 🏡 Chore

- **release:** V3.9.1 ([4e88b62](https://github.com/TouchFlows/buzzcasting-storage/commit/4e88b62))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.9.0...v3.9.1)

### 🏡 Chore

- **release:** V3.9.0 ([5672042](https://github.com/TouchFlows/buzzcasting-storage/commit/5672042))
- Deps ([45ac33e](https://github.com/TouchFlows/buzzcasting-storage/commit/45ac33e))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.9.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.8.0...v3.9.0)

### 🚀 Enhancements

- Dist ([a716984](https://github.com/TouchFlows/buzzcasting-storage/commit/a716984))

### 🏡 Chore

- **release:** V3.8.0 ([24f9278](https://github.com/TouchFlows/buzzcasting-storage/commit/24f9278))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.8.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.8...v3.8.0)

### 🚀 Enhancements

- Logging improvements ([ba187b5](https://github.com/TouchFlows/buzzcasting-storage/commit/ba187b5))

### 🏡 Chore

- **release:** V3.7.8 ([b638433](https://github.com/TouchFlows/buzzcasting-storage/commit/b638433))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.7...v3.7.8)

### 🩹 Fixes

- Logging cleanup ([799e399](https://github.com/TouchFlows/buzzcasting-storage/commit/799e399))

### 🏡 Chore

- **release:** V3.7.7 ([4e2bb36](https://github.com/TouchFlows/buzzcasting-storage/commit/4e2bb36))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.6...v3.7.7)

### 🩹 Fixes

- Logging, only do widget callback if success ([77ed626](https://github.com/TouchFlows/buzzcasting-storage/commit/77ed626))

### 🏡 Chore

- **release:** V3.7.6 ([250bcb5](https://github.com/TouchFlows/buzzcasting-storage/commit/250bcb5))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.5...v3.7.6)

### 🩹 Fixes

- Widgets uodate logging ([1a9c9c2](https://github.com/TouchFlows/buzzcasting-storage/commit/1a9c9c2))

### 🏡 Chore

- **release:** V3.7.5 ([aca6de7](https://github.com/TouchFlows/buzzcasting-storage/commit/aca6de7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.4...v3.7.5)

### 🩹 Fixes

- Add topcs to api query ([3d752a0](https://github.com/TouchFlows/buzzcasting-storage/commit/3d752a0))

### 🏡 Chore

- **release:** V3.7.4 ([67d772d](https://github.com/TouchFlows/buzzcasting-storage/commit/67d772d))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.3...v3.7.4)

### 🩹 Fixes

- Add topic array to message ([9dd0cd8](https://github.com/TouchFlows/buzzcasting-storage/commit/9dd0cd8))

### 🏡 Chore

- **release:** V3.7.3 ([f7ab6c4](https://github.com/TouchFlows/buzzcasting-storage/commit/f7ab6c4))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.2...v3.7.3)

### 🏡 Chore

- **release:** V3.7.2 ([12bde20](https://github.com/TouchFlows/buzzcasting-storage/commit/12bde20))
- Deps ([4769a32](https://github.com/TouchFlows/buzzcasting-storage/commit/4769a32))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.1...v3.7.2)

### 🩹 Fixes

- SetMessages timing ([39b6423](https://github.com/TouchFlows/buzzcasting-storage/commit/39b6423))

### 🏡 Chore

- **release:** V3.7.1 ([b7e7096](https://github.com/TouchFlows/buzzcasting-storage/commit/b7e7096))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.7.0...v3.7.1)

### 🩹 Fixes

- Widget update & logging ([02830e3](https://github.com/TouchFlows/buzzcasting-storage/commit/02830e3))

### 🏡 Chore

- **release:** V3.7.0 ([c9ce7de](https://github.com/TouchFlows/buzzcasting-storage/commit/c9ce7de))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.7.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.6.2...v3.7.0)

### 🚀 Enhancements

- Load & get pres, slides, widgets ([97282d6](https://github.com/TouchFlows/buzzcasting-storage/commit/97282d6))

### 🏡 Chore

- **release:** V3.6.2 ([c97cc27](https://github.com/TouchFlows/buzzcasting-storage/commit/c97cc27))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.6.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.6.1...v3.6.2)

### 🩹 Fixes

- Revert to no check on globalworker instance ([e5a0619](https://github.com/TouchFlows/buzzcasting-storage/commit/e5a0619))
- Subscribers array not populating => now in update ([2d3cbbd](https://github.com/TouchFlows/buzzcasting-storage/commit/2d3cbbd))
- Remove debug logging ([0dd3247](https://github.com/TouchFlows/buzzcasting-storage/commit/0dd3247))

### 🏡 Chore

- **release:** V3.6.1 ([fbb5cc3](https://github.com/TouchFlows/buzzcasting-storage/commit/fbb5cc3))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.6.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.6.0...v3.6.1)

### 🩹 Fixes

- Revert to no check on globalworker instance ([e5a0619](https://github.com/TouchFlows/buzzcasting-storage/commit/e5a0619))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.6.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.8...v3.6.0)

### 🚀 Enhancements

- Better debug messages ([57891a7](https://github.com/TouchFlows/buzzcasting-storage/commit/57891a7))

### ❤️ Contributors

- Mark Tamis <mark.tamis@gmail.com>

## v3.5.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.7...v3.5.8)

### 🩹 Fixes

- Debug info on series and cloud get from  storage ([ec80f02](https://github.com/TouchFlows/buzzcasting-storage/commit/ec80f02))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.5.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.6...v3.5.7)

## v3.5.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.5...v3.5.6)

### 🩹 Fixes

- Rollback WorkerGlobaScope ([4a59218](https://github.com/TouchFlows/buzzcasting-storage/commit/4a59218))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.5.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.4...v3.5.5)

### 🩹 Fixes

- WorkerGlobalScope ([8e8c283](https://github.com/TouchFlows/buzzcasting-storage/commit/8e8c283))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.5.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.3...v3.5.4)

### 🩹 Fixes

- Return query in api error ([23734be](https://github.com/TouchFlows/buzzcasting-storage/commit/23734be))
- Config settings vite ([5dfe214](https://github.com/TouchFlows/buzzcasting-storage/commit/5dfe214))

### ❤️ Contributors

- Mark Tamis ([@marktamis](https://github.com/marktamis))

## v3.5.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.2...v3.5.3)

### 🩹 Fixes

- SwitchPresentation event const ([39af238](https://github.com/TouchFlows/buzzcasting-storage/commit/39af238))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.5.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.1...v3.5.2)

### 🩹 Fixes

- IStorageOptions ([7bf793b](https://github.com/TouchFlows/buzzcasting-storage/commit/7bf793b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.5.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.5.0...v3.5.1)

### 🩹 Fixes

- Api loadWidgets ([f67d33f](https://github.com/TouchFlows/buzzcasting-storage/commit/f67d33f))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.5.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.4.1...v3.5.0)

### 🚀 Enhancements

- Dashoarb & widget api/sm ([dffde3c](https://github.com/TouchFlows/buzzcasting-storage/commit/dffde3c))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.4.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.4.0...v3.4.1)

### 🩹 Fixes

- LoadWidgets ([3c44df1](https://github.com/TouchFlows/buzzcasting-storage/commit/3c44df1))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.4.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.3.0...v3.4.0)

### 🚀 Enhancements

- Preferences, slides, presentations ([13d4d66](https://github.com/TouchFlows/buzzcasting-storage/commit/13d4d66))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.3.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.2.6...v3.3.0)

### 🚀 Enhancements

- Load/sore slide ([48bb30d](https://github.com/TouchFlows/buzzcasting-storage/commit/48bb30d))

### 🩹 Fixes

- Remove API constant from api.ts ([ace3cd1](https://github.com/TouchFlows/buzzcasting-storage/commit/ace3cd1))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.2.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.2.5...v3.2.6)

## v3.2.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.2.4...v3.2.5)

### 🩹 Fixes

- Sender title & name handling ([71af5b1](https://github.com/TouchFlows/buzzcasting-storage/commit/71af5b1))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.2.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.2.3...v3.2.4)

### 🏡 Chore

- **release:** V3.2.3 ([e47e013](https://github.com/TouchFlows/buzzcasting-storage/commit/e47e013))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.2.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.2.2...v3.2.3)

## v3.2.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.21...v3.2.2)

### 🏡 Chore

- **release:** V3.0.23 ([4254f9d](https://github.com/TouchFlows/buzzcasting-storage/commit/4254f9d))
- **release:** V3.0.24 ([22f951c](https://github.com/TouchFlows/buzzcasting-storage/commit/22f951c))
- **release:** V3.1.3 ([74f0cfa](https://github.com/TouchFlows/buzzcasting-storage/commit/74f0cfa))
- **release:** V3.2.1 ([0caa570](https://github.com/TouchFlows/buzzcasting-storage/commit/0caa570))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.2.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.1.3...v3.2.1)

## v3.0.20

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.19...v3.0.20)

## v3.0.19

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.18...v3.0.19)

## v3.0.18

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.17...v3.0.18)

## v3.0.17

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.16...v3.0.17)

### 🩹 Fixes

- Update not firing due to compiler error ([003b157](https://github.com/TouchFlows/buzzcasting-storage/commit/003b157))

### 🏡 Chore

- **release:** V3.0.16 ([79ac8a0](https://github.com/TouchFlows/buzzcasting-storage/commit/79ac8a0))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.0.16

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.15...v3.0.16)

## v3.0.15

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.14...v3.0.15)

## v3.0.14

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.13...v3.0.14)

## v3.0.13

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.12...v3.0.13)

## v3.0.12

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.11...v3.0.12)

## v3.0.11

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.10...v3.0.11)

## v3.0.10

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.9...v3.0.10)

### 🩹 Fixes

- Include query params in api call result ([eb48656](https://github.com/TouchFlows/buzzcasting-storage/commit/eb48656))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.0.9

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.8...v3.0.9)

### 🩹 Fixes

- SetSeries, setMessages, setCloud in dexi ([fe89028](https://github.com/TouchFlows/buzzcasting-storage/commit/fe89028))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.0.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.7...v3.0.8)

## v3.0.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.6...v3.0.7)

### 🩹 Fixes

- Widget setData not receiving messages due to data.data being sent ([7585a20](https://github.com/TouchFlows/buzzcasting-storage/commit/7585a20))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.0.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.5...v3.0.6)

### 🩹 Fixes

- Modify to read data field ([a33928d](https://github.com/TouchFlows/buzzcasting-storage/commit/a33928d))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.0.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.4...v3.0.5)

## v3.0.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.3...v3.0.4)

### 🩹 Fixes

- Widget update remove 204 if no update ([fbf86d0](https://github.com/TouchFlows/buzzcasting-storage/commit/fbf86d0))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.0.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v3.0.2...v3.0.3)

### 🩹 Fixes

- Widget query params ([89b6a60](https://github.com/TouchFlows/buzzcasting-storage/commit/89b6a60))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v3.0.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.27...v3.0.2)

## v2.16.27

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.26...v2.16.27)

## v2.16.26

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.25...v2.16.26)

## v2.16.25

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.24...v2.16.25)

### 🩹 Fixes

- Deep-merge ([39d3a40](https://github.com/TouchFlows/buzzcasting-storage/commit/39d3a40))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.24

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.23...v2.16.24)

## v2.16.23

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.22...v2.16.23)

## v2.16.22

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.21...v2.16.22)

### 🏡 Chore

- **release:** V2.16.21 ([8c0d1d8](https://github.com/TouchFlows/buzzcasting-storage/commit/8c0d1d8))
- Deps & event constants ([0cd2731](https://github.com/TouchFlows/buzzcasting-storage/commit/0cd2731))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.21

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.20...v2.16.21)

## v2.16.20

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.19...v2.16.20)

### 🩹 Fixes

- Hide message ([cd704f9](https://github.com/TouchFlows/buzzcasting-storage/commit/cd704f9))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.19

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.18...v2.16.19)

### 🩹 Fixes

- Message visibility ([fcefb6b](https://github.com/TouchFlows/buzzcasting-storage/commit/fcefb6b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.18

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.17...v2.16.18)

### 🩹 Fixes

- Dexi visi ([47e1382](https://github.com/TouchFlows/buzzcasting-storage/commit/47e1382))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.17

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.16...v2.16.17)

### 🩹 Fixes

- Dexi visibility ([a6fd1e0](https://github.com/TouchFlows/buzzcasting-storage/commit/a6fd1e0))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.16

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.15...v2.16.16)

## v2.16.15

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.14...v2.16.15)

### 🩹 Fixes

- Visibilty must be a number ([b70fec1](https://github.com/TouchFlows/buzzcasting-storage/commit/b70fec1))
- Visible ([d4f3a4f](https://github.com/TouchFlows/buzzcasting-storage/commit/d4f3a4f))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.14

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.13...v2.16.14)

## v2.16.13

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.12...v2.16.13)

### 🩹 Fixes

- HideMessage ([9d092a3](https://github.com/TouchFlows/buzzcasting-storage/commit/9d092a3))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.12

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.10...v2.16.12)

### 🩹 Fixes

- Store message in dexie if not null ([6ba6142](https://github.com/TouchFlows/buzzcasting-storage/commit/6ba6142))
- Clean messages of null values ([9e24b22](https://github.com/TouchFlows/buzzcasting-storage/commit/9e24b22))

### 🏡 Chore

- **release:** V2.16.10 ([5cd9e27](https://github.com/TouchFlows/buzzcasting-storage/commit/5cd9e27))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.11

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.10...v2.16.11)

## v2.16.10

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.9...v2.16.10)

### 🩹 Fixes

- Store message in dexie if not null ([6ba6142](https://github.com/TouchFlows/buzzcasting-storage/commit/6ba6142))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.9

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.8...v2.16.9)

## v2.16.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.7...v2.16.8)

## v2.16.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.6...v2.16.7)

### 🩹 Fixes

- Format-contents & deps ([14f7e18](https://github.com/TouchFlows/buzzcasting-storage/commit/14f7e18))

### 🏡 Chore

- Deps ([7a0fc97](https://github.com/TouchFlows/buzzcasting-storage/commit/7a0fc97))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.5...v2.16.6)

### 🩹 Fixes

- Sanitize function ([6584dd9](https://github.com/TouchFlows/buzzcasting-storage/commit/6584dd9))
- Sanitize ([2068941](https://github.com/TouchFlows/buzzcasting-storage/commit/2068941))

### 🏡 Chore

- **release:** V2.16.5 ([30dd7c4](https://github.com/TouchFlows/buzzcasting-storage/commit/30dd7c4))
- Deps ([9e61ab8](https://github.com/TouchFlows/buzzcasting-storage/commit/9e61ab8))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.4...v2.16.5)

### 🩹 Fixes

- StoreSlide query structure ([980cfa1](https://github.com/TouchFlows/buzzcasting-storage/commit/980cfa1))

### 🏡 Chore

- Deps ([40d7fbf](https://github.com/TouchFlows/buzzcasting-storage/commit/40d7fbf))
- **release:** V2.16.4 ([4eb5637](https://github.com/TouchFlows/buzzcasting-storage/commit/4eb5637))
- Deps ([633ea88](https://github.com/TouchFlows/buzzcasting-storage/commit/633ea88))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.3...v2.16.4)

### 🩹 Fixes

- StoreSlide query structure ([980cfa1](https://github.com/TouchFlows/buzzcasting-storage/commit/980cfa1))

### 🏡 Chore

- Deps ([40d7fbf](https://github.com/TouchFlows/buzzcasting-storage/commit/40d7fbf))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.2...v2.16.3)

### 🩹 Fixes

- Store slide ([b0e87f0](https://github.com/TouchFlows/buzzcasting-storage/commit/b0e87f0))
- Store & load slide ([93733a0](https://github.com/TouchFlows/buzzcasting-storage/commit/93733a0))

### 🏡 Chore

- **release:** V2.16.2 ([d9ec3e9](https://github.com/TouchFlows/buzzcasting-storage/commit/d9ec3e9))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.16.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.1...v2.16.2)

## v2.16.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.16.0...v2.16.1)

## v2.16.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.9...v2.16.0)

### 🚀 Enhancements

- Add slide load and store ([b301140](https://github.com/TouchFlows/buzzcasting-storage/commit/b301140))

### 🩹 Fixes

- Message topic title ([b1abf2c](https://github.com/TouchFlows/buzzcasting-storage/commit/b1abf2c))
- Error handling for dexie messages ([861c130](https://github.com/TouchFlows/buzzcasting-storage/commit/861c130))
- Dexie error handling ([4cb9e7f](https://github.com/TouchFlows/buzzcasting-storage/commit/4cb9e7f))
- Error handling messages ([b41b6e9](https://github.com/TouchFlows/buzzcasting-storage/commit/b41b6e9))
- Slides load & stoe api path ([5dede72](https://github.com/TouchFlows/buzzcasting-storage/commit/5dede72))

### 🏡 Chore

- **release:** V2.12.8 ([8974e94](https://github.com/TouchFlows/buzzcasting-storage/commit/8974e94))
- **release:** V2.12.9 ([5c21377](https://github.com/TouchFlows/buzzcasting-storage/commit/5c21377))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.9

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.8...v2.12.9)

### 🏡 Chore

- **release:** V2.12.8 ([8974e94](https://github.com/TouchFlows/buzzcasting-storage/commit/8974e94))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.8...v2.12.8)

## v2.12.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.7...v2.12.8)

### 🩹 Fixes

- Content-type for labels ([bd7c073](https://github.com/TouchFlows/buzzcasting-storage/commit/bd7c073))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.6...v2.12.7)

### 🩹 Fixes

- X-www-form for labels ([d694f28](https://github.com/TouchFlows/buzzcasting-storage/commit/d694f28))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.5...v2.12.6)

### 🩹 Fixes

- Clean messages timer and log ([663fad7](https://github.com/TouchFlows/buzzcasting-storage/commit/663fad7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.4...v2.12.5)

### 🩹 Fixes

- Add functions ([0d520eb](https://github.com/TouchFlows/buzzcasting-storage/commit/0d520eb))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.3...v2.12.4)

### 🩹 Fixes

- Clean and hide logging, utility functions ([e21b729](https://github.com/TouchFlows/buzzcasting-storage/commit/e21b729))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.2...v2.12.3)

### 🩹 Fixes

- Separate util functions ([7dfaf16](https://github.com/TouchFlows/buzzcasting-storage/commit/7dfaf16))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.1...v2.12.2)

### 🩹 Fixes

- Brand logo and attached media ([d48f752](https://github.com/TouchFlows/buzzcasting-storage/commit/d48f752))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.12.0...v2.12.1)

### 🩹 Fixes

- HideMessage placeholders ([299f24b](https://github.com/TouchFlows/buzzcasting-storage/commit/299f24b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.12.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.11.7...v2.12.0)

### 🚀 Enhancements

- HideMessage and cleanMessages for Dexie ([8e080da](https://github.com/TouchFlows/buzzcasting-storage/commit/8e080da))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.11.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.11.6...v2.11.7)

### 🩹 Fixes

- New generic functions ([62a44d0](https://github.com/TouchFlows/buzzcasting-storage/commit/62a44d0))
- Anonymize message ([44b6a97](https://github.com/TouchFlows/buzzcasting-storage/commit/44b6a97))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.11.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.11.5...v2.11.6)

### 🩹 Fixes

- Tsc ([29e74c3](https://github.com/TouchFlows/buzzcasting-storage/commit/29e74c3))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.11.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.11.4...v2.11.5)

### 🏡 Chore

- Bump tsc & nodejs ([ce0efd7](https://github.com/TouchFlows/buzzcasting-storage/commit/ce0efd7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.11.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.11.3...v2.11.4)

### 🩹 Fixes

- No-unused-expressions error ([c0d8594](https://github.com/TouchFlows/buzzcasting-storage/commit/c0d8594))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.11.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.11.2...v2.11.3)

### 🩹 Fixes

- Move clearContents to storage ([5021f89](https://github.com/TouchFlows/buzzcasting-storage/commit/5021f89))
- ClearContents ([046dd5e](https://github.com/TouchFlows/buzzcasting-storage/commit/046dd5e))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.11.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.11.1...v2.11.2)

### 🩹 Fixes

- Api domain for hide messages & labels ([69ab2f8](https://github.com/TouchFlows/buzzcasting-storage/commit/69ab2f8))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.11.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.11.0...v2.11.1)

## v2.11.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.14...v2.11.0)

### 🚀 Enhancements

- Api methods for hiding message and labels ([3d7dc00](https://github.com/TouchFlows/buzzcasting-storage/commit/3d7dc00))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.14

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.13...v2.10.14)

## v2.10.13

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.12...v2.10.13)

### 🩹 Fixes

- IModal timeout property override ([9526dd5](https://github.com/TouchFlows/buzzcasting-storage/commit/9526dd5))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.12

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.11...v2.10.12)

### 🩹 Fixes

- Add constants ([5c19979](https://github.com/TouchFlows/buzzcasting-storage/commit/5c19979))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.11

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.10...v2.10.11)

### 🩹 Fixes

- Undo export ([cd1ba1f](https://github.com/TouchFlows/buzzcasting-storage/commit/cd1ba1f))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.10

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.9...v2.10.10)

### 🩹 Fixes

- Default exports ([09ffa0c](https://github.com/TouchFlows/buzzcasting-storage/commit/09ffa0c))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.9

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.8...v2.10.9)

### 🩹 Fixes

- Export default storage ([a786f10](https://github.com/TouchFlows/buzzcasting-storage/commit/a786f10))
- Constants ([c356e06](https://github.com/TouchFlows/buzzcasting-storage/commit/c356e06))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.7...v2.10.8)

### 🩹 Fixes

- Return when no data ([e180fa6](https://github.com/TouchFlows/buzzcasting-storage/commit/e180fa6))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.6...v2.10.7)

### 🩹 Fixes

- SetData on widget ([9a0b9b9](https://github.com/TouchFlows/buzzcasting-storage/commit/9a0b9b9))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.5...v2.10.6)

## v2.10.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.4...v2.10.5)

### 🩹 Fixes

- Attrs for widget ([6d16216](https://github.com/TouchFlows/buzzcasting-storage/commit/6d16216))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.3...v2.10.4)

### 🏡 Chore

- Bump version ([84b5acf](https://github.com/TouchFlows/buzzcasting-storage/commit/84b5acf))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.2...v2.10.3)

### 🩹 Fixes

- Attributes for widget modal ([9c94b37](https://github.com/TouchFlows/buzzcasting-storage/commit/9c94b37))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.1...v2.10.2)

### 🩹 Fixes

- Props I.O. mergedProps ([c048d50](https://github.com/TouchFlows/buzzcasting-storage/commit/c048d50))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.10.0...v2.10.1)

### 🩹 Fixes

- Read props from element in widget showModal ([e7cfbc1](https://github.com/TouchFlows/buzzcasting-storage/commit/e7cfbc1))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.10.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.9.6...v2.10.0)

### 🚀 Enhancements

- Modal attribute management ([9725b89](https://github.com/TouchFlows/buzzcasting-storage/commit/9725b89))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.9.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.9.5...v2.9.6)

### 🩹 Fixes

- Use propos instead of attributes ([4ea3531](https://github.com/TouchFlows/buzzcasting-storage/commit/4ea3531))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.9.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.9.4...v2.9.5)

### 🩹 Fixes

- Widget util functions ([5efc8cf](https://github.com/TouchFlows/buzzcasting-storage/commit/5efc8cf))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.9.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.9.3...v2.9.4)

### 🩹 Fixes

- Add message approve, star constants ([6721dc4](https://github.com/TouchFlows/buzzcasting-storage/commit/6721dc4))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.9.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.9.2...v2.9.3)

## v2.9.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.9.1...v2.9.2)

### 🩹 Fixes

- ShowModal logging ([f55c5ea](https://github.com/TouchFlows/buzzcasting-storage/commit/f55c5ea))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.9.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.9.0...v2.9.1)

### 🩹 Fixes

- Add generic getData function ([1bc6e57](https://github.com/TouchFlows/buzzcasting-storage/commit/1bc6e57))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.9.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.7.2...v2.9.0)

### 🚀 Enhancements

- Change in widget showModal processing ([0a2f948](https://github.com/TouchFlows/buzzcasting-storage/commit/0a2f948))

### 🏡 Chore

- **release:** V2.8.0 ([b7dd635](https://github.com/TouchFlows/buzzcasting-storage/commit/b7dd635))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.8.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.7.2...v2.8.0)

### 🚀 Enhancements

- Change in widget showModal processing ([0a2f948](https://github.com/TouchFlows/buzzcasting-storage/commit/0a2f948))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.7.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.7.1...v2.7.2)

### 🩹 Fixes

- Add event & css enum vals ([51513ff](https://github.com/TouchFlows/buzzcasting-storage/commit/51513ff))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.7.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.7.0...v2.7.1)

### 🩹 Fixes

- Add event enum values ([351d6bd](https://github.com/TouchFlows/buzzcasting-storage/commit/351d6bd))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.7.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.6.1...v2.7.0)

### 🚀 Enhancements

- Refactor to use enums ([c87fe5f](https://github.com/TouchFlows/buzzcasting-storage/commit/c87fe5f))

### 🩹 Fixes

- Unit test ([7b2b665](https://github.com/TouchFlows/buzzcasting-storage/commit/7b2b665))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.6.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.6.0...v2.6.1)

### 🩹 Fixes

- Remove obligatory props from ISeriesData ([950601e](https://github.com/TouchFlows/buzzcasting-storage/commit/950601e))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.6.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.13...v2.6.0)

### 🚀 Enhancements

- ISeries interfaces and showModal Widget call ([0c6165a](https://github.com/TouchFlows/buzzcasting-storage/commit/0c6165a))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.13

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.12...v2.5.13)

### 🩹 Fixes

- Broadcast widget update was not sending on channel ([f0f7a7a](https://github.com/TouchFlows/buzzcasting-storage/commit/f0f7a7a))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.12

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.10...v2.5.12)

### 🩹 Fixes

- In Reader getSeries not returning series (messages instead) ([353ea5a](https://github.com/TouchFlows/buzzcasting-storage/commit/353ea5a))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.10

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.9...v2.5.10)

### 🩹 Fixes

- Logging output for widget subscribe event ([3e833a7](https://github.com/TouchFlows/buzzcasting-storage/commit/3e833a7))

### 🏡 Chore

- **release:** V2.5.9 ([62a515b](https://github.com/TouchFlows/buzzcasting-storage/commit/62a515b))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.9

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.8...v2.5.9)

### 🩹 Fixes

- Logging output for widget subscribe event ([3e833a7](https://github.com/TouchFlows/buzzcasting-storage/commit/3e833a7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.7...v2.5.8)

### 🩹 Fixes

- ApiData type, Interfaces, widgetParams ([500800c](https://github.com/TouchFlows/buzzcasting-storage/commit/500800c))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.6...v2.5.7)

### 🩹 Fixes

- Add destroy method to widget ([1754bda](https://github.com/TouchFlows/buzzcasting-storage/commit/1754bda))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.5...v2.5.6)

### 🩹 Fixes

- Correct IMessage in dexie ([3d1378c](https://github.com/TouchFlows/buzzcasting-storage/commit/3d1378c))

### 🏡 Chore

- **release:** V2.5.5 ([f76721d](https://github.com/TouchFlows/buzzcasting-storage/commit/f76721d))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.4...v2.5.5)

### 🩹 Fixes

- Correct IMessage in dexie ([3d1378c](https://github.com/TouchFlows/buzzcasting-storage/commit/3d1378c))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.3...v2.5.4)

### 🩹 Fixes

- Interfaces iresponse imessages icloud iseries ([7525b9d](https://github.com/TouchFlows/buzzcasting-storage/commit/7525b9d))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.2...v2.5.3)

### 🩹 Fixes

- Tests ([14faad1](https://github.com/TouchFlows/buzzcasting-storage/commit/14faad1))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.1...v2.5.2)

### 🩹 Fixes

- Add display & monitor to IStorageOptions ([7895567](https://github.com/TouchFlows/buzzcasting-storage/commit/7895567))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.5.0...v2.5.1)

### 🩹 Fixes

- Export data in broadcast message ([3604a36](https://github.com/TouchFlows/buzzcasting-storage/commit/3604a36))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.5.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.4.0...v2.5.0)

### 🚀 Enhancements

- Widget class for components ([19b2a20](https://github.com/TouchFlows/buzzcasting-storage/commit/19b2a20))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.4.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.3.1...v2.4.0)

### 🚀 Enhancements

- Export interfaces ([7fa0023](https://github.com/TouchFlows/buzzcasting-storage/commit/7fa0023))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.3.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.3.0...v2.3.1)

### 🩹 Fixes

- Export constants and interfaces ([8d2538a](https://github.com/TouchFlows/buzzcasting-storage/commit/8d2538a))
- Export interfaces and constants ([fd7adde](https://github.com/TouchFlows/buzzcasting-storage/commit/fd7adde))
- Remove interfaces from default export ([79769b7](https://github.com/TouchFlows/buzzcasting-storage/commit/79769b7))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.3.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.2.0...v2.3.0)

### 🚀 Enhancements

- Merge get and set -> Reader & Manager ([7e997af](https://github.com/TouchFlows/buzzcasting-storage/commit/7e997af))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.2.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.1.2...v2.2.0)

### 🚀 Enhancements

- Improved logging output ([772ccc2](https://github.com/TouchFlows/buzzcasting-storage/commit/772ccc2))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.1.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.1.1...v2.1.2)

## v2.1.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.1.0...v2.1.1)

### 🩹 Fixes

- Missing IQuery export ([effe887](https://github.com/TouchFlows/buzzcasting-storage/commit/effe887))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.1.0

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.0.8...v2.1.0)

### 🚀 Enhancements

- Add has to call to avoid updating widgets ([9403ec1](https://github.com/TouchFlows/buzzcasting-storage/commit/9403ec1))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.0.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.0.2...v2.0.8)

### 🩹 Fixes

- Broadcasting logging ([6ad5760](https://github.com/TouchFlows/buzzcasting-storage/commit/6ad5760))

### 📦 Build

- Remove get accessors ([d9007fb](https://github.com/TouchFlows/buzzcasting-storage/commit/d9007fb))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v2.0.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.0.2...v2.0.7)

## v2.0.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.0.2...v2.0.6)

## v2.0.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.0.2...v2.0.5)

## v2.0.4

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.0.2...v2.0.4)

## v2.0.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.0.2...v2.0.3)

## v2.0.2

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v2.0.1...v2.0.2)

## v2.0.1

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v2.0.1)

## v1.0.13

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.13)

## v1.0.12

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.12)

## v1.0.11

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.11)

## v1.0.10

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.10)

## v1.0.9

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.9)

## v1.0.8

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.8)

## v1.0.7

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.7)

## v1.0.6

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.6)

## v1.0.5

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.3...v1.0.5)

## v1.0.3

[compare changes](https://github.com/TouchFlows/buzzcasting-storage/compare/v1.0.2...v1.0.3)

### 🏡 Chore

- **release:** V1.0.2 ([e6f7ed0](https://github.com/TouchFlows/buzzcasting-storage/commit/e6f7ed0))

### ❤️ Contributors

- Mark Tamis ([@marktamis](http://github.com/marktamis))

## v1.0.2

