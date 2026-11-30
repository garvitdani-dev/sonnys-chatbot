# Chatbot QA baseline — before retrieval fixes

This is the historical failing assessment. [The current assessment](ASSESSMENT.md) supersedes it. The 50-question evidence matrix was regenerated after the fixes, so its current counts differ from the counts recorded below.

**Release verdict: fail.** The current local chatbot cannot reliably answer the supplied natural-language and variant questions. The [full 50-question evidence matrix](catalog-results.md) and [repeatable catalog check](run-catalog-qa.mjs) use the synced BigCommerce snapshot, not fabricated products.

## Scope and method

- Ran all 50 supplied questions through the same `CatalogSearch` used by the chatbot. The snapshot contains 8,399 real catalog products and nine Wash Jet Nozzles variants.
- Sent 10 representative prompts through `SonnysSkillRagEngine` with the configured OpenAI model, including two generated follow-up clicks with conversation history.
- Compared every indexed product URL with the synced BigCommerce `custom_url`, audited price labels, and simulated an answer-model outage.
- This tests the local code and bundled catalog. It does **not** prove the currently deployed widget or every live storefront price is current.

## Results

| Area | Result | Evidence |
| --- | --- | --- |
| Supplied nozzle questions | **Fail** | 36/50 returned no product. Wash Jet Nozzles appeared in only 2/50 result lists. Several broad questions allow other valid nozzle products, so this count is a retrieval signal rather than 48 automatic correctness failures. |
| Exact variant details | **Fail** | `TP0004EG` and `0.75 GPM at 1000 PSI` both returned no match in live chat, although the parent metadata contains those variants. Exact SKU `10003367` succeeded and the answer named its 2.5 GPM variant. |
| Natural language | **Fail** | “Show me nozzles for pressure washing,” “I need high-pressure water spray nozzles,” and “What nozzle options do you have for my car wash?” returned no product. |
| Typos | **Partial** | “Find a nozzel with 2 GPM” returned two relevant 2 GPM turbo nozzles, but “wash jet nozzels,” “presure washing nozle,” and “water jet nozzls” returned no product. |
| Unit and field accuracy | **Fail** | “15 GPM nozzle” returned 15° and 15-inch products; “20 GPM nozzle” returned 1 GPM products and unrelated part numbers. “2 gallons/minute” returned no product; `2gpm` found products. `2000 mL/min` is about 0.528 GPM and must not be treated as 2 GPM. |
| Suggested questions | **Fail** | Live chat suggested “Show me the available flow-rate options” after showing Wash Jet Nozzles. Clicking it with conversation history returned no product and said the flow options were unavailable, although the catalog has them. “Help me choose the right wash jet nozzle” also returned no match. The tested suggestions were grammatically shopper requests; their click behavior is the defect. |
| Product prices | **Pass for snapshot mapping** | 8,098 exact prices, 67 ranges, 234 “Price unavailable,” and no standalone `$0.00`. `SSC_HP_MEG_Nozzle` displays `$0.00 - $4.89`, matching the supplied storefront screenshot. `Wash_Jet_Nozzles` displays `$11.99 - $13.24`. Variant-specific prices are not in the search index, so the bot must not promise a precise selected-variant price. |
| Product links | **Pass for snapshot mapping** | All 8,399 indexed URLs match the source `custom_url`; no placeholder routes were found in this comparison. Browser navigation and live HTTP destinations were not exercised. |
| Model outage | **Partial** | A product query returned grounded cards with a fallback reply. An unmatched query raised the model error, which the API converts to a generic request failure. |
| Internal labels | **Pass in tested local responses** | The 10 sampled live replies did not expose skill or routing labels. |

## Customer-facing failures reproduced with the live model

1. **Exact variant missing:** “Find TP0004EG.” → “I couldn't find a close match…” and no card. Catalog answer: Wash Jet Nozzles variant SKU `10003364`, `0004 EG`, 2 GPM at 1000 PSI, 0° hardened stainless steel.
2. **Specification missing:** “Find a nozzle with 0.75 GPM at 1000 PSI.” → no match. Catalog answer: variant SKU `10003363`, `0001.5 EG`, manufacturer part `TP00015EG`.
3. **Irrelevant cards with a correct caveat:** “I need a 15 GPM nozzle.” → reply says no close match, but displays products matched on 15° or 15 inches. “I need a nozzle with 20 GPM.” → reply says no close match, but displays 1 GPM products. The cards undermine the answer.
4. **Suggested click loses context:** “Show me the available flow-rate options” after a Wash Jet result → says the flow options are unavailable. The catalog lists 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, and 10 GPM variants.
5. **Price wording search fails:** “What is the price of SSC High Pressure MEG Nozzle?” → no match. Searching the exact name alone finds the product and its correct `$0.00 - $4.89` range.
6. **Incomplete variant summary:** For “I need wash jet nozzles,” the answer said flow options run from 0.75 to 5 GPM. The source also includes a 10 GPM variant. The result list included unrelated products such as a check valve and tri-foam guns.

## Likely causes and priority

| Priority | Finding | Where to investigate |
| --- | --- | --- |
| P0 | Variant-only terms and manufacturer part numbers are stored in metadata but do not qualify a parent for most searches. | `CatalogSearch.search()` requires every query term in primary product tokens; manufacturer part numbers are absent from its exact SKU lookup. |
| P0 | Numeric values can match another field or identifier instead of the requested GPM/PSI/angle. | Numeric extraction and field binding in `CatalogSearch.search()`. |
| P1 | Generic wording and common typos are over-filtered. | Term normalization, vocabulary correction, and exact-all-term gate. |
| P1 | Suggestions are not guaranteed to be answerable when clicked. | Follow-up generation and conversation-context handling in `SonnysSkillRagEngine.chat()`. |
| P1 | Product cards can contradict the reply's “no close match” statement. | Card selection happens before answer generation and is not reconciled with the answer. |
| P2 | Outage fallback is only graceful when retrieval found products. | Model-error catch in `SonnysSkillRagEngine.chat()`. |

## Dataset answer examples

The full variant answer key is in [catalog-results.md](catalog-results.md). Representative expected answers are:

| Shopper question | Grounded answer |
| --- | --- |
| “Find TP0004EG.” | Wash Jet Nozzles, variant SKU `10003364`, `0004 EG`, 2 GPM at 1000 PSI, 0° hardened stainless steel. Parent listing: `$11.99 - $13.24`; select the variant for the final price. |
| “I need a 4 GPM nozzle at 1000 PSI.” | Wash Jet Nozzles variant SKU `10003366`, `0008 EG`, manufacturer part `TP0008EG`. |
| “What is the price of SSC High Pressure MEG Nozzle?” | `$0.00 - $4.89` depending on selected options, on the actual BigCommerce product page. |
| “Find me a motor with 75 RPM, a 1-inch shaft, and a 4-bolt mount.” | Hydraulic Motor H-Plus, SKU `10007991`, `$401.53`. |
| “Find SKU 10006171.” | Y-Type Line Strainer, `$64.14`. |
| “Dual Vacuum Tool Bracket.” | Actual product SKU `20026933`; “Price unavailable.” |

The current test suite passes because it has not covered most of these customer phrasings and variant-specific facts. These defects should be fixed before describing the natural-language search as production ready, then the supplied 50 questions should become regression cases with field-aware expectations.
