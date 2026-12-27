---
title: Search
order: 1
draft: true
---

{{ai_draft}} Search finds a word or phrase anywhere in the Talmud, in the Hebrew and Aramaic or in the English translation. Each term gets one color, and every segment that holds it is lit in that color.

## {{ai_draft}} What counts as a word

- {{ai_draft}} A term needs at least two letters. A single letter is never searched, and neither are <span lang="he">{פ}</span> and <span lang="he">{ס}</span>, paragraph marks printed in the text.
- {{ai_draft}} Terms are separated by a comma. A term typed in Hebrew letters is searched in the Hebrew and Aramaic text, and any other term in the English.
- {{ai_draft}} Words typed with spaces between them are one term, a phrase, which matches its words in order with any punctuation or spacing between them.

## {{ai_draft}} Whole word or substring

{{ai_draft}} Each term has two buttons, substring and word, and starts on word. (The Torah Map's search has a third way, forms, which finds every form of a dictionary word. The Talmud Map has no dictionary to look words up in.)

- {{ai_draft}} Whole word: the term must stand as a word, with no letter on either side.
- {{ai_draft}} Substring: the term may sit inside a longer word.

{{ai_draft}} A short word as a substring lights most of the map: <span lang="he">רב</span> (rav, a title of a rabbi) is inside <span lang="he">רבי</span>, <span lang="he">רבה</span>, <span lang="he">רבא</span> and <span lang="he">ערב</span>.

## {{ai_draft}} Hebrew and Aramaic

{{ai_draft}} Points and accents are ignored, and so are the differences between a final letter and its ordinary form. A typed space matches a hyphen (maqaf) in the text.

{{ai_draft}} In short: a whole-word search also finds the word with the small words that Hebrew and Aramaic attach to its front, such as <span lang="he">ו</span> (and), <span lang="he">ב</span> (in) and <span lang="he">ל</span> (to), as long as they come in an order the language uses. <span lang="he">יפה</span> (beautiful) finds <span lang="he">ויפה</span> and <span lang="he">ביפה</span>, but not <span lang="he">ששיפה</span>. The rest of this section gives the rules in full.

{{ai_draft}} In whole-word mode, a word may carry the letters that Hebrew and Aramaic attach to the front of a word: <span lang="he">ו</span> (and), <span lang="he">ש</span> and <span lang="he">ד</span> (that), <span lang="he">ב</span> (in), <span lang="he">כ</span> (like), <span lang="he">ל</span> (to), <span lang="he">מ</span> (from) and <span lang="he">ה</span> (the). The highlight in the text includes them. In a phrase, only the first word takes them.

{{ai_draft}} The letters must come in the order the languages stack them:

- {{ai_draft}} <span lang="he">ו</span> comes first, if it is there at all.
- {{ai_draft}} <span lang="he">ש</span> or <span lang="he">ד</span> comes next, once at most. It may follow <span lang="he">ב</span>, <span lang="he">ל</span> or <span lang="he">מ</span>, with a <span lang="he">כ</span> as well (<span lang="he">לכדתניא</span>).
- {{ai_draft}} After that comes one of <span lang="he">ב</span>, <span lang="he">כ</span>, <span lang="he">ל</span> or <span lang="he">מ</span>, or one of the pairs <span lang="he">מב</span>, <span lang="he">מל</span>, <span lang="he">מכ</span>, <span lang="he">בכ</span>, <span lang="he">כב</span> and <span lang="he">כל</span>, which the Talmud uses for directions and measures (<span lang="he">מבחוץ</span>, <span lang="he">כלאחר</span>).
- {{ai_draft}} <span lang="he">ה</span> comes last, and only after <span lang="he">ו</span>, <span lang="he">ש</span>, <span lang="he">ד</span> or <span lang="he">מ</span>, or alone. After <span lang="he">ב</span>, <span lang="he">כ</span> or <span lang="he">ל</span> the written word drops it (<span lang="he">בבית</span>, not <span lang="he">בהבית</span>).

{{ai_draft}} The prefixes must start a word: <span lang="he">רבי</span> is not found inside <span lang="he">זרבי</span>.

{{ai_draft}} For example, a search for <span lang="he">יפה</span> finds <span lang="he">יפה</span>, <span lang="he">ויפה</span>, <span lang="he">ביפה</span> and <span lang="he">שיפה</span>. It does not find <span lang="he">לכיפה</span> (to the dome), where <span lang="he">ל</span> and <span lang="he">כ</span> stand in an order the language does not use, nor <span lang="he">ששיפה</span>, which would need <span lang="he">ש</span> twice. A search for <span lang="he">הוא</span> finds <span lang="he">כשהוא</span> (when he) and <span lang="he">מההוא</span>, but not <span lang="he">לההוא</span> (to that one), whose word is <span lang="he">ההוא</span>.

{{ai_draft}} {{example search-yafe-word}}

{{ai_draft}} Letters alone cannot tell a prefix from the start of a word. <span lang="he">כיפה</span> (dome) is still found by a search for <span lang="he">יפה</span>, read as <span lang="he">כ</span> (like) plus <span lang="he">יפה</span>.

{{ai_draft}} {{example search-yafe-substring}}

{{ai_draft}} {{example search-rabbi-prefix}}

## {{ai_draft}} English

{{ai_draft}} Capitals, accents and curly quotes make no difference. A whole word is bounded by spaces or punctuation, and takes no prefixes or endings: <span lang="en">shepherd</span> does not find "shepherds". As a substring it does.

{{ai_draft}} {{example search-english-word}}
