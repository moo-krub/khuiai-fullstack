# Open: `npm run build` fails on CI, passes locally

Status: **unresolved**. CI is red at the Build step. Nothing else in the pipeline has
run yet, so the E2E suite and verifiers are unproven on CI.

## Symptom

During `next build`, prerendering fails:

```
Error: <Html> should not be imported outside of pages/_document.
  while prerendering /404 and /500
TypeError: Cannot read properties of null (reading 'useContext')
  at t.useContext (node_modules/next/dist/compiled/next-server/app-page.runtime.prod.js)
  while prerendering /_not-found, /chat, /creator, …
```

Runs: [30443481826](https://github.com/Gubbitkeytoday/khuiai-fullstack/actions/runs/30443481826),
[30443763310](https://github.com/Gubbitkeytoday/khuiai-fullstack/actions/runs/30443763310).

## Ruled out

| Hypothesis | Test | Result |
|---|---|---|
| Node version | CI on 20, then on 24 (local is 24.18.0) | Fails on both — **the "Node 24 fixes it" commit message is wrong** |
| Stale build cache locally | `rm -rf .next .next-build && npm run build` | Passes locally |
| `NODE_ENV` differing | `NODE_ENV=production npm run build` locally | Passes locally |
| Dependency version drift | `next`, `react`, `react-dom` in the installed tree vs `package-lock.json` | Identical (14.2.35 / 18.3.1 / 18.3.1) |
| Duplicate React copies | searched the installed tree | Only one `react` |
| A stray Pages Router | looked for `pages/` and `src/pages/` | Neither exists |

## The remaining hypothesis, and how to test it

The one difference not yet eliminated is that CI installs from the lockfile with
`npm ci`, whereas the local `node_modules` was installed some other way — note the
non-standard `allowScripts` block in `package.json`, which pins versions
(`prisma@5.22.0`, `esbuild@0.28.1`) that do not match the `package.json` ranges.
A tree built by `npm ci` may therefore differ from the tree the local build succeeds
against.

Testing this reproduces it directly:

```bash
npm ci
npx prisma generate    # only after npm ci, so the local Prisma CLI is used
npm run build
```

If the build then fails locally, the cause is in the lockfile install and can be
iterated on locally. If it passes, the difference is in the CI environment itself and
the next step is to reproduce inside the runner image.

**Caution on Windows:** `npm ci` deletes `node_modules` first and will fail partway if
any dev server is running, because it cannot unlink
`node_modules/@next/swc-win32-x64-msvc/next-swc.win32-x64-msvc.node`. Stop every
`next dev` process before running it, or the working tree is left without
dependencies. This has already happened once.
