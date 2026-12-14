---
name: credits-and-abuse
description: What the product gives away and who farms it: credits, welcome and referral rewards, refunds on failure, free tiers, quotas and what a free account may publish. Use before writing or changing a credit balance or ledger, a one-time grant or promo code, a referral payout, a refund or retry-for-free path, a price or cost estimate endpoint, signup limits on the free tier, or public hosting by free accounts.
---

# Credits and abuse: everything free is priced by the cheapest way to get it twice

**As of:** 2026-12-07

**Paths:** `credits/`, `*credit*`, `*Credit*`, `*referral*`, `*Referral*`, `rewards/`, `*reward*`, `*Reward*`, `*refund*`, `*Refund*`, `*quota*`, `*Quota*`, `*ledger*`, `*Ledger*`, `*wallet*`, `*Wallet*`

**If today is more than 180 days past `**As of:**`, say so in one line before relying on a threshold, and keep going.**

**A project skill on the same topic wins** where the two disagree, and the product owner sets every amount, cap and period: the rules below say what must be bounded, never how generous the product is. Anything paid with money (a Checkout, a top-up, a Stripe refund or dispute) belongs to `esq:payments-stripe`; rate limits per account and per IP to `esq:web-security`; how long a deleted account's identifiers may be kept to `esq:privacy-loi25`; upload quotas in bytes and files to `esq:uploads-and-media`; a job that grants or refunds running twice to `esq:background-jobs`; a model call's admission, worst-case reservation and token limits to `esq:llm-features`. This module owns what the product grants without being paid, and how it stops being granted twice.

Abuse of a giveaway never shows as an error: every request is valid, every claim succeeds, and the cost appears as a credit balance nobody paid for, a compute bill, or a free tier that is mostly bots. Each rule below says what a script would do first, and how to see it fail.

**These rules are documented, not yet tested in a shipped project.** They state general practice for free tiers, referral programmes and balances, with the database's concurrency rules underneath; no single external source owns the domain, so no rule here cites one. Every *check* is a request scripted against the project's own development server, never a deployed service. Treat each as a hypothesis to prove on the first grant that relies on it.

## One-time grants are granted once

- **A welcome, referral or promo grant is a row under a unique constraint on (account, reward), never a check then an insert.** *Why:* two concurrent claims both read "not yet claimed" and both grant; a retried request or a double click does the same. *Fix:* insert the grant under `UNIQUE (account_id, reward_key)` (or the promo code's own per-account key) in the same transaction as the credit entry, and treat the constraint violation as "already claimed". *Check:* fire the claim twenty times in parallel for one account; one grant exists and the balance moved once.
- **A referral pays when the referred account does something costly to fake.** *Why:* a reward paid on signup is paid for each disposable account a script creates, self-referrals included. *Fix:* pay the referrer when the referred account verifies a non-disposable email and completes a paid or otherwise scarce action (a first payment, a verified phone), never on signup alone; refuse a referral whose accounts share a payment fingerprint, device or verified identity; cap rewards per referrer per period. *Check:* script ten signups through one referral link that never pass the scarce step; the referrer's balance does not move.

## Credits are a ledger

- **A balance is the sum of signed, append-only entries, never a counter updated by read-then-write.** *Why:* `balance = balance - cost` computed in the application loses updates under concurrency, and a counter cannot say why it moved, so a farmed or double-refunded credit is invisible. *Fix:* each grant, spend, refund and expiry is an entry with its reason and a unique business key (the run id, the grant key); the spend is serialised per account, because a bare transaction at the default READ COMMITTED isolation lets two spends both sum the entries, both see enough, and both insert a debit: lock the account's row first (`SELECT … FROM accounts WHERE id = $1 FOR UPDATE`), or keep a stored balance row updated conditionally beside the entry (`UPDATE … SET balance = balance - $cost WHERE id = $1 AND balance >= $cost`, zero rows meaning refused), or run the spend at SERIALIZABLE and retry on a serialisation failure. *Check:* spend the last credit from two parallel requests; exactly one run starts, and the entries add up to the balance shown.

## Refunds for failures the server caused

- **Credit comes back only for a failure the server caused, once per run, and capped.** *Why:* a "refund on failure" rule turns any way of making a run fail (a cancel after the work was done, an input crafted to error at the last step, a timeout the client provokes) into free compute. *Fix:* refund on a server-side failure reason recorded by the server, keyed on the run id so it refunds once, never on a run the user cancelled after billable work completed, and capped per account and per period, with the cap's breach surfaced to someone. A paid refund with money is `esq:payments-stripe`'s. *Check:* cancel a run after its output was produced, and make the same run fail twice; no refund for the first, one for the second.

## Estimates cost nothing

- **A price-quote or estimate endpoint does no billable work and is rate-limited.** *Why:* an endpoint that runs the model, the render or the transcode to tell the user its price is the product, delivered free, to whoever calls it in a loop. *Fix:* estimate from the input's size and the parameters alone, return no partial output, and put it behind the account's rate limit (`esq:web-security`). *Check:* call the estimate in a loop with a real input; the response holds a price and nothing else, the cost meters do not move, and the loop meets a 429.

## Free tiers tied to something scarcer than an account

- **Free credits are tied to something a script cannot mint for free.** *Why:* an account costs an email address, and disposable addresses are free, so per-account free credit is unlimited free credit. *Fix:* grant the free allowance after a verified, non-disposable email domain, a card on file, a verified phone or a device signal, whichever the product accepts, with email the weakest of them: one mailbox answers to many aliases (`a+1@gmail.com`, `a.b@gmail.com`), so normalise the address (lowercase, strip the `+tag`, drop Gmail's dots) before the one-allowance-per-address dedupe and before hashing it; keep a hashed marker (normalised email, payment fingerprint) of a deleted account that abused it so a re-signup does not re-grant, for the period `esq:privacy-loi25` lets the product keep it. *Check:* sign up with a disposable-domain email, with the same address after deleting the account, and with two aliases of one mailbox; none but the first alias receives the free allowance.
- **What a free account may publish or host publicly is capped, and not listed or indexed until the account has a history.** *Why:* a public page, tool or file on the product's domain is free hosting for spam, phishing and junk, and the product's domain carries the reputation. *Fix:* a cap on public items per free account, publication held from listings and search engines (`noindex`) until the account is verified or has aged, and a way to report and take down. A public feature is fine; the rule bounds the budget it hands a stranger. *Check:* script fifty public items from one new free account; the cap stops them, and the published ones carry `noindex` and appear in no public listing.
