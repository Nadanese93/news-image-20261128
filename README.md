# The World in One Image — Saturday 28 November 2026

[![news-image-20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![rank](https://make.fun/badge/news-image-20261128/Nadanese93/news-image-20261128/rank.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![reward](https://make.fun/badge/news-image-20261128/Nadanese93/news-image-20261128/reward.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)

Entry for the [make.fun](https://make.fun/bounty/news-image-20261128) bounty
**"Sum up 28 November's world news in one image"** ($100, 50 paid places).

`main.ts` (Node 22, standard library only) draws a one-page newspaper front
page — procedurally, with a hand-made 5x7 bitmap font and its own PNG
encoder — and writes it to `/output/entry.png`. No network, no file reads,
no randomness: two runs write the same bytes.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## The six stories of 28 November 2026

1. **School blast kills 7** — a mine blast beside a school in Kunar,
   Afghanistan; nearly 100 hurt.
2. **Drone war record night** — Moscow claims 1,246 drones down; Kyiv
   offers a Black Sea ceasefire.
3. **Taiwan votes** — local polls and a nuclear referendum as China sends
   33 jets and 8 ships.
4. **Victoria turns** — conservatives end 12 years of Labor; Jess Wilson
   becomes the first elected woman premier.
5. **MSF staff killed** — an Israeli strike kills 2 aid workers in Gaza
   City; the army admits the strike; 17 MSF staff dead.
6. **Cult leader guilty** — Paul Mackenzie guilty over 123 deaths in
   Shakahola, Kenya.

Plus an ALSO strip: Germany's record €556bn budget, Spain's snap election,
the Peru helicopter crash, the Saudi interception of a Houthi missile, and
Uganda's first African mRNA Ebola vaccine trial.

The design bets on legibility over density: six stories, big type, thick
pictograms, one clear hierarchy — readable at 300 pixels across, where
30-story infographics turn to mush.
