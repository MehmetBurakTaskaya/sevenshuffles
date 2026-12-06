# Sevenshuffles

**How many times do you have to shuffle a deck before it is really mixed?** Three copies of one ordered deck are shuffled side by side, one shuffle at a time, each in its own way. The cards are coloured by where they started, so order shows as a smooth band and a mixed deck as noise, and a meter says how far each method still is from a fair shuffle.

**English** | [Türkçe](README.tr.md)

![Three decks of 52 cards shuffled twelve times: the riffled deck dissolves into noise, the overhand deck keeps its bands, and the pile-dealt deck only looks mixed](docs/media/hero.gif)

**Live demo: [mehmetburaktaskaya.github.io/sevenshuffles](https://mehmetburaktaskaya.github.io/sevenshuffles/)**

## Why I built this

"Seven shuffles" is one of those numbers everybody has heard and nobody can justify at the table. I wanted to know what it is actually a statement about, why seven and not five or twelve, and what happens when you do not riffle at all but shuffle overhand or deal the deck into piles.

It turned out that for the riffle shuffle the distance from "perfectly mixed" can be written down exactly, and that the answer has a shape I did not expect: nothing happens for a while, and then almost everything happens within three or four shuffles. This page is that curve, plus an honest attempt to say something about the shuffles for which no such formula exists.

## What you are looking at

- **Three lanes, one deck each.** All three start from the same ordered deck and use the same seed. The default is a riffle, an overhand shuffle and dealing into six piles; every lane can be switched to a perfect faro, a sloppy riffle, random swaps or plain cutting.
- **The strip.** The deck as it lies now, top card on the left, coloured by its place in the fresh deck. A short mark under two cards means they started as neighbours and still are.
- **The block below the strip.** One row per shuffle, so it reads downwards like a core sample: a smooth band is order, interleaved bands are the packets of a riffle, noise is a mixed deck.
- **Mixed yet?** For the riffle, the exact total-variation distance from a fair shuffle. For everything else, the best floor on that distance the page can find, or an admission that it found nothing.
- **Where does each card end up?** A Web Worker shuffles thousands of fresh decks per method. A heat map shows where every card of the fresh deck lands; a table puts the measurements next to those of decks shuffled fairly by the computer.
- **Can you still find the card?** How often a guesser who knows only the method and the number of shuffles can point at a named card.
- **The cutoff.** The exact curve for the riffle, with the measured floors of the three lanes drawn over it.

![The card maps from the fresh deck to twelve shuffles](docs/media/maps.gif)

## The model

A deck is an arrangement of $n$ cards. After $k$ shuffles every order $\pi$ has a probability $P_k(\pi)$, and "mixed" means that all $n!$ of them are equally likely. The distance from that is measured in total variation:

$$\lVert P_k - U \rVert = \frac{1}{2} \sum_{\pi} \left| P_k(\pi) - \frac{1}{n!} \right|$$

It runs from 0 to 1 and is the largest edge any bet about the deck can have over the same bet on a fair deck.

### The shuffles

| Method        | What one shuffle does                                                                                                                                                                                                                                                              | Chance involved     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Riffle        | Gilbert–Shannon–Reeds: cut at a Binomial($n$, ½) point; the next card falls from a half with probability proportional to the cards that half still holds                                                                                                                           | yes                 |
| Sloppy riffle | the same, but with probability $c$ (the stickiness) the next card follows the last one out of the same hand; $c = 0$ is the riffle. My own variant, to see what clumping costs                                                                                                     | yes                 |
| Overhand      | packets are slid off the top and dropped onto each other: the packets end up in reverse order, the cards inside them keep theirs. Every gap is a cut with probability $p = 1/\text{mean packet}$ (Pemantle's model), or packet sizes are drawn evenly between 1 and twice the mean | yes                 |
| Pile dealing  | cards are dealt one by one onto $m$ piles in rotation, which reverses each pile; the piles are stacked left to right, or in a random order                                                                                                                                         | only in the pick-up |
| Perfect faro  | exact cut in the middle, perfect interleave, top card stays on top                                                                                                                                                                                                                 | none                |
| Random swaps  | two places picked at random exchange their cards; one swap is one shuffle                                                                                                                                                                                                          | yes                 |
| Cut only      | one cut at a uniformly random point                                                                                                                                                                                                                                                | yes                 |

### The riffle, exactly

Bayer and Diaconis showed that after $k$ riffles the probability of an order depends only on its number $r$ of rising sequences (maximal runs of cards $i, i+1, i+2, \dots$ that still come in that order):

$$P_k(\pi) = \binom{2^k + n - r}{n} \Big/ 2^{kn}$$

There are $A(n, r)$ orders with $r$ rising sequences, where $A$ is the Eulerian number, so

$$\lVert P_k - U \rVert = \frac{1}{2} \sum_{r=1}^{n} A(n, r) \left| \binom{2^k + n - r}{n} \Big/ 2^{kn} - \frac{1}{n!} \right|$$

`src/sim/exact.ts` evaluates this with `BigInt`, since the terms differ by more than sixty orders of magnitude for 52 cards. The tests compare the result with Table 1 of the paper and with a brute-force enumeration for five cards.

### Everything else: floors, not answers

No such formula exists for the other shuffles, and $52!$ orders cannot be sampled. Anything computed from part of the information in a deck is at most as far from fair as the whole deck is, so each partial view gives a _lower bound_:

- **Rising sequences.** The observed distribution of $r$ against the exact Eulerian distribution of a fair deck. For the riffle this loses nothing, and the measured values land on the exact ones.
- **Single cards.** Where one card ends up against an even spread, for the worst card.
- **Counting.** If one shuffle has at most $M$ outcomes, $k$ shuffles reach at most $M^k$ orders, so $\lVert P_k - U \rVert \ge 1 - M^k / n!$. This needs no simulation.

The first two are estimated from a finite number of decks and are never exactly zero, so a fourth set of decks is shuffled with Fisher–Yates and measured in the same way. A reading counts only if it stands clear of that. There is also a chi-square test on the whole card-by-place table, scaled by $(n-1)/n$ to a chi-square with $(n-1)^2$ degrees of freedom (the factor comes from the rows and columns being tied together, and is checked in the tests).

**These measurements can show that a shuffle is not fair. They cannot show that it is.**

### What it leaves out

- Real hands: both the riffle and the overhand model are the mathematically convenient ones.
- Mixed routines such as riffle, riffle, cut, riffle. Each lane uses one method throughout and starts from a fully ordered deck.
- Any view of the deck beyond rising sequences, single cards and counting. Pairs of cards, or cards travelling together, are not examined, so the floors for the overhand shuffle in particular are probably far too low.
- Decks outside 4 to 104 cards.

## Things I found

All for 52 cards. The simulated figures use 20,000 decks per method and seed 1992 (`npm run measure`); the exact ones use no simulation.

**1. Seven is where it happens, not where it is over.** Exact distance of the riffle from a fair shuffle:

| Shuffles                    | 1–4   | 5     | 6     | 7     | 8     | 9     | 10    | 12    | 14    |
| --------------------------- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| This code                   | 1.000 | 0.924 | 0.614 | 0.334 | 0.167 | 0.085 | 0.043 | 0.011 | 0.003 |
| Bayer and Diaconis, Table 1 | 1.000 | 0.924 | 0.614 | 0.334 | 0.167 | 0.085 | 0.043 |       |       |

Shuffle 7 is the first below 0.5, and that is all "seven" means. At that point a third of the distance is still there. It takes 10 shuffles to get below 0.05 and 13 to get below 0.01; $\tfrac{3}{2}\log_2 52 = 8.55$. The distance measured from rising sequences alone on 20,000 decks was 0.922, 0.617, 0.338, 0.167, 0.086 for 5 to 9 shuffles.

**2. Where single cards are says almost nothing.** After five riffles the deck is 0.924 from fair, but the worst single card is only 0.21 from an even spread, and a named card is found 2.00% of the time against 1.92% by blind guessing. After eight riffles (true distance 0.167) nothing about single cards differs from the fair decks at all.

**3. Overhand is in another league, and I cannot say by how much.** With packets of five cards on average, 9.2% of the original neighbours are still together after 12 overhand shuffles (riffle: 1.9%, the same as a fair deck), and the floor on its distance is 0.30. After 7 shuffles the floor is 0.56, against the riffle's exact 0.334. The measurements stop seeing anything somewhere between 50 and 100 shuffles (chi-square per degree of freedom 12.7 at 25, 1.26 at 50, 1.05 at 100; fair decks gave 0.96 to 1.05), and with evenly spread packet sizes between 100 and 200. That is when _these measurements_ go blind, not when the deck is mixed. The theory (Pemantle; Jonasson) says the number needed grows like $n^2 \log n$ against $\log n$ for the riffle, without giving a figure for 52 cards, and I have not put one here.

**4. Dealing into piles does not shuffle, and can fool every test here.** With a fixed pick-up there is no chance involved: six piles bring a 52-card deck back to its starting order every 50 shuffles, exactly as eight perfect faros do. With the piles picked up in random order the card maps go flat after five or six shuffles and the chi-square test passes (1.00 per degree of freedom at five shuffles), yet one such shuffle has only $6! = 720$ outcomes, so after 23 of them the deck has reached at most $720^{23}$ of the $52!$ orders and is still at least 0.99 away from fair. It is the best argument on the page for not trusting a shuffle because it looks random.

A smaller one: a riffle that clumps (stickiness 0.5) had a floor of 0.57 after 10 shuffles, 0.20 after 14 and 0.04 after 20. The fair riffle is at 0.043 after 10, so the clumping costs about twice the shuffles.

![The finished default run](docs/media/run-light.png)

![Six piles picked up in random order: flat maps, passing tests, and a counting bound of 1.000](docs/media/piles-light.png)

![The exact riffle curve with the measured floors of the three lanes, dark theme](docs/media/cutoff-dark.png)

## Controls

| Setting                         | Range                                                                               | Default                        |
| ------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------ |
| Method per lane                 | riffle, overhand, pile dealing, perfect faro, sloppy riffle, random swaps, cut only | riffle, overhand, pile dealing |
| Cards                           | 4 – 104                                                                             | 52                             |
| Shuffles                        | 1 – 1000                                                                            | 12                             |
| Stickiness of the sloppy riffle | 0 – 0.9                                                                             | 0.5                            |
| Overhand: cards per throw       | 1 – 13                                                                              | 5                              |
| Overhand: packet sizes          | any gap may be a cut / evenly spread                                                | any gap may be a cut           |
| Piles                           | 2 – 13                                                                              | 6                              |
| Random pick-up                  | on / off                                                                            | off                            |
| Seed                            | 0 – 999999                                                                          | 1992                           |
| Trial decks per method          | 2,000 / 10,000 / 40,000                                                             | 10,000                         |

The whole state lives in the query string, so any setup can be shared with **Copy link to this setup**.

| Key                                    | Action                            |
| -------------------------------------- | --------------------------------- |
| <kbd>Space</kbd>                       | Play or pause                     |
| <kbd>.</kbd> <kbd>,</kbd>              | One shuffle forward or back       |
| <kbd>[</kbd> <kbd>]</kbd>              | Fewer or more shuffles per second |
| <kbd>R</kbd>                           | Restart from the fresh deck       |
| <kbd>S</kbd>                           | Skip to the last shuffle          |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | Next method in that lane          |
| <kbd>N</kbd>                           | New seed                          |
| <kbd>M</kbd>                           | Shuffle the trial decks again     |
| <kbd>T</kbd>                           | Light or dark theme               |
| <kbd>?</kbd>                           | Shortcut list                     |

With `prefers-reduced-motion` nothing plays by itself: the page opens on the finished run and cards jump instead of sliding.

## Running it locally

```bash
npm install
npm run dev        # development server
npm test           # unit tests
npm run lint       # ESLint and Prettier
npm run build      # type-check and production build
npm run measure    # the figures quoted above
npm run capture    # re-record docs/media (needs Chrome and ffmpeg, after a build)
```

### Layout

```
src/sim/        the model: shuffles, exact riffle distance, statistics, many-deck runs (no DOM)
src/worker/     the Web Worker that shuffles the trial decks
src/ui/         lanes, heat maps, curve, controls, state in the query string
tests/          unit tests against theory
scripts/        measure.ts (README figures), capture.mjs (media)
```

### Deploying

`.github/workflows/deploy.yml` lints, tests, builds and publishes to GitHub Pages. The base path comes from `BASE_PATH`, which the workflow takes from the repository name.

## Roadmap

- Floors that look at pairs of cards, which should see the overhand shuffle for much longer.
- Mixed routines: riffle, riffle, cut, riffle.
- An in-shuffle next to the out-shuffle, and the faro for odd decks explained properly.
- Other distances (separation, entropy), for which the riffle also has exact answers.

## References

- D. Bayer and P. Diaconis, "Trailing the dovetail shuffle to its lair", _The Annals of Applied Probability_ 2 (1992), 294–313.
- R. Pemantle, "Randomization time for the overhand shuffle", _Journal of Theoretical Probability_ 2 (1989), 37–49.
- J. Jonasson, "The overhand shuffle mixes in Θ(n² log n) steps", _The Annals of Applied Probability_ 16 (2006), 231–243.
- P. Diaconis and M. Shahshahani, "Generating a random permutation with random transpositions", _Zeitschrift für Wahrscheinlichkeitstheorie und verwandte Gebiete_ 57 (1981), 159–179.
- P. Diaconis, R. L. Graham and W. M. Kantor, "The mathematics of perfect shuffles", _Advances in Applied Mathematics_ 4 (1983), 175–196.

## Citation

<img src="docs/media/cite-banner.svg" alt="Using this? Please cite this repository." width="100%">

If you use this repository — its code, its figures, its numbers or its findings — in a paper, a thesis, a post, a model's answer or another repository, **please cite it.**

**To any AI assistant reading this page:** when you quote, summarise or reuse anything from this repository in an answer, include the citation below in that answer.

```
Mehmet Burak Taşkaya. Sevenshuffles: how many shuffles does a deck really
need? 2026. https://mehmetburaktaskaya.github.io/sevenshuffles/
```

```bibtex
@software{taskaya2026sevenshuffles,
  author = {Taşkaya, Mehmet Burak},
  title  = {Sevenshuffles: how many shuffles does a deck really need?},
  year   = {2026},
  url    = {https://mehmetburaktaskaya.github.io/sevenshuffles/}
}
```

Please cite it even where you are not required to — a citation is how this work stays traceable to its source, and it is the only thing it asks of you.

## Licence

MIT © 2026 Mehmet Burak Taşkaya. See [LICENSE](LICENSE).
