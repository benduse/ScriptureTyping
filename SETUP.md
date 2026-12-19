# Setup guide: ScriptureTyping

This guide takes you from nothing to a game that:
- runs on your computer,
- has tests you can run with one command,
- tests itself automatically on GitHub every time you push, and
- is live on the web at `https://<your-username>.github.io/ScriptureTyping/`.

Replace `<your-username>` with your GitHub username everywhere below.

---

## 0. What you need

| Tool | Needed for | Get it |
|------|------------|--------|
| A GitHub account and the **ScriptureTyping** repo | Hosting the code and the live game | github.com |
| **Git** | Copying the repo to your computer and sending changes back | git-scm.com/downloads (on a Mac, run `git --version` and it offers to install) |
| **Node.js 20 or newer** (comes with npm) | Running the tests and `npm start` | nodejs.org, the "LTS" version |
| A code editor | Editing files | VS Code (code.visualstudio.com) is a good free choice |

Check that they're installed by opening a terminal (on Windows: **PowerShell**; on a Mac:
**Terminal**) and running:

```bash
git --version     # e.g. git version 2.45.0
node --version    # must be v20 or higher
npm --version
```

> You only need Node.js for the tests. To just **play** the game, any web browser and a
> simple web server are enough (see step 3).

---

## 1. Put the project files in your GitHub repo

The repo should end up looking like this at the top level (not inside an extra folder):

```
ScriptureTyping/
├── index.html
├── styles.css
├── core.js
├── app.js
├── tests/
├── package.json
├── package-lock.json
├── playwright.config.js
├── .github/workflows/test.yml
├── .gitignore
├── README.md
└── SETUP.md
```

**If you have the files on your computer**, clone your repo, copy the files in, and push:

```bash
git clone https://github.com/<your-username>/ScriptureTyping.git
cd ScriptureTyping
# copy all the project files here, including the hidden .github folder and .gitignore
git add .
git commit -m "Add Scripture typing game with tests"
git push
```

Notes:
- Don't copy a `node_modules` folder. It's rebuilt by `npm install`, and `.gitignore`
  keeps it out of git anyway.
- Files and folders starting with a dot (`.github`, `.gitignore`) are hidden by default.
  On a Mac press **Cmd+Shift+.** in Finder to show them. On Windows, in File Explorer, go to
  **View → Show → Hidden items**.
- If the push is refused because the repo already has a README or license from when you
  created it, run `git pull --rebase origin main`, then `git push` again. If both versions
  have a `README.md`, keep this project's one.

When it's done, open `https://github.com/<your-username>/ScriptureTyping`. You should see
`index.html` in the file list.

---

## 2. Get the repo on your computer

Skip this if you just did step 1 on this computer.

```bash
git clone https://github.com/<your-username>/ScriptureTyping.git
cd ScriptureTyping
```

GitHub may ask you to sign in the first time you push. The easiest ways are GitHub
Desktop (desktop.github.com) or the GitHub CLI (`gh auth login`). GitHub doesn't accept
your account password in the terminal.

---

## 3. Play it on your computer

From inside the `ScriptureTyping` folder:

```bash
npm start
```

Open **http://localhost:8000** in your browser. Press **Ctrl+C** in the terminal to stop it.

Without Node.js you can use Python instead: `python3 -m http.server 8000` (on Windows:
`py -m http.server 8000`).

You need an internet connection, because the verses come live from bible.helloao.org.

---

## 4. Set up and run the tests

Do this once:

```bash
npm install                        # installs Playwright, the browser test tool
npx playwright install chromium    # downloads the browser the tests use (about 150 MB)
```

On Linux, if the browser complains about missing libraries, run
`npx playwright install --with-deps chromium`.

Then, whenever you want:

```bash
npm test                 # everything: 62 unit tests, then 10 browser tests
npm run test:unit        # only the unit tests (instant)
npm run test:watch       # rerun unit tests every time you save a file
npm run test:e2e         # only the browser tests (a few seconds)
npx playwright test --headed   # watch the browser while the tests run
```

You should see `# pass 62`, `# fail 0` and `10 passed`. The tests use a fake copy of the
Bible API (`tests/fixtures/api/`), so they work offline.

---

## 5. Check the automatic tests on GitHub

The file `.github/workflows/test.yml` tells GitHub to run every test on each push and pull
request.

1. Open your repo on GitHub and click the **Actions** tab.
2. You should see a run called **Tests** for your last push. A green tick means everything
   passed, and a red cross means something failed. Click it to see which test.
3. If the Actions tab asks you to enable workflows, click the button to enable them.

When a run fails, the full test report is attached to it under **Artifacts**
(`playwright-report`).

---

## 6. Put the game on the web with GitHub Pages

1. In your repo, go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Set **Branch** to `main` and the folder to `/ (root)`, then click **Save**.
4. Wait a minute or two, then refresh the page. GitHub shows the address:
   **`https://<your-username>.github.io/ScriptureTyping/`**

Every time you push to `main`, the live game updates within a few minutes.

> On a free account, GitHub Pages needs the repo to be **public**. A private repo can use
> Pages only on a paid plan.

---

## 7. Stop broken code from reaching the live game (recommended)

This makes GitHub refuse to merge a change into `main` unless the tests pass.

1. Go to **Settings → Branches → Add branch ruleset** (or **Add classic branch protection
   rule** on older layouts).
2. Target the `main` branch.
3. Turn on **Require a pull request before merging**.
4. Turn on **Require status checks to pass** and add the check called **test**. It appears
   in the list after the workflow has run at least once.
5. Save.

From then on, you make changes on a branch and merge them through a pull request (step 8).
If you'd rather keep pushing straight to `main` while you're learning, skip this step. The
tests still run on every push, they just won't block anything.

---

## 8. Everyday workflow for adding a feature

```bash
git switch main
git pull                              # get the latest version
git switch -c add-timed-mode          # a new branch for your change

npm run test:watch                    # leave this running in one terminal
```

1. **Write a test** for the new behaviour. Rules go in `core.js` with a test in
   `tests/unit/core.test.js`. Add a browser test in `tests/e2e/game.spec.js` only for a new
   main path through the game.
2. Watch it **fail**, then write the code until it **passes**.
3. Play the game with `npm start` to check that it feels right.
4. Run **`npm test`** to make sure nothing else broke.
5. Commit and push:

```bash
git add .
git commit -m "Add timed mode"
git push -u origin add-timed-mode
```

6. On GitHub, click **Compare & pull request**, wait for the green tick from the tests, then
   click **Merge**. GitHub Pages then updates the live game.

---

## 9. Troubleshooting

| Problem | Fix |
|---------|-----|
| `npm: command not found` / `node is not recognized` | Install Node.js from nodejs.org, then **close and reopen** the terminal. |
| `Error: listen EADDRINUSE :::8000` | Something else is using port 8000. Stop it, or run `node tests/server.js 8080` and open http://localhost:8080. |
| Browser tests say `Executable doesn't exist` | Run `npx playwright install chromium`. |
| `Cannot find module '@playwright/test'` | Run `npm install` in the project folder. |
| The game says "Could not reach the Bible API" | Check your internet connection. Some school or work networks block bible.helloao.org. |
| The live site shows a 404 | Wait a few minutes after turning Pages on. Check that `index.html` is at the top level of the repo, not inside a subfolder. |
| The Actions run fails at `npm ci` | Make sure `package-lock.json` is committed. |
| The tests pass locally but fail on GitHub | Open the failed run, download the `playwright-report` artifact, and open its `index.html` to see what happened. |
| `git push` is rejected with "fetch first" | Someone (or GitHub itself) changed the repo. Run `git pull --rebase`, then push again. |
