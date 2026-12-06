---
title: Search
order: 1
draft: true
---

{{ai_draft}} Search takes Hebrew or English. Each word typed is a term with its own color, and every verse that holds it is colored on the map. A verse that holds several terms shows their colors split corner to corner.

## {{ai_draft}} What counts as a word

{{ai_draft}} A word has at least two letters or digits. A single letter is never searched, never returned and never clickable in a verse's text. The paragraph marks <span lang="he">{פ}</span> and <span lang="he">{ס}</span> that stand in the text are not words either.

{{ai_draft}} Terms are separated by a comma, so "<span lang="he">משה, דוד</span>" is two terms. There are {{value search.maxTerms}} colors, so {{value search.maxTerms}} terms at most. A term of several words, such as <span lang="he">בית אל</span>, is a phrase: its words must follow one another in that order, with nothing but spaces and marks between them in the text, such as a maqaf (the Hebrew hyphen) or a paseq (a light pause drawn between two words).

{{ai_draft}} Hebrew is compared without points or accents, in the term and in the text. Final letters count as their plain forms, so <span lang="he">ך</span> and <span lang="he">כ</span> are the same letter, and a maqaf counts as a space. English is compared without regard to capital letters, accents or curly against straight quotation marks.

## {{ai_draft}} Three ways to match Hebrew

{{ai_draft}} Each Hebrew term is matched in one of three ways, chosen in the term's own row. An English term has the first two.

{{ai_draft}} The three ways, in the order the row lists them:

| Way | What it finds |
| --- | --- |
| Substring | The term anywhere in the text, inside longer words too. |
| Whole word | The term with no letter directly before or after it. |
| Forms | Every word the dictionary reads as one of the term's words, in any spelling. |

{{ai_draft}} The examples below all search the same word, <span lang="he">איש</span> ("man"), and the three maps differ.

### {{ai_draft}} Substring

{{ai_draft}} The term is found wherever its letters stand in a row, including inside a longer word. <span lang="he">איש</span> is found in <span lang="he">מאיש</span> and <span lang="he">האיש</span>, and also in <span lang="he">הִבְאִישׁ</span> (Exodus 16:24, "it did not turn foul"), a different word that happens to contain the same three letters.

{{ai_draft}} {{example search-substring}}

### {{ai_draft}} Whole word

{{ai_draft}} The term is found only where no Hebrew letter stands directly before or after it: a space, a maqaf, a paseq, or the start or end of the verse. In the Tanakh's Hebrew a word does not take the letters that attach in front of it, so <span lang="he">איש</span> does not find <span lang="he">מאיש</span> or <span lang="he">האיש</span>. It finds <span lang="he">איש</span> alone, as in Genesis 2:24.

{{ai_draft}} {{example search-whole-word}}

### {{ai_draft}} Forms

{{ai_draft}} The term is looked up in a dictionary of the Hebrew and Aramaic words of the Tanakh, the ETCBC's BHSA, which also parses every word of the text. A spelling can be several dictionary words: <span lang="he">עלה</span> can be "ascend", "burnt-offering", "leafage", "upon" or "pretext". The term's row lists each reading with its English gloss and checkboxes to choose among them. Unchecking the last one that is checked does nothing.

{{ai_draft}} A verse is found when it holds a word that the parse names as one of the checked readings, whatever its spelling, prefix or ending. <span lang="he">איש</span> finds <span lang="he">אנשים</span> in Genesis 18:2 and <span lang="he">מאיש</span> in Genesis 2:23. It does not find <span lang="he">הִבְאִישׁ</span>, which is another word. In a verse, only the word the parse names at that place is marked, so two words spelled alike are told apart. Where the parse has no word for a place, the spelling decides.

{{ai_draft}} A phrase is matched in forms when every word in it is a dictionary word: each word must be one of its own readings, and the words must follow one another. A phrase with a word the dictionary does not have is matched as whole words instead. A single word the dictionary does not have finds nothing in forms.

{{ai_draft}} Forms is the default for a Hebrew term. Clicking a word in a verse's text adds it as a term, matched in forms and narrowed to the reading that word has there.

{{ai_draft}} {{example search-forms}}

## {{ai_draft}} Two terms

{{ai_draft}} Each term keeps its color, so two words can be compared on one map.

{{ai_draft}} {{example search-two-words}}

## {{ai_draft}} English

{{ai_draft}} A term with no Hebrew letter is searched in the English text. Substring is the default, and whole word finds the term bounded by anything that is not a letter, digit or underscore: "light" as a whole word does not find "lighten" or "delight". Forms is not offered.

## {{ai_draft}} Linking to a search

{{ai_draft}} A link carries the terms in <code>search</code>, separated by commas, and each term's way of matching in <code>mode</code>: <code>s</code> for substring, <code>w</code> for whole word and <code>m</code> for forms, one letter per term in the same order. The readings chosen in forms are carried in <code>m</code>.
