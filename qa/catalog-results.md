# Chatbot catalog QA evidence

Generated from the bundled BigCommerce snapshot and the supplied 50 nozzle questions. These rows test catalog retrieval, before response generation. A match on another product can be valid for a broad question; `Wash Jet rank` checks the supplied example product specifically.

- Indexed products: 8399
- Sample questions: 50
- Questions returning no products: 3
- Questions containing Wash Jet Nozzles in the top 10: 39
- Price formats: 8098 exact, 67 ranges (1 starting at $0), 234 unavailable, 0 misleading standalone $0
- Indexed product URL mismatches against the synced BigCommerce source: 0

## Dataset answer key

The Wash Jet Nozzles parent has a $11.99 - $13.24 variant price range and a real BigCommerce URL: https://sandboxshop.sonnysdirect.com/parts/washjetnozzles-wash-jet-nozzles. The following variant facts are in its metadata; variant-specific prices are not present in the search index.

| Variant SKU | Nozzle tip | GPM at 1000 PSI | Spray angle | Manufacturer part |
| --- | --- | ---: | --- | --- |
| 10003363 | 0001.5 EG | 0.75 | 0° | TP00015EG |
| 10003367 | 0005 EG | 2.5 | 0° | TP0005EG |
| 10003364 | 0004 EG | 2 | 0° | TP0004EG |
| 10003366 | 0008 EG | 4 | 0° | TP0008EG |
| 10003365 | 0006 EG | 3 | 0° | TP0006EG |
| 10003361 | 0002 EG | 1 | 0° | TP0002EG |
| 10003372 | 0010 EG | 5 | 0° | TP0010EG |
| 10003368 | 0003 EG | 1.5 | 0° | TP0003EG |
| 10003362 | 0020 EG | 10 | 0° | TP0020EG |

## Supplied question results

| # | User question | Supplied expectation | Retrieved products | First three SKUs | Wash Jet rank |
| ---: | --- | --- | ---: | --- | ---: |
| 1 | I need wash jet nozzles. | Return the Wash Jet Nozzles product and its available variants. | 1 | Wash_Jet_Nozzles | 1 |
| 2 | Show me nozzles for pressure washing. | Identify relevant wash jet nozzle products. | 6 | Wash_Jet_Nozzles, 10002043, 10002044 | 1 |
| 3 | I need high-pressure water spray nozzles. | Find relevant high-pressure nozzle products. | 10 | 10002154, GP_HP_Spray_Nozzle, 10016678 | 10 |
| 4 | What nozzle options do you have for my car wash? | Return the relevant nozzle options. | 10 | 40010297, 10016697, 10016696 | — |
| 5 | Find me a nozzle for spraying water at high pressure. | Understand the intended product and return relevant results. | 10 | 10002154, 10016678, SSC_HP_MEG_Nozzle | — |
| 6 | I'm looking for jet spray nozzle tips. | Recognize the nozzle category and return relevant matches. | 4 | SSC_Plastic_FoamJet_Tips, Wash_Jet_Nozzles, 10003673 | 2 |
| 7 | Find a nozzle with 0.75 GPM at 1000 PSI. | 0001.5 EG | 1 | Wash_Jet_Nozzles | 1 |
| 8 | I need a 2 GPM nozzle at 1000 PSI. | 0004 EG | 10 | 20019850, SSC_HP_MEG_Nozzle, Suttner_ST357_Turbo_Nozzles | 4 |
| 9 | Show me nozzles rated for 2.5 GPM. | 0005 EG | 10 | 20019858, 20019862, SSC_HP_MEG_Nozzle | 5 |
| 10 | I need a 4 GPM nozzle at 1000 PSI. | 0008 EG | 4 | SSC_HP_MEG_Nozzle, Suttner_ST357_Turbo_Nozzles, Wash_Jet_Nozzles | 3 |
| 11 | Do you have a nozzle with 5 GPM flow? | 0010 EG | 4 | SSC_HP_MEG_Nozzle, Suttner_ST357_Turbo_Nozzles, Wash_Jet_Nozzles | 3 |
| 12 | Find me a 10 GPM nozzle. | 0020 EG | 3 | SSC_HP_MEG_Nozzle, Wash_Jet_Nozzles, 10015249 | 2 |
| 13 | I need a nozzle with 1.5 GPM flow rate. | 0003 EG | 10 | 20019870, 40012146, 20019864 | 7 |
| 14 | Find a nozzle that delivers 3 GPM at 1000 PSI. | 0006 EG | 10 | 20019872, 20019854, 20019867 | 6 |
| 15 | Find a nozzle with a zero-degree spray angle. | Wash Jet Nozzles variants | 4 | SSC_HP_MEG_Nozzle, Wash_Jet_Nozzles, 10002094 | 2 |
| 16 | Show me nozzles made of hardened stainless steel. | Wash Jet Nozzles variants | 8 | 10002154, 10002094, Wash_Jet_Nozzles | 3 |
| 17 | I need a nozzle that delivers around 2 gallons of water per minute. | Recognizes the GPM requirement and finds 2 GPM. | 10 | 20019850, SSC_HP_MEG_Nozzle, Suttner_ST357_Turbo_Nozzles | 4 |
| 18 | Which nozzle gives me the strongest concentrated spray? | Understands the intent for a concentrated stream; doesn't claim unverified performance superiority. | 8 | 20019868, 20019870, 20019869 | 6 |
| 19 | I need a small flow nozzle for pressure washing. | Interprets a low-flow requirement and returns appropriately relevant options. | 6 | Wash_Jet_Nozzles, 10002043, 10002044 | 1 |
| 20 | Give me the options for a straight water jet. | Recognizes the 0° spray-angle specification. | 1 | Wash_Jet_Nozzles | 1 |
| 21 | I need a nozzle that can handle a high-pressure water stream. | Identifies relevant high-pressure products without inventing pressure ratings. | 6 | SSC_HP_MEG_Nozzle, SSC_HP_MEG_Nozzle_Vane, 20001261 | 4 |
| 22 | What nozzle should I look at if I need 1 gallon per minute? | Finds the 1 GPM variant. | 10 | 20019869, 20019848, 20019855 | 6 |
| 23 | Show me wash jet nozzels. | Corrects "nozzels". | 1 | Wash_Jet_Nozzles | 1 |
| 24 | I need a presure washing nozle. | Corrects multiple spelling errors. | 10 | Wash_Jet_Nozzles, 10002043, 10002044 | 1 |
| 25 | Find a nozzel with 2 GPM. | Corrects nozzle and filters by GPM. | 10 | 20019850, SSC_HP_MEG_Nozzle, Suttner_ST357_Turbo_Nozzles | 4 |
| 26 | Show me high presure spray tips. | Recognizes high-pressure nozzle intent. | 3 | 10016678, 40002520, Wash_Jet_Nozzles | 3 |
| 27 | I need a stainless steeel nozzle. | Corrects stainless steel. | 10 | 10016688, 10016685, 10016694 | — |
| 28 | Do you have water jet nozzls? | Understands the category despite typos. | 8 | Wash_Jet_Nozzles, SSC_FloodJet_K_Nozzle, 20017018 | 1 |
| 29 | Find a nozzle with 2 GPM. | Match 2 GPM. | 10 | 20019850, SSC_HP_MEG_Nozzle, Suttner_ST357_Turbo_Nozzles | 4 |
| 30 | Find a nozzle with 2 gallons/minute flow. | Match the same 2 GPM variant. | 10 | 20019850, SSC_HP_MEG_Nozzle, Suttner_ST357_Turbo_Nozzles | 4 |
| 31 | Find me a 2000 mL/min nozzle. | Should not blindly match; convert units correctly if supported, or clarify. | 0 | — | — |
| 32 | I need a 2gpm nozzle. | Match despite formatting. | 10 | 20019850, SSC_HP_MEG_Nozzle, Suttner_ST357_Turbo_Nozzles | 4 |
| 33 | Show me nozzles with 1000 psi pressure rating. | Recognize PSI as a specification. | 10 | 10002154, SSC_HP_MEG_Nozzle, 20019868 | — |
| 34 | I need a 0 degree nozzle. | Recognize 0° spray angle. | 8 | 20019868, 20019870, 20019869 | 6 |
| 35 | Find a stainless-steel nozzle. | Normalize hyphenation. | 10 | 10016688, 10016685, 10016694 | — |
| 36 | Search TP0002EG. | 0002 EG, 1 GPM variant. | 1 | Wash_Jet_Nozzles | 1 |
| 37 | Find TP0004EG. | 0004 EG, 2 GPM variant. | 1 | Wash_Jet_Nozzles | 1 |
| 38 | Find TP0008EG. | 0008 EG, 4 GPM variant. | 1 | Wash_Jet_Nozzles | 1 |
| 39 | Find TP0010EG. | 0010 EG, 5 GPM variant. | 1 | Wash_Jet_Nozzles | 1 |
| 40 | Search product SKU 10003367. | 0005 EG, 2.5 GPM variant. | 1 | Wash_Jet_Nozzles | 1 |
| 41 | Find me a hardened stainless steel nozzle with 2 GPM at 1000 PSI. | Match material and GPM. | 2 | Wash_Jet_Nozzles, SSC_Adjustable_Washjet_Nozzle | 1 |
| 42 | I need a straight-stream nozzle made of stainless steel. | Match spray angle and material. | 4 | 10002094, Wash_Jet_Nozzles, 20019870 | 2 |
| 43 | Show me a 0-degree nozzle with a flow rate of 4 GPM. | Match angle and GPM. | 1 | Wash_Jet_Nozzles | 1 |
| 44 | Find a hardened steel nozzle that delivers 5 GPM. | Match material and GPM. | 1 | Wash_Jet_Nozzles | 1 |
| 45 | I need a stainless nozzle with 1.5 GPM flow at 1000 PSI. | Match material and flow specification. | 10 | 40012146, 20019864, 20019860 | 6 |
| 46 | Find me a 7 GPM nozzle at 1000 PSI. | Do not falsely claim an exact match. | 1 | SSC_HP_MEG_Nozzle_Vane | — |
| 47 | I need a 15 GPM nozzle. | Do not return a 10 GPM product as an exact match. | 1 | SSC_HP_MEG_Nozzle_Vane | — |
| 48 | Find a 45-degree nozzle. | Do not falsely claim a 0° nozzle matches the 45° specification. | 2 | 10002538, 10000981 | — |
| 49 | Show me a plastic wash jet nozzle. | Do not claim stainless steel is plastic; report if no matching product is found. | 0 | — | — |
| 50 | I need a nozzle with 20 GPM. | Clearly report no exact match if none exists. | 0 | — | — |

## Additional catalog-derived question and answer checks

| Question | Expected answer from the catalog | Retrieved | First three SKUs |
| --- | --- | ---: | --- |
| Find me a motor with 75 RPM, a 1-inch shaft, and a 4-bolt mount | Hydraulic Motor H-Plus, 1/2in FPT Inlet/Outlet, 1-1/2in Ring Size, 1in Keyed Output Shaft, 4-Bolt Mount, Char-Lynn 101-1007-009; price $401.53; https://sandboxshop.sonnysdirect.com/parts/10007991-hydraulic-motor-h-plus-12in-fpt-inletoutlet-1-12in-ring-size-1in-keyed-output-shaft-4-bolt-mount-char-lynn-101-1007-009 | 2 | 10007991, 10008293 |
| Find SKU 10006171 | Y-Type Line Strainer, 3/4in FPT Inlet/Outlet, Strainer Screen 40 Mesh, DEMA 56B.40; price $64.14; https://sandboxshop.sonnysdirect.com/parts/10006171-y-type-line-strainer-34in-fpt-inletoutlet-strainer-screen-40-mesh-dema-56b40 | 1 | 10006171 |
| Y-Type Line Strainer 3/4in | Y-Type Line Strainer, 3/4in FPT Inlet/Outlet, Strainer Screen 40 Mesh, DEMA 56B.40; price $64.14; https://sandboxshop.sonnysdirect.com/parts/10006171-y-type-line-strainer-34in-fpt-inletoutlet-strainer-screen-40-mesh-dema-56b40 | 1 | 10006171 |
| SSC High Pressure MEG Nozzle | SSC High Pressure MEG Nozzle; price $0.00 - $4.89; https://sandboxshop.sonnysdirect.com/parts/sschpmegnozzle-ssc-high-pressure-meg-nozzle | 2 | SSC_HP_MEG_Nozzle, SSC_HP_MEG_Nozzle_Vane |
| What is the price of SSC High Pressure MEG Nozzle? | SSC High Pressure MEG Nozzle; price $0.00 - $4.89; https://sandboxshop.sonnysdirect.com/parts/sschpmegnozzle-ssc-high-pressure-meg-nozzle | 2 | SSC_HP_MEG_Nozzle, SSC_HP_MEG_Nozzle_Vane |
| Dual Vacuum Tool Bracket | Dual Vacuum Tool Bracket; price Price unavailable; https://sandboxshop.sonnysdirect.com/parts/20026933-dual-vacuum-tool-bracket | 1 | 20026933 |
| I need brushes for my car wash | Relevant category matches from the catalog | 10 | 20003200, 40001091, 40010362 |
| vaccum | Relevant category matches from the catalog | 10 | 40011747, SD_VACUUM_SYSTEMS, 40003141 |
| I need parts for my central vacuum system | Relevant category matches from the catalog | 6 | 40011747, SD_VACUUM_SYSTEMS, 40012954 |
| unknown extraterrestrial widget | No catalog match; ask for clarification | 0 | — |
