# Release

[Semantic versioning](https://semver.org/). The current version is `0.7.0` and
lives in `package.json` (`version`). To release, run:

```sh
mise run release          # patch: 0.7.0 -> 0.7.1
mise run release minor    # 0.7.0 -> 0.8.0
mise run release major    # 0.7.0 -> 1.0.0
```

It bumps `package.json`, creates the commit and tag, and builds the Docker image.

The version and commit shown in **Ajustes → Acerca de** are baked at build time.
The version is read from `package.json`, so Docker picks it up on its own: no
build-arg is needed. The commit comes from the local repo in development;
outside a repo it falls back to `dev`.
