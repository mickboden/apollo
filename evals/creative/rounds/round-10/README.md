# Round 10 cases

Five hand-written cases with new invented brands (none from earlier rounds; recorded in `history.json` with `"seed": "round-10-hand"`). The mix is deliberately wider than round 9's all-scroll-site set: a phone app, a 3D product scroll, an animated poster, an editorial long-read and a desktop product tool. Same preamble as round 9 (Fontshare fonts, CC0 / public-domain photos and CC0 3D assets allowed for **both** arms).

| Case | Brief | Intended style |
|---|---|---|
| r10-01-berry-farm-app | [New, open] phone app · Berrywick Farm (pick-your-own fruit farm) | bright, sunny daylight |
| r10-02-folding-kayak-3d | [New, closed] 3D product scroll · Pleatwater (folding kayak) | light, outdoors, water |
| r10-03-kite-festival-poster | [New, closed] animated poster · Gullhaven Kite Festival | bright, bold colour, windy |
| r10-04-seed-vault-longread | [New, open] editorial long-read · Fieldnote Quarterly (seed vault feature) | the designer's choice |
| r10-05-marina-berth-board | [New, closed] desktop product UI · Saltmark Marina (berth board) | calm daylight chart |

## Run

Apollo (branch `langdock/apollo-compose`) against a baseline with no Apollo and no design skills, same prompt, A/B randomised per case. Rated on the 1–7 scale with the judge's pre-fill.

| Case | A | B | Winner | Apollo | Baseline | Both weak |
|---|---|---|---|---|---|---|
| r10-01-berry-farm-app | baseline | Apollo | Apollo | 3 | 2 | no |
| r10-02-folding-kayak-3d | baseline | Apollo | tie | 2 | 2 | yes |
| r10-03-kite-festival-poster | Apollo | baseline | Apollo | 4 | 2 | no |
| r10-04-seed-vault-longread | baseline | Apollo | Apollo | 3 | 3 | no |
| r10-05-marina-berth-board | baseline | Apollo | Apollo | 3 | 3 | no |
| **Mean** | | | **4 won, 0 lost, 1 tie** | **3.0** | **2.4** | |

Ship: 0 of 5. Judge agreement and the two-order check: `evals/ledger/judge.jsonl` (labels `prefill` and `two-order`) and `SELF-IMPROVING-LOOP.md`.
