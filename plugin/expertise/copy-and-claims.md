---
name: copy-and-claims
description: The words a product says: what each page is for and states first, claims that are specific, true and made once across the site, interface labels, errors and empty states, one voice in every language, and the signs that make text read as machine-made. Use before writing or changing a landing, pricing, about or feature page, a headline, a button label, a message, an email's wording or a store listing.
---

# Copy and claims: words someone would say to a customer

**As of:** 2026-12-14

**Paths:** `copy/`, `content/`, `landing/`, `marketing/`, `locales/`, `messages/`, `fr.json`, `en.json`

**If today is more than 180 days past `**As of:**`, say so in one line before relying on a quoted guideline, and keep going.** The reading studies cited are old and still the reference; the rules built on them are checked on the page, not on the citation.

**A project skill or content guide on the same topic wins** where the two disagree. How a string is stored, keyed and translated belongs to `esq:i18n-fr-en`; a page's title tag, description and share card to `esq:landing-seo`; what a form does when a request fails to `esq:forms-and-failures`; whether a message reaches the inbox to `esq:transactional-email`; the look of the page to `esq:visual-craft`. This module owns what the words say.

Text goes wrong one page at a time. Each page is written by a separate piece of work that restates what its brief stressed, nobody reads the site in one sitting, and the same reassurance ends up on every page. Each rule below names the move, why it pays, and how to see it on the page.

## The page's job, before a word

- **Name the reader and the question they arrive with, per page.** A page answers one question: the home page, what this is, who it is for and where to start; pricing, what each plan includes and costs; about, who is behind it and how to reach them; a feature page, what it does with the reader's own material. *Why:* 79% of test users scanned a new page and 16% read it word by word ([NN/g, How Users Read on the Web](https://www.nngroup.com/articles/how-users-read-on-the-web/), 1997, checked 2026-12-14). *Check:* the first screen answers the page's question without a scroll.
- **The home page opens on what the product does.** A tagline that summarises what the site or company does, then clear starting points for the one to four things a visitor came to do ([NN/g, Top 10 Guidelines for Homepage Usability](https://www.nngroup.com/articles/top-ten-guidelines-for-homepage-usability/), checked 2026-12-14). *Check:* a person who has never heard of the product can say what it is after the headline and its one line of support.
- **An about page says what the company does, who is behind it and how to reach them, in one or two short paragraphs first.** That is what people look for there, and they expect it clear, authentic and transparent ([NN/g, "About Us" Information on Websites](https://www.nngroup.com/articles/about-us-information-on-websites/), 2019, checked 2026-12-14). Security measures, compliance and feature lists are other pages' jobs.
- **The norm covers the content, not only the shape.** The `**Norm:**` a brief or plan records says how reference products serve the job; for a page of a known type it also says what their page of that type states first and what it leaves to another page. A section those pages do not carry needs a reason from this product. *Why:* a visitor arrives with the habits that page type gave them.

## Claims

- **Say what it does, with its object and its number, in the reader's words.** "An invoice sent in two taps", never "effortless invoicing". *Why:* against promotional copy, objective wording measured 27% more usable, concise 58%, and concise, scannable and objective together 124%; promotional language makes the reader filter it out (NN/g 1997, above). *Check:* put a competitor's name in the sentence; if it stays true, it says nothing.
- **A claim is true of the product today.** It traces to a feature the spec holds or the running product shows. A feature not built, a number nobody measured, a customer quote, a logo or a count of users nobody supplied stays a visible placeholder or stays out. *Check:* each claim on the page names its source in the brief or the plan.
- **A reassurance is made once, on the page whose job it is.** Security, compliance, where the company is, the free trial and its conditions each have a home; elsewhere they appear only at the moment of decision (beside the sign-up or the price), and other pages link to the home. *Why:* a reassurance repeated on every page reads as insistence and makes the reader wonder what it covers; it accumulates because each page was written alone. *Check:* before adding one, count its key term in the copy source (`git grep -c`); a third occurrence across pages becomes a link.
- **What the business stresses is not what the reader came for.** A differentiator, a positioning statement or a compliance effort is rewritten as what the reader gets, or left out. A cipher name or a statute number belongs on the security or legal page; elsewhere say the outcome ("only your team sees your records").
- **Say what it is, not what it is not.** A product defined by the tool it replaces or the pain it removes gets one such sentence on a page, never one per section.

## Order and length

- **Lead with what matters most.** Front-load the words a scanning reader looks for, in headings, first sentences and link text ([Microsoft Writing Style Guide, Top 10 tips](https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice), updated 2026-10-15, checked 2026-12-14). A heading states its section's content; one that could head any section ("Why us", "Everything you need") is rewritten or the section is cut.
- **Cut the introduction that restates the heading.** People skip the paragraph that opens a page or a section before saying anything; keep an intro only when it answers what the page is and why it matters ([NN/g, Blah-Blah Text](https://www.nngroup.com/articles/blah-blah-text-keep-cut-or-kill/), 2007, checked 2026-12-14).
- **Shorter, then shorter again.** Prune every excess word (Microsoft, above). *Check:* delete a sentence; if the section still says the same thing, it stays deleted.
- **A section the page would not miss is removed.** Each section answers a question the reader has at that point; two sections answering the same one are merged.

## Interface text

- **An action is a verb and its object, and the same action keeps its verb everywhere.** Most statements start with a verb (Microsoft, above). The button that confirms repeats the action ("Delete the contact"), never "OK" or "Yes".
- **One thing has one name**, on every screen, in every message and on the site that sells it. *Check:* list the nouns for the product's main objects across the changed screens; two names for one object is a finding.
- **An error says what happened and what to do next**, in the person's words, without blame and without a code standing alone. What the screen does around it is `esq:forms-and-failures`'s.
- **An empty state says what will appear here and offers the action that fills it.**
- **Sentence case, no closing period on a label, no exclamation mark as enthusiasm** (sentence-style capitalisation: Microsoft, above).

## Voice

- **One voice, a tone that follows the moment.** The voice stays the same and the tone changes: plain in an error, warmer in a success, and clear before entertaining in both ([Mailchimp Content Style Guide, Voice and Tone](https://styleguide.mailchimp.com/voice-and-tone/), checked 2026-12-14). Where the project has no guide, the brief states the voice in three lines (who speaks, to whom, how formal) and every string follows it.
- **Each language is written for its reader, never translated line by line.** The second language gets its own idiom, word order and length; the form of address is chosen once per language. Spacing, quotation marks and number formats are `esq:i18n-fr-en`'s.

## The signs of text nobody wrote

A page may carry one of these on purpose; several together read as generated. The first three are named by [Wikipedia: Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) (§ Rule of three, § Overuse of em dashes, § Not just X, but also Y), the fourth by [unslop](https://github.com/heydamir/unslop) `references/signs.md`, each checked 2026-12-14; the rest are this module's own. The signs of a page's structure are `esq:visual-craft`'s.

- **Everything in threes**: three parallel verbs or adjectives, three bullets, whatever the content holds → as many items as the content has, in sentences of unequal length.
- **The em dash as the default joint** → a full stop or a comma.
- **`Not X, but Y`, and `not just X, but also Y`** → the thing said directly.
- **Hype words any product could claim** (`seamless`, `unlock`, `supercharge`) → the specific thing, as under *Claims*.
- **A formula headline**: `Built by X, for X`, `Your <noun>, your <noun>`, a question that sells (`Ready to …?`) → what the reader gets, stated.
- **Mission abstractions** (`democratise access to`, `the reference platform for`, `empower`) → what the company does and for whom.
- **A short punchy line closing every paragraph** → end where the content ends.
- **The same sentence shape in every card or row** (verb, colon, benefit) → each item written for what it holds.

*Check:* read the page aloud to someone from the trade; a sentence nobody would say to a customer across a desk is rewritten.
