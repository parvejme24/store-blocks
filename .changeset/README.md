# Changesets

Use Changesets to record version bumps and generate `CHANGELOG.md` entries before releasing `create-storeblocks`:

```bash
npx @changesets/cli
npx @changesets/cli version
```

Releases are published automatically with provenance from `.github/workflows/release.yml` when pushing a `v*` tag.
