---
title: Search
order: 1
draft: true
---

{{ai_draft}} Search finds a word in the Hebrew or in the English and colors every verse that holds it. Type a word into the Search panel (in the menu, or Ctrl-F, ⌘-F on a Mac). Each search term, a word or a phrase, gets a color of its own; separate terms with a comma or add them one at a time. The panel counts the verses each term finds and lists them in order, each with the found word marked in its text.

{{ai_draft}} {{example search-substring}}

{{ai_draft}} With an overlay on, the verses search finds keep the overlay's colors and are ringed instead.

## {{ai_draft}} What counts as a word

{{ai_draft}} A word has at least two letters or digits, so a single letter is never searched. Neither are <span lang="he">{פ}</span> and <span lang="he">{ס}</span>, the paragraph marks printed in the Hebrew text.

{{ai_draft}} Several words typed together, such as <span lang="he">בית אל</span>, are one term, a phrase, which is how to search for words side by side: its words must follow one another in that order. Between them the text may have nothing but spaces and the marks that join or separate words, such as a maqaf, the Hebrew hyphen. There are {{value search.maxTerms}} colors, so {{value search.maxTerms}} terms at most.

{{ai_draft}} Hebrew is compared without its vowel points and cantillation marks, in the term and in the text. A final letter counts as its ordinary form, so <span lang="he">ך</span> and <span lang="he">כ</span> are the same letter. English is compared without regard to capital letters, accents, or curly against straight quotation marks.

## {{ai_draft}} Three ways to find a Hebrew word

{{ai_draft}} Hebrew attaches small words to the front of a word, such as <span lang="he">ה</span> (the), <span lang="he">ו</span> (and) and <span lang="he">ל</span> (to), and endings to its back, such as <span lang="he">ך</span> (your). So one word is written many ways: <span lang="he">איש</span> (man), <span lang="he">האיש</span> (the man), <span lang="he">אישך</span> (your man, that is, your husband), <span lang="he">אנשים</span> (men). Each Hebrew term has three buttons that say how much of this to find. Forms is where a Hebrew term starts; English terms start on substring.

| Button | What it finds |
| --- | --- |
| substring | The letters in a row anywhere, also inside a longer word. |
| word | The letters standing as a word of their own, with nothing attached. |
| forms | Every form of the word, with any prefix, ending or plural: the word as a dictionary lists it, however it is written. |

{{ai_draft}} The pictures below all search <span lang="he">איש</span>, and show the first verses each way finds.

### {{ai_draft}} Substring

{{ai_draft}} The term is found wherever its letters stand in a row. In the first verses found, <span lang="he">איש</span> sits inside <span lang="he">מאיש</span> (from man), <span lang="he">לאישה</span> (to her husband) and <span lang="he">אישך</span> (your husband). Further on it is also found inside <span lang="he">הבאיש</span> (it turned foul, Exodus 16:24), a different word that happens to hold the same three letters.

{{ai_draft}} {{example search-substring-hits}}

### {{ai_draft}} Word

{{ai_draft}} The term is found only where no Hebrew letter stands directly before or after it. <span lang="he">איש</span> is found standing alone, as in Genesis 2:24, but not in <span lang="he">מאיש</span> or <span lang="he">האיש</span>.

{{ai_draft}} {{example search-word-hits}}

### {{ai_draft}} Forms

{{ai_draft}} Forms finds the word itself, written any way. Each word of the Hebrew text is matched to its dictionary word in a scholarly database of the Tanakh (see [Credits](credits)). A search in forms finds every place that dictionary word stands, with any prefix or ending and in any spelling. <span lang="he">איש</span> finds <span lang="he">מאיש</span> in Genesis 2:23 and <span lang="he">אנשים</span> in Genesis 18:2, but not <span lang="he">הבאיש</span>, which is another word. It finds more verses than substring does, since the plural <span lang="he">אנשים</span> does not hold the letters <span lang="he">איש</span>.

{{ai_draft}} {{example search-forms-hits}}

{{ai_draft}} One spelling can be several dictionary words. <span lang="he">עלה</span> can be "ascend", "burnt-offering", "leafage", "upon" or "pretext". The term's row, under its three buttons, lists each meaning with a checkbox; unchecking one leaves it out of the search. Clicking a word in a verse's text searches for it in forms, with only the meaning it has in that verse checked.

{{ai_draft}} A phrase in forms finds its words in order, each in any of its forms. A word the dictionary does not have cannot be found in forms; a phrase holding one is matched as whole words instead.

## {{ai_draft}} Several terms

{{ai_draft}} Each term keeps its own color, so two words can be compared on one map. Here only the Moses meaning of <span lang="he">משה</span> is checked, so <span lang="he">מַשֶּׁה</span> (loan) is left out.

{{ai_draft}} {{example search-two-words}}

{{ai_draft}} A verse that holds more than one term is split corner to corner between their colors. Zoomed in on the Exodus, many verses name both.

{{ai_draft}} {{example search-two-words-close}}

## {{ai_draft}} English

{{ai_draft}} A term with no Hebrew letter is searched in the English translation. As a word, it is found only where no letter or digit stands next to it, so "light" does not find "lighten" or "delight". English has no forms button.
