# The siddur on the live site

**Status: built (issue #832).** Public, at siddur.torahmap.org and torahmap.org/siddur/.

## The problem

The animated siddur is only in previews. The links to it from the Tanakh and liturgy maps (#818) stay
hidden on the live site until its page is there.

## What changes

- `packages/site/src/pages.ts`: `SIDDUR` is `live`, with the host `siddur.torahmap.org`. That also turns
  on the links.
- `wrangler.jsonc`: the route. The deploy makes the subdomain's DNS record; an existing one makes it fail.
- `public/.well-known/security.txt`: a `Canonical` line for the new host.

## Public, not private

The issue asked for a private start, behind a Cloudflare Access login. Danyel chose public, as the
liturgy map is:

- The Tanakh and liturgy maps are public and link to the siddur, so strangers would meet a login page.
- A page answers at its path on every torahmap.org host, so hiding one takes five Access addresses:
  its subdomain, and its page and data paths on torahmap.org and on `*.torahmap.org`.
