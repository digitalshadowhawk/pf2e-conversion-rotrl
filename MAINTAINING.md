## Layout

| Path | What it is |
|---|---|
| `module.json` | Foundry manifest. `version`, `url`, `manifest`, `download` are overwritten at release time; leave `version` at `0.0.0`. |
| `scripts/` (or `src/`) | Runtime JavaScript. |
| `styles/`, `templates/`, `languages/`, `assets/` | Runtime CSS, Handlebars templates, translations, images. |
| `packs/_source/<pack>/` | Compendium content as plaintext JSON. **This is what you edit and commit.** |
| `packs/<pack>/` | Compiled LevelDB packs. Gitignored build output. |
| `tools/` | Dev scripts (e.g. `packs.mjs`). Not shipped. |
| `.distignore` | Optional. Extra patterns to leave out of `module.zip`. |

## Working on compendium packs

Requires Node.js (LTS) and `npm install` once.

- Edit packs in Foundry, then close the world and run `npm run unpack` to write
  the changes back to `packs/_source/` as JSON. Commit those.
- After pulling or editing JSON directly, run `npm run pack` to rebuild the
  LevelDB packs so Foundry sees the changes.

Foundry locks the LevelDB files while a world using the module is open, so
close it before packing or unpacking.

## Publishing a release

1. Update `CHANGELOG.md`.
2. On GitHub, create a release with a new tag like `1.2.3` (a leading `v` is
   fine) and publish it.
3. The **Release** workflow then sets the version and URLs in `module.json`,
   builds packs, checks every referenced file exists, zips the module, and
   attaches `module.json` + `module.zip` to the release.
4. If the `PACKAGE_TOKEN` secret is set and the release isn't marked as a
   pre-release, it also publishes the version to foundryvtt.com.

Mark a release as a **pre-release** to test the build without publishing it
to foundryvtt.com.

If the workflow fails, fix the problem, then re-run the failed job from the
Actions tab. It updates the existing release's files.