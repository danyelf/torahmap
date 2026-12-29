# Talmud citation links open the Tanakh map at torahmap.org

Status: built (#714). Since #850 the link opens the Babylonian Talmud overlay instead of References.

## The problem

A quotation in the Talmud's text links to its verse on the Tanakh map. The link is built by
`referencesLink` (`packages/overlay-catalog/src/index.ts`) as a path with no host:
`/?verse=Genesis.1.1&overlay=references&category=Talmud`. A browser resolves it against the page it
is on.

- On `torahmap.org/talmud/` it resolves to `torahmap.org/?verse=…`: the Tanakh map. Correct.
- On `talmud.torahmap.org/` it resolves to `talmud.torahmap.org/?verse=…`. The Worker serves the
  Talmud page at the root of that host (`rootPage` in `apps/worker/src/index.ts`), so the click
  reloads the Talmud map, which ignores the Tanakh's keys. The reader never reaches the verse.

Branch previews and the dev server serve the Talmud under `/talmud/` on the same host as the
Tanakh, so the relative link works there.

## Options

1. **Absolute link in live builds only (recommended).** The Talmud's links start with
   `https://torahmap.org` when the build is live (`__LIVE__`, the flag `vite.config.ts` already
   defines), and stay relative otherwise. Live works on both hosts; a preview's citation still opens
   that branch's own Tanakh map, so a change to the Tanakh's References overlay can be checked from
   the Talmud on its preview. One conditional, in the Talmud's `text.ts` where it builds `href`.
2. **Always absolute.** Simplest: `referencesLink` always returns `https://torahmap.org/?…`. The cost
   is that on a preview or the dev server, a citation leaves the branch for the live site, which may
   not have the branch's change.
3. **The Worker sends them on.** On a subdomain host, a root request carrying Tanakh keys redirects
   to `torahmap.org`. The Worker would have to know which link keys belong to which map; the Talmud's
   own links also live at that root. More code, more to keep in step, no gain over option 1.

Dropping the `talmud.` host altogether would also fix it, but that host was added on purpose and is
outside this issue.

## Recommended change

In `apps/talmud/src/text.ts`, prefix the link `referencesLink` returns with `ORIGIN` from
`@torahmap/site` when `__LIVE__` is true. `referencesLink` keeps returning a path, since the Tanakh's
own uses of the same keys stay relative.

## Testing

- A unit test cannot set `__LIVE__` per test (`vitest.config.ts` fixes it to `false`), so the prefix
  is a small exported function taking `live` as an argument, tested both ways.
- A Worker test already covers that `talmud.torahmap.org/` serves the Talmud page; nothing changes
  there.
- After merge: on `talmud.torahmap.org`, click a quotation and see the Tanakh map open at the verse
  with the References overlay on the Talmud category. The live Talmud may be behind Cloudflare Access,
  so Danyel checks this one.
