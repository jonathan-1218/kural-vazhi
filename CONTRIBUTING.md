# Contributing

1. `npm ci`, then `npm run dev`. Use `?demo=1` to run the flow without a microphone.
2. Before opening a pull request run `npm test` and `npm run build`; run `npm run e2e` if you touched the dialogue or UI.
3. Schemes: follow "Add a scheme" in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Every scheme needs an official source and a check date. No interest rates, no unverified figures.
4. Parser misses: add the real misheard text to `tests/corpus.test.ts` first (see [docs/TESTING.md](docs/TESTING.md)).
5. Tamil and Hindi text: have a native speaker review it.
6. Keep it keyless: no feature may require an API key to start the app.
7. Small commits, one change each.
