# Chatbot fix verification — 30 November 2026

The local catalog chatbot now passes the targeted regression checks for the defects in the [baseline assessment](BASELINE_ASSESSMENT.md). The [50-question matrix](catalog-results.md) was regenerated from the synced BigCommerce snapshot after the fixes.

## Verified results

| Area | Result |
| --- | --- |
| Supplied nozzle questions | 47/50 returned catalog products. The three empty results are the unsupported 2000 mL/min request, a plastic Wash Jet nozzle that is not in the snapshot, and an unverified 20 GPM nozzle. The matrix records the actual top results for every question. |
| Exact variants | Manufacturer part `TP0004EG` resolves to Wash Jet variant SKU `10003364` (2 GPM at 1000 PSI); 0.75 GPM resolves to `10003363`; a 0° and 4 GPM combination resolves to `10003366`. The card names the parent product and identifies the matching variant in its note. |
| Linked specifications | Values linked in one metadata rating must match together. A Suttner variant rated 7 GPM at 3600 PSI is no longer falsely accepted as 7 GPM at 1000 PSI; a motor rated 75 RPM at 6 GPM is not accepted as 75 RPM at 3 GPM. |
| Natural language and typos | Pressure-washing wording, gallons/minute, `nozzels`, `nozzel`, `presure`, and other sampled phrasings now retrieve relevant catalog entries. |
| Product relevance | A broad brush query returns ten named brush products. Broad nozzle results prioritize actual nozzles over protectors and strainers. A plastic Wash Jet request does not return the stainless-steel Wash Jet as a match. |
| Suggested-question click | “Show me the available flow-rate options” retains the prior Wash Jet topic. A live model answer listed the nine catalog flow options, including 10 GPM. The frontend sends only prior messages and their product IDs as history, avoiding a duplicate current-user turn and keeping generic follow-ups tied to the displayed product. |
| Pricing and links | All 8,399 indexed routes match the source BigCommerce `custom_url`. The snapshot has 8,098 exact prices, 67 ranges, 234 unavailable labels, and no standalone `$0.00`. The SSC High Pressure MEG Nozzle shows `$0.00 - $4.89`. |
| Response safety | The live answer model identified exact variants and explained that the catalog does not establish a “strongest” nozzle. A simulated model outage returned a safe response without fabricating a product. The displayed specification tag no longer includes the internal `FALSE` flag. |

## Corrections to the supplied expected answers

The supplied negative expectations for 7 GPM and 15 GPM were specific to the Wash Jet Nozzles parent. Other products in the actual catalog **do** have exact variants:

- 7 GPM at 1000 PSI: SSC High Pressure MEG Nozzle with Vane, variant SKU `10010762`.
- 15 GPM at 1000 PSI: SSC High Pressure MEG Nozzle with Vane, variant SKU `10002467`.
- 45° nozzles also exist in the catalog; the search returns those rather than a 0° nozzle.

## Validation performed

- `npm test` in `backend/`: passed, including catalog retrieval, variant and price assertions, suggested-question context, and simulated model failure.
- `npm run verify:vercel`: passed for the packaged API, chatbot response, CORS, and embed asset.
- `npm run build`: passed; the rebuilt widget bundle was copied to `backend/public/sonnys-chat.js`.
- The 50-question catalog QA script completed with 3 expected no-match cases and 0 source-URL mismatches.
- Live model checks covered exact variant identifiers, numeric specifications, price wording, follow-up flow, qualitative intent, and no-match cases.

## Remaining boundary

The source catalog has at least one contradictory variant record: a FoamJet option name says **80°** while its spray-angle metadata says **0°**. The search now rejects that option for a 0° request because its visible name conflicts. The underlying BigCommerce record should be corrected. This work was validated locally against the bundled catalog; the deployed widget and current storefront were not changed or browser-tested in this run.
