# Website

This website is built using [Docusaurus 2](https://v2.docusaurus.io/), a modern static website generator.

## Installation

```console
yarn install
```

## Local Development

```console
yarn start
```

This command starts a local development server and open up a browser window. Most changes are reflected live without having to restart the server.

## Build

```console
yarn build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

## Versions

`docs/` is about the next release and is shown at `/docs/next`. The released version is in `versioned_docs/`, and is what visitors see first.

When a version is released:

1. Run `yarn docusaurus docs:version 0.1.0`.
2. Set `lastVersion` to `0.1.0` in `docusaurus.config.js`, and change the label of `current` to the version after it.
3. Replace `runiac.io/docs/next/` with `runiac.io/docs/` in `README.md` and `docs/settings.md` of the runiac repository.

## Settings page

`docs/settings.md` is made from the file with the same name in the runiac repository, where a test checks that it lists every flag and setting. Change it there, and then run `node scripts/sync-settings.js <folder of the runiac repository>`.

## Deployment

```console
GIT_USER=<Your GitHub username> USE_SSH=true yarn deploy
```

If you are using GitHub pages for hosting, this command is a convenient way to build the website and push to the `gh-pages` branch.
