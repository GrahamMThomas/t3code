# Fork rules

This repo is Graham's fork of `pingdotgg/t3code`. Upstream merges land often and are large, so
fork code must stay out of upstream files.

## Where fork code goes

- Put a fork feature in a `mods/` folder next to the code it extends, such as
  `apps/web/src/mods/sidebar/` or `apps/server/src/mods/`.
- Touch an upstream file only with a one-line call, import or registration into `mods/`.
  When a change needs more than a few lines in an upstream file, extract it into `mods/` first.
- Put fork tests of an upstream module in a sibling `<Module>.mods.test.ts`, never inside
  upstream's test file.
- Add a fork contract field in one block spread into the upstream schema, not field by field.
- Never open a pull request against upstream.

## Merging upstream

- Merge in a treehouse slot on an `agent/*` branch, never in Graham's checkout. The T3 Code you
  run in is built from that checkout and rebuilds on every file change, so a merge there crashes
  the app and your own session.
- Translation catalogs (`apps/*/src/i18n/translations`) are generated. Take upstream's version,
  then run `vp run i18n:generate` in each app and `vp fmt` on the catalogs.
- Land a merge as a fast-forward of `main`, never a squash, or the next merge repeats every
  conflict. Graham lands it: quit T3 Code, `git merge --ff-only <branch>`, `vp i`, restart.
