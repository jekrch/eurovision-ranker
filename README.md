# Eurovision Ranker :yellow_heart:

![Version](https://img.shields.io/badge/version-14.0-blue)
![Run Tests](https://github.com/jekrch/eurovision-ranker/actions/workflows/test_on_push.yml/badge.svg)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[eurovision-ranker.com/](https://www.eurovision-ranker.com/)

[Eurovision Ranker](https://www.eurovision-ranker.com/) is a web application for creating, sharing, and analyzing rankings of Eurovision Song Contest participants.

A user's ranking lives entirely in the URL: the ordered list of contestants is compressed into a query param, along with the name, year, and any active vote overlays. That keeps the whole thing serverless: a ranking is just a link you can bookmark or send to a friend, and the app reconstructs it on load. [React Joyride](https://react-joyride.com/) provides a tour that demos the rest: generating YouTube playlists, exploring official voting results from past years, and more.

Users can also view a geographical heat map of their ranking, implemented with [React Simple Maps](https://www.react-simple-maps.io/).

Rankings can be split into multiple categories, each given its own weight to reflect what the user actually cares about (song, performance, staging, whatever). A weighted total is then calculated across categories, so the final order reflects the competing priorities behind the judgment rather than a single gut call.

<img width="300" alt="Select View" src="docs/screenshots/select.webp" />

<img width="300" alt="Details View" src="docs/screenshots/details.webp" />

<img width="300" alt="All Years Select Mode" src="docs/screenshots/all-years.webp" />

<img width="300" alt="Category Settings" src="docs/screenshots/categories.webp" />

<img width="300" alt="Voting Records" src="docs/screenshots/voting-records.webp" />

<img width="300" alt="Category Ranking with PIP" src="docs/screenshots/category-pip.webp" />

<img width="300" alt="Song Details" src="docs/screenshots/song-details.webp" />

## Features

- Rank Eurovision contestants from 1956 to present, by drag-and-drop or the pairwise sorter
- Share any ranking as a URL, no account needed
- Split a ranking into weighted categories and compute a weighted total
- Generate YouTube playlists from your ranking
- Explore official voting results (jury / televote splits where available) and overlay them on your ranking
- Geographical heat map of your ranking
- Per-song detail view: lyrics with English translations, an in-app video player, and the song's vote breakdown
- Export rankings as text, JSON, CSV, or Excel
- Render a ranking to a shareable image with configurable styling
- A built-in trivia quiz generated from the contest data

## Quiz

The app generates trivia quizzes straight from the contest dataset: no hand-authored question bank. You pick which years and question types to include (country of artist, artist of song, contest/televote/jury winner, podium finishes, nul points), plus difficulty and length, and it builds a quiz from there. Difficulty controls how many options you get and whether distractors are pulled from near-misses (e.g. the country that *actually* finished 4th) rather than random entries, so "hard" is genuinely harder.

Every quiz is reproducible: the config and a seed are encoded into a short shareable code, so a friend who opens your code gets the exact same questions. Results can be exported as an image to share your score.

## Pairwise Comparison Sorter

<img width="300" alt="Sorter" src="docs/screenshots/sorter.webp" />

Eurovision Ranker includes a sorter that builds a ranking from a user's pairwise preferences. Other sorters exist, but this one adds extra flexibility:

- **Pick any mix:** Select any group of contestants to compare, regardless of the year they competed.
- **Review and undo:** Step back through your previous choices to review and fix any mistakes.

This makes it quick to produce a ranking that reflects your actual preferences.

## Ranking Analysis

There's also an analysis view (currently in beta) for putting a ranking in context. It can diff your order against the official results (or against another ranking) and surface the entries you most over- and under-rated relative to the vote. Across a set of rankings it finds the most similar and most dissimilar pairs, scoring agreement position-by-position rather than treating a list as all-or-nothing.

## Stack

- TypeScript
- React
- Redux Toolkit
- Tailwind CSS
- Vite + Vitest
- Go / Python for the ETL scripts that build the contest dataset

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) (used as both the package manager and script runner)
- Node.js 22.12 or later (required by Vite 8 and Vitest 5)

### Installation

1. Clone the repository:
   ```
   git clone https://github.com/jekrch/eurovision-ranker.git
   cd eurovision-ranker
   ```

2. Install dependencies:
   ```
   bun install
   ```

### Running the Application

```
bun run start
```

The application will be available at `http://localhost:3000`.

To show the "Sign in with Google" button, set the OAuth client ID in `.env.local`, which Vite reads for both the dev server and builds. It must match the API's `GOOGLE_CLIENT_ID`; see [eurovision-api](https://github.com/jekrch/eurovision-api) for how to create one. Without it the button is left out.

```
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

On iPhones and iPads, where Google's popup doesn't work, the button goes to Google's page and back instead. For that, the site's root address (such as `https://www.eurovision-ranker.com/`, with the slash) must be listed under "Authorized redirect URIs" for the client ID in the Google Cloud console.

### Running Tests

```
bun run test
```

Additional useful scripts: `bun run build` (production build), `bun run typecheck`, and `bun run lint`.

## Continuous Integration

This project uses GitHub Actions for continuous integration. The "Run Tests" workflow (`test_on_push.yml`) automatically runs the typecheck, lint and test suite (with coverage) on every push to the `main` and `dev` branches.

## Data Source

Eurovision Ranker utilizes data from the [Eurovision-Dataset](https://github.com/Spijkervet/eurovision-dataset), which covers contest years from 1956 onwards. Much of this data was originally sourced from [Eurovisionworld](https://www.Eurovisionworld.com). Contest results are updated from [eurovision-scraper](https://github.com/jekrch/eurovision-scraper), which reads them from Wikipedia, and contest details such as hosts and venues also come from Wikipedia.

## Accounts & Sharing (in progress)

The app has always been deliberately serverless: rankings live in the URL and nothing is stored on a backend. I'm now adding an optional account layer on top of that, backed by a companion Go + Postgres service ([eurovision-api](https://github.com/jekrch/eurovision-api)). It keeps the URL-as-source-of-truth model intact: the stored ranking is the same compressed string the URL already uses, so accounts are additive rather than a rewrite.

The first wave covers registration (with email verification and password reset), saving named rankings to your account, and ranking groups: create a group, invite people with single-use links, and share rankings within it. A group's shared rankings add up to a scoreboard, which can be revealed vote by vote, and the owner can open prediction pools for a final or semi-final. Sign-up is open to everyone, with an email address or a Google account. The rest of the planned functionality is on the way.

## License

This project is licensed under the [MIT License](LICENSE).

## Acknowledgments

- [React Joyride](https://react-joyride.com/) for the interactive tour feature
- [React Simple Maps](https://www.react-simple-maps.io/) for the geographical heat map implementation
- [Eurovisionworld](https://www.Eurovisionworld.com) for maintaining accurate and thorough Eurovision contest records
