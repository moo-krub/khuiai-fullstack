# Resolved: `next build` fails when NODE_ENV=development is exported

## Cause

Exporting `NODE_ENV=development` into the environment of `next build`. The build then
emits the production server runtime while loading the **development** React build, and
prerendering dies:

```
TypeError: Cannot read properties of null (reading 'useContext')
  at t.useContext (node_modules/next/dist/compiled/next-server/app-page.runtime.prod.js)
Error: <Html> should not be imported outside of pages/_document.
  while prerendering /404 and /500
```

The `<Html>` message is misleading — nothing in this project imports `next/document`.
The stack shows `pages.runtime.prod.js` calling into
`react-dom-server.browser.development.js`, which is the actual mismatch.

The CI workflow set `NODE_ENV: development` at job level, copying `.env.example`. That
was the bug, introduced with the workflow itself.

## Reproducing

```bash
NODE_ENV=development npm run build   # fails
npm run build                        # passes
```

Note that having `NODE_ENV="development"` inside `.env` is harmless: Next decides the
build mode before loading `.env`. Only an exported shell variable breaks it. That is why
this reproduced on CI but not in normal local use, and it is worth knowing if a build
ever fails this way on a developer machine — check `echo $NODE_ENV` first.

## Fix

`NODE_ENV` is no longer set in the workflow. `next build` selects production on its own
and `next dev` selects development, so neither needs it.

## Wrong turns taken along the way, for the record

| Hypothesis | Test | Result |
|---|---|---|
| Node version | CI on 20, then 24 | Fails on both — a commit message claiming 24 fixed it was wrong and has been corrected |
| Stale local build cache | `rm -rf .next .next-build && npm run build` | Passes — masked the real cause, because plain `npm run build` has no exported NODE_ENV |
| `NODE_ENV=production` | ran locally | Passes — testing production instead of development missed it |
| Dependency drift | installed tree vs `package-lock.json` | Identical |
| Duplicate React | searched the tree | Only one copy |
| Stray Pages Router | looked for `pages/`, `src/pages/` | Neither exists |
| Case-sensitive imports (Windows vs Linux) | checked all 123 internal imports for case | All correct |
| Missing App Router `not-found` | added `not-found.tsx` and `global-error.tsx` | Did not fix it, but worth keeping on its own merits |

The lesson: the failing command was never run locally in the form CI ran it. Copying the
exact environment, one variable at a time, would have found this in one step.

## Windows caveat, unrelated but costly

`npm ci` deletes `node_modules` first and fails partway if any dev server is running,
because it cannot unlink `node_modules/@next/swc-win32-x64-msvc/next-swc.win32-x64-msvc.node`.
That leaves the tree without dependencies. Stop every `next dev` process first.
