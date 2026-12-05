# Contributing to HangUp

Thank you for helping protect everyday smartphone users against fraud!

## Local Setup

1. Clone the repository and install dependencies (`Node 22` pinned in `.nvmrc` and `.node-version`):
   ```bash
   git clone https://github.com/cheranrajamanikam/Hang-Up.git
   cd Hang-Up
   npm install
   cp .env.example .env.local
   ```
2. Run quality checks before opening a pull request:
   ```bash
   npm run lint
   npm test
   npm run build
   ```
3. All code, comments, UI text, and documentation must remain in clear English (except localized UI dictionaries in `lib/i18n.js`, scam rules in `lib/rules.js`, and demo scripts in `lib/demoScripts.js`).
4. Never commit `.env*` secret files (only `.env.example` is tracked) or invented AI quotes (`alignExactQuote` must pass on every tactic quote).
