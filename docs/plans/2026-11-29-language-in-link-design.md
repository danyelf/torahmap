# A link that opens English only (or Hebrew only)

Status: design, waiting on Danyel (#441).

## The problem

Which languages the popup and map labels show is a reader's own setting, kept in browser storage
(`packages/shell/src/languageChoice.ts`). A link doesn't carry it. So someone sharing a view with a
friend who reads no Hebrew can't make it open in English: the friend sees both languages, or
whatever they last picked.

## What exists today

- *Share* copies the address bar as it stands (`shareCurrentView` in `packages/shell/src/main.ts`
  calls `syncUrl`, then shares `location.href`).
- The address bar is written from `writeLink` (`packages/link/src/link.ts`). A story stop's link
  holds only `story` and `stop`; a plain view's link holds the search, overlay, square, zoom and pan.
- At startup `applyLanguageChoice` shows the saved choice, or the only language of a text that has
  one (the Talmud, the AI Act). Clicking one of the three buttons shows it and saves it.

## Approaches

1. **The address bar carries the choice when it isn't "both"** (recommended). A new key
   `lang=en` or `lang=he`; with both languages showing, the key is left out, so most links don't
   change. *Share* needs no change: to send an English-only link you switch to English and share.
   The cost is that a reader who keeps English only for themselves passes it on in every link
   they share. That is usually what they want, and the friend can switch back with one click.
2. **A second Share item, "Share English only".** Same key, but only written when asked. The
   sender can't send English only by accident, but the menu gets an item most readers never use,
   and there is no matching Hebrew-only item without a third one.
3. **The key is read but never written.** Smallest change, but only someone who knows to type
   `&lang=en` can use it. That misses the point of the issue.

## The design (approach 1)

- **One key, `lang`, with the values `en` and `he`** (the `TextLanguage` values already in
  `language.ts`). It goes in both kinds of link: plain views and story stops, since a story is just
  as likely to go to someone with no Hebrew.
- **The link's language holds for that visit only. It is not saved.** Opening a friend's link
  shouldn't quietly change your own setting for every later visit. The address bar keeps the key,
  so a reload still shows English only. If the reader clicks one of the language buttons, that
  click is saved as it is today, and the address bar follows it (the key goes away on "both").
- **Hebrew only works the same way.** It costs nothing extra.
- **A text with one language ignores the key**, as `applyLanguageChoice` already ignores the saved
  choice for one.
- **A link that holds only `lang`** still counts as naming no view (`linkNamesAView`), so it opens
  the same page a bare link opens, in that language.
- The key joins the reserved keys, so no overlay can claim it.

## Left to the builder

- Where the key is read and written. The simplest place looks like `UrlState` in
  `@torahmap/link`, next to `story`/`stop`, with `applyLanguageChoice` taking the link's language
  as a value that wins over the saved one.
- Whether the Share event records the language. Not needed for this issue.

## Open questions for Danyel

1. Does the link's language hold for the visit only, or also save? Recommended: the visit only.
2. Does the address bar (and so every Share) carry the choice, or only a separate "Share English
   only" item? Recommended: the address bar.
3. Do story-stop links carry it too? Recommended: yes.
