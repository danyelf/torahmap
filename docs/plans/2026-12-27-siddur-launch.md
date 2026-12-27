# The siddur on the live site, private

**Status: proposed (issue #832).**

## The problem

The animated siddur is only in previews. It should be at siddur.torahmap.org, seen only by the people
Danyel lets in. Two things have changed what "private" takes since the issue was written:

- **A page answers at its path on every torahmap.org host**, since the Worker passes any path it
  does not redirect to the static files. The issue's three addresses would leave the siddur open at
  `talmud.torahmap.org/siddur/` and `liturgy.torahmap.org/siddur/`.
- **#858 links to the siddur from the Tanakh and liturgy maps, which anyone can open.** The links turn
  on with the page's `live` flag. Strangers would be sent to a login page. The Tanakh map also
  downloads the siddur's data on every visit; behind Access that request fails, and each failure is
  reported in telemetry as an error.

## In Cloudflare, before the merge

Add five addresses to the Access application "torahmap private preview", which already has the policy
and its list of viewers:

| Subdomain | Domain | Path | Covers |
|---|---|---|---|
| siddur | torahmap.org | *(empty)* | the siddur's own address |
| *(empty)* | torahmap.org | `siddur` | the page on the main site |
| *(empty)* | torahmap.org | `data/siddur` | its data there |
| `*` | torahmap.org | `siddur` | the page on every other subdomain |
| `*` | torahmap.org | `data/siddur` | its data there |

A `*` does not cover torahmap.org itself, so both kinds are needed. Cloudflare's docs give no example of
a `*` subdomain with a path; the check below shows whether it works. If it does not, name the
talmud, liturgy and ieeevis subdomains one by one.

Leave siddur.torahmap.org's DNS record to the deploy: an existing one makes it fail.

## In the repo

- `packages/site/src/pages.ts`: `SIDDUR` gets `live: true`, `hosts: ['siddur.torahmap.org']` and a new
  optional field, `private: true`: other pages do not link to it on the live site.
- `animationsShown` (`apps/liturgy/src/animated/animations.ts`, from #858) also gives none where the
  page is private. That hides the menu and the links, and stops the download. Making the siddur
  public later is removing the field and the Access addresses.
- `wrangler.jsonc`: the route, and the comment on what Access keeps private.
- `public/.well-known/security.txt`: a `Canonical` line for the new host.
- `docs/plans/2026-12-19-siddur-design.md` and #858's design doc: where the page lives, and when its links show.
- `docs/plans/2026-12-19-liturgy-map-design.md` and the `wrangler.jsonc` comment say the liturgy map is
  private. It is public, and so is talmud.torahmap.org; they will say so.

This is built on #858, so it merges second.

## Approaches

1. **Private, with the links hidden** (recommended). One field and one condition more than the issue
   asks. Viewers go to siddur.torahmap.org directly.
2. **Private, with the links shown.** No new field. Leave the two `data/siddur` addresses out of
   Access, so the maps can read the file; it is in the public repository anyway. Strangers who follow a
   link meet a login page.
3. **Public**, as the liturgy map is. No Access and no new field, and the links work for everyone.

Closing the other subdomains in the Worker, by redirecting each page's path to its own host, would
also work, but it changes routing for every map and only takes effect at the merge. The Access
addresses can be checked before it.

## Checks

- Tests: `test/wrangler.test.ts` already holds the routes to the page list; a new one checks that a
  private page's animations are not linked in a live build and are in a preview.
- A build made as the live site's has `/siddur/` and its data, and neither map asks for the siddur's file.
- Before the merge, signed out, `/siddur/` and `/data/siddur/shabbat-morning.json` redirect to the login
  on torahmap.org and on the talmud, liturgy and ieeevis subdomains.
- After the deploy, signed out, siddur.torahmap.org redirects to the login, and torahmap.org opens
  without one. Danyel, signed in, sees the siddur load and play.
