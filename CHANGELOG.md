# Changelog

Notable changes to Vědomé utrácení (Mindful Spending). The version lives in `package.json` and in `FA_VERSION` (`fa-core.jsx`), is shown under More, and a test keeps the two in step. Each version is also a [GitHub release](https://github.com/usnea-communitas/vedome-utraceni/releases).

## Unreleased

## 3.2.0 — 2026-12-22 — jars with faces

New:

- **The vessels are little characters now.** Round glass jars on small feet, each with a face and something on its head: two leaves for *Need*, a flower for *Fun*, an acorn cap for *Future me*, and pointed hats in the Wizard theme. They look content while there is something in them, fall asleep when empty and are only surprised, never cross, when more was spent than planned. Their widths and levels mean exactly what they did before.
- **Every feature explains itself.** The first time you meet one, two or three sentences beside it say how it works, and several can be tried right there on made-up numbers: move through a month and watch the jars, grow a goal's tree to the top of its stake, close months and see the rings. *Got it* puts an explanation away for good; one screen never shows more than one.
- **More → How it works** keeps all the explanations together.

Changed:

- The jars are drawn with smooth edges on every screen. On some phones the finished picture had jagged edges, cloudy empty glass and a base that looked cut off.
- The goal trees stand on the same rounded shelf, without the slanted, hard-cut one.
- Without 3D, the flat jars have the same shape, faces and hats.
- A narrow vessel shows its share with the percent sign.
- The welcome screen on a phone introduces the three jars.

## 3.1.0 — 2026-12-22 — a year in rings

The app now lives with the month as it turns: it helps to close it, keeps a line for next time, and lets money move when plans change.

New:

- **Closing the month.** In the last three days of a month and the first ten of the next, the Overview invites you to look back. The Reflection says what the numbers say (facts, no grades), offers to send what is left to a goal, and keeps a line you write to yourself. That line comes back on the Overview the next month. Closing locks nothing.
- **The year in tree rings.** Every closed month is one ring of a tree: the more went to *Future me*, the wider it is, and its colour is how the month felt.
- **Pour from one vessel to another.** When one part runs over, top it up from another with a slider and watch the levels move. It holds for that month only; the next one starts by the plan again.
- **Regular payments.** Rent, energy or savings from the plan wait on the Overview until you write them down, each with one tap. Savings named like a goal go straight into it.
- **Think it over.** *I don't have it yet* puts a wish on a shelf for a day. Let it go or buy it; the shelf adds up what you let go this year.
- **A goal reached has its moment,** and its tree can move to a grove of finished goals, where it no longer counts as waiting.
- **Search** through the expenses of every month.

Changed:

- **An expense is quicker.** The amount alone is enough: the name is optional, the day is always today with *Yesterday* one tap away, and a known name brings its category. *Future me* offers your goals.
- **The first setup fills the vessels.** The split you choose is the plan right away. Naming a piece of it, such as the rent, takes the money out of the undivided part instead of making the plan bigger.
- The Reflection asks one question at a time and has its own month, so looking back no longer moves the whole app. Its tip follows from your numbers.
- A past month says what *stayed*, months before you began are empty instead of planned, and a line says when you are looking at another month than today's.
- The add button steps aside while you read down and comes back when you move up.
- Your name can be changed under *More*.

Lighter on the phone:

- The 3D measures itself. A few small pictures at the start tell how fast the device draws glass; a slower one gets fewer pixels, never other proportions. A device too slow to move it shows one finished picture per change, and the slowest gets the flat vessels.
- A tree in the breeze draws half the frames, a small tremble of the hand no longer wakes the 3D, and below a fifth of the battery nothing moves (where the browser tells).

## 3.0.0 — 2026-12-22 — your month in glass

The app now has things in it, not only charts of them. Everything it did before works as before, and an expense takes the same number of taps.

New:

- **The month in glass.** The Overview opens on glass vessels standing on their card. Each is as wide as its part of the plan and as full as what is left of it; *Future me* fills up instead. An expense makes the level drop, the plan in one tap pours the vessels full, and an empty clear one holds what is not allocated yet. The depth is drawn so that the front never foreshortens: equal areas are equal money. A tap on a vessel lists its expenses.
- **Goals are trees.** Every goal is a tree of its own kind beside a stake, and reaches as high up the stake as the goal is full. A deposit makes it grow, branch by branch; a finished goal blooms. The same tree stands beside the goal's name.
- **A real place.** *Forest Calm* stands in a beech wood in the morning, *Wizard* in an astronomer's study at night. The tabs are places in one wide picture: moving between them moves the view the same way, and the new screen comes from its own side.
- **A window of its own on a computer.** No picture of a phone any more: the scene fills the window, the app is a column in it, and the month or the goals stand large beside it.
- **The categories of a new expense are small vessels too:** the tint drops while the amount is being typed.

Changed:

- One card on the Overview holds what two said before (the split, and the plan against the reality), and the goals have one card instead of two.
- Section titles are ordinary titles, without small capitals above them.
- A month without any income says to add it first, instead of praising a balanced plan.

Under the hood:

- The 3D is about 500 lines of plain WebGL 2 (`fa-3d.jsx`), no library. It draws only while something moves and then stops; without WebGL 2, or on a computer without a graphics card, the same vessels and the goal tree are drawn flat by the page. With reduced motion everything stands still in its final state.
- The looping background video (0.6 MB, decoded all the time) is gone; the picture of the scene is about 0.25 MB on a phone and only a 2 kB preview with *Save data* on.

## 2.2.0 — 2026-12-21 — change what you wrote, and see the months side by side

A walk through the whole app, looking for what gets in the way in everyday use.

New:

- **Change an expense.** Tap an expense to change its amount, name, day or category; *Undo* brings the old one back. Until now a typing mistake meant deleting and writing it again.
- **All expenses of a month.** The Overview shows the last four; *All expenses* opens the whole month by day, with a filter for each category and its total.
- **Goals can change.** A goal's name and amount can be edited, money can be taken out of it (never more than it holds) and every deposit or withdrawal has its *Undo*. A withdrawal is recorded on its day, so *Future me* in that month goes down too.
- **When you get there.** With deposits in at least two months, a goal says when it will be reached at the pace of the last three. It is arithmetic, not a promise: without a steady pace it says nothing.
- **Recent months.** The Reflection shows up to six months side by side, *Need*, *Future me* and *Fun* in one column each, with the amounts in words; tapping a month switches to it, so last month can be reflected on in January.
- **What is left for a day.** Under *Fun* in *Plan vs. actual*, the current month says how much a day the rest of the plan makes.
- **A monthly reminder** on the last day of the month, for the reflection, beside the daily and weekly ones.
- **New expense from the home screen.** Holding the installed app's icon offers *New expense* (`?add=1`), where the system supports it; a PIN still comes first.

Fixed:

- **"Left" in *New expense* was wrong.** It compared the 50 / 30 / 20 target with the plan, so a fully planned month said 0 Kč left before anything was spent. It is now the plan less what was spent, and it follows the amount as it is typed.
- **Yearly income** counted a one-off income twelve times; it now counts once.
- **The month turns while the app is open.** Left open over midnight on the last day, the app went on showing the old month as the current one.
- A category with nothing in it no longer draws a dot in the money pie, and the pie is centred on narrow screens; a fifth income source has a colour.
- The *Undo* message no longer covers the add button; *Add goal* and *Detail* are readable on the Magical theme's night sky.
- Keyboard and screen reader: income columns are buttons, chosen options say they are chosen, fields in the plan have names, a sheet gives the focus back where it was opened, Enter moves the onboarding on and each step announces its heading.

For contributors: `CHROMIUM_PATH` runs the browser tests with a Chromium that is already installed.

## 2.1.2 — 2026-12-01 — the keyboard stays in the sheet, and no plan says so

Found by clicking through the live app.

- **The keyboard stays in the open sheet.** *New expense* and *Settings* now keep Tab and Shift+Tab inside the sheet, and *New expense* is announced as a dialog and takes the focus when it opens, so a keyboard or screen-reader user no longer lands on the page behind it.
- **No "over plan" without a plan.** A month with expenses but no plan yet said *over plan* and *{v} over plan* for every category; it now says *no plan yet*, and *Plan and reality* shows what was spent.
- **The goal step says why Continue is off.** Choosing a goal without an amount left the Continue button dim with no word; a short line now says the goal needs a name and an amount (or can be skipped, as before).

## 2.1.1 — 2026-11-13

Fits and words: every screen checked in five languages at every phone width and in the laptop frame, the texts that did not fit now do, the translations read a second time, and the tests run in the engines of Safari and Firefox too.

- **Every language at every width** (S-18). A new browser test walks the lock screen, the onboarding, the six tabs and every sheet in all five languages, at 320, 360, 390 and 430 px and in the phone frame on a laptop, in both themes, and fails on text that runs past its box or the button it is on, is cut off, or leaves the screen (names someone typed may still end in an ellipsis). It found, mostly on 320–360 px phones: labels under More ending in an ellipsis (*Делікатні нагадування*, *Łagodne przypomnienia*, *Recordatorios suaves*, *Jemné připomínky*) — they now wrap; the category choice in *New expense* running off the screen in Ukrainian — the buttons now wrap their text; tab names running into each other in Ukrainian — a longer name now gets the width it needs; the month and the 50 / 30 / 20 pill leaving the screen beside a long title in the Magical theme — they move under the title, and the title gets a little smaller on a narrow phone; *Zainwestowano* cut short in the goals summary; and, in Safari and Firefox only, the compound-interest note and its source date running past the screen. The test runs with the other browser tests, side by side across the widths, in about a minute.
- **A second reading of the translations** (S-19). Polish, Ukrainian and Spanish were compared with the Czech source: the app's own names, the informal address, the placeholders and the length. Clear mistakes are corrected: nine Ukrainian PIN and chart texts said Ви where the app says ти; the savings part is now *Przyszłe ja* and *Майбутнє я* everywhere (it was also *Przyszły ja*, *Przyszłą mnie*, *Майбутній я* and *Майбутню себе*); Spanish *Bienvenida de nuevo* assumed a woman where the Czech *Vítej zpět* does not (now *Hola de nuevo*); two percentages are written like the other fifteen. Twelve places a native speaker should decide now open each review sheet in [`docs/translations/`](docs/translations/), with what was changed; [`notes.json`](docs/translations/notes.json) records both, and a new [glossary](docs/translations/GLOSSARY.md) lists the app's names in every language and how it speaks.
- **Tests in the engines of Safari and Firefox** (S-17). The browser tests also run in WebKit and Firefox (`BROWSER=webkit npm run test:e2e`), in a second workflow beside CI. They found one thing: opening the app, even locked by the PIN, wrote the default 50 / 30 / 20 split into the browser's storage; now a split is stored only once it is chosen. One test is skipped in Firefox with its reason (Playwright's offline mode there fails a reload before the service worker can answer). The compile check now also covers the Czech page.

## 2.1.0 — 2026-11-13

The fourth round, all of it inside the app: data that does not disappear without a word (a backup reminder, a backup with a password, the browser asked to keep the data, two tabs that keep each other's changes), a demo for a facilitator who sees the app for the first time, a Czech address with a Czech share picture, tips with sources and accessibility checked on every screen.

- **Data that does not disappear** (V-09). Once there is something to keep, the app asks the browser to keep the data for good: Safari and Chromium browsers decide without a prompt, Firefox asks after a tap on the privacy page, which now also says whether the browser has promised it and how Safari's seven-day clean-up works. A quiet line on the Overview reminds of a backup two days after the start and 30 days after each backup, saves one in a tap and, in Safari on an iPhone, points to the home screen; it can be hidden for 14 days or turned off under More → Data. A change the browser refuses to store is reported at once with a backup offered, two open tabs keep each other's changes, and damaged data open a calm page that can now restore a backup, with its password if it has one.
- **A backup with a password:** under More → Data, *Back up with a password* encrypts the backup right in the browser (AES-256-GCM with a key from PBKDF2-SHA-256, 600,000 rounds), so it can go by email or onto a shared drive. *Restore from backup* recognises such a file and asks for the password; a wrong password or a changed file changes nothing. The plain backup stays as it was.
- **A demo without filling anything in** (V-12). A facilitator who sees the app for the first time no longer has to go through the onboarding with their own numbers or know the workshop link: *Explore a demo*, a quiet link under *Start* on the welcome screen, opens the first workshop story on the Overview, in the language chosen there, with made-up data kept apart from the visitor's own (the workshop's storage); one more tap puts the story's income into a 50 / 30 / 20 plan. A bar on every screen says it is a demo and ends it; ending deletes the demo and returns to the welcome screen or to the visitor's own app, whose data stays byte for byte the same (tested in English and Czech at 360 px, with axe).
- **A Czech address** (V-13). The app is Czech at heart, yet its only address said `lang="en"` with an English description and share picture, so a Czech search or a shared link showed an English card. <https://vedome-utraceni.vercel.app/cs/> is the same app with a Czech title, description and share picture (`og-cs.jpg`, the original with its text in Czech), a canonical address, `hreflang` both ways, the app's structured data on both pages and a second entry in the sitemap. Opened there, the app speaks Czech and remembers it; ?lang= and workshop links work as before, the service worker serves each address its own page offline, and English stays the default at /. `npm run compile` writes `cs/index.html` from `index.html` (the host still has no build step).
- **How we protect your data:** a new *Privacy* section in More, also in a workshop, shows where the numbers live (this browser, the files you save, nothing on a server) and what is good to know about the PIN, both kinds of backup, another device, deleting and the workshop.
- **Expenses as a spreadsheet:** a CSV table of every expense (date, name, category, amount in Kč), oldest first, that Excel, Numbers and LibreOffice open with Czech letters intact: it starts with a byte-order mark, separates columns with a semicolon in Czech, Polish, Ukrainian and Spanish and with a comma in English, and keeps a name that starts like a formula as text.
- **Add to home screen:** a short guide under *Mindful Spending* in More, for iPhone (iOS 26 included) and Android, with the phone's own buttons drawn in. It says that a home-screen app on an iPhone keeps its own storage, apart from Safari, and how a backup carries the data over.
- **Tips with sources:** each of the four tips has a fact from a named source, linked under the card with the day it was checked: three come from the Czech Ministry of Finance's 2020 measurement of financial literacy (half of Czechs consider whether they can afford something before buying; 70 % of households use standing orders; 41 % set financial goals), one from Cornell University's research on experiences and things. Facts without a source are gone, and the tip texts claim only what the sources say.
- **The simulator in today's money:** a switch shows the result at 2 % inflation a year, the Czech National Bank's target, with a note that inflation varies (15.1 % in 2022, Czech Statistical Office). The note under the simulator now names its source: the S&P 500 returned about 10 % a year from 1928 to 2025 before inflation (A. Damodaran, NYU Stern).
- **Only what the app can back up** (V-11). Eight sentences no longer state facts no source supports: the onboarding, the category notes on Tips and two reflection tips now describe what the app does or suggest a step without promising the result.
- **Accessibility checked on every screen** (V-10). The axe check (WCAG 2.1 A and AA) ran only on the workshop screens. `tests/e2e/a11y.test.mjs` now runs it on every onboarding step, the six tabs and every sheet (adding an expense, income, security, reminders, the home-screen guide, how we protect your data, a backup with a password and restoring one), in both themes, in English and Czech, in CI. It found nothing to fix; a list of exceptions with reasons is ready in the test and empty.
- **A learning aid, not financial advice:** the Tips screen and the reflection's tip say so.
- Settings sheets close with Escape, take the focus when they open and give it back to the row that opened them.
- `npm run sources:check` opens every source; a monthly workflow writes the result into one issue labelled `source-check`.

## 2.0.0 — 2026-11-12

The third round, live since 10–11 November 2026: the plan belongs to a month, a first plan takes one tap, and the app comes with a workshop mode and a kit for facilitators. It is a major version because the data model changed: plans are kept per month and backups use format 2 (older backups still restore).

- **Plan vs. actual:** the plan belongs to a month and carries over to the next months until it is changed; an item that does not repeat counts only in its month. Expenses no longer raise the plan: the new *Plan vs. actual* card on the Overview and the Reflection shows how much of each category's plan the month has used, and goal deposits count as put aside for *Future me*.
- The old single plan becomes the plan of the current month on the first start, and a copy of it is kept; backups now carry the monthly plans (format 2), and older backups still restore.
- **A plan in one tap:** right after onboarding, the empty plan offers the split chosen there (*Put 50 / 30 / 20 into the plan*, on the Overview and in Plan). Each part becomes one repeating item, *Not split yet*, to break down later, and Undo takes it back. From opening the app to a plan takes eight actions. The parts of the income are rounded so they add up to it exactly (the remainder goes to *Need*), and the empty Overview's English next-step hint names *Need* as the category is called.
- **Workshop mode:** a link or QR code (`?workshop=1&lang=cs`) opens the app for a financial-literacy workshop. A participant picks one of three made-up stories of young people (Ema, a student with a part-time job; Tomáš and his first paycheck; Lucie, moving in with her boyfriend) and works through five tasks in the ordinary app: split the income, find the leak, set a goal, an unexpected expense (it comes filled in), looking back. Ticked tasks and the story's data are kept under `fa.workshop.*`, so a participant's own plan, language, theme and PIN in the same browser are never read or changed; *End and delete* removes the workshop and opens the participant's own app. It works offline after the first load. *For the facilitator* has the link, a QR code per language, a 45-minute timing and questions for each task. Stories and tasks are in all five languages; the Polish, Ukrainian and Spanish texts await a native speaker's review like the rest.
- **A kit for facilitators** in [`docs/workshop/`](docs/workshop/README.md), in Czech and English: a 90-minute lesson plan and a 45-minute version that follows the timing in the app, four printable worksheets, slides, questions to discuss, common problems, an anonymous paper questionnaire and a table of the points of the Czech Financial Literacy Standard (Ministry of Finance, 2017) that the lesson covers, each one quoted and marked as covered, partly covered or not. The Markdown files are the source; `node scripts/workshop-pdf.mjs` makes three PDFs per language, and *For the facilitator* in the app links to them (Polish, Ukrainian and Spanish get the English kit). A test keeps the numbers in the lesson plans and slides in step with the stories the app seeds. The materials are CC BY-NC-SA 4.0.
- **A faster first screen on phones:** the stored fonts are cut to the weights and letters the app uses (1.2 MB → 0.8 MB in all), and the welcome heading has a font of its own (23 kB instead of 90); the backdrop's blurred light and grain fade in once the page has loaded instead of holding back the first screen; a phone no longer draws the device frame first; the service worker registers three seconds after the load; the home-screen icons are small files of their own. The first screen now needs about half the data it did.
- Back buttons are called *Back* again in English (the facilitator's page and onboarding said *Undo*); the Undo button after deleting an expense is *Vrátit zpět* in Czech.
- The link under the version line in More is gone, and the preview image shows only the app's names.
- Every read and write of the browser's storage now goes through one place (`faStorage` in `fa-storage.jsx`).

## 1.3.0 — 2026-11-10

The second improvement round, live since 8 November 2026.

- **Undo:** a deleted expense comes back with the Undo button.
- **Onboarding:** Skip really skips the first goal, and the PIN can be typed on a physical keyboard.
- **Clearer screens:** every screen has one h1 and a proper heading outline (the smoke test checks it); a row shows an arrow only when it opens something, and the tip category cards no longer look like buttons.
- **One name per language:** the app is called *Mindful Spending* in English and goes by one name in every language.
- **Reflection and themes:** the "Tense" band has its own clay colour, darkened in the Wizardly theme so warnings stay readable on parchment; the Wizardly theme keeps its night sky, with still stars, in the calm scene.
- **Live-site check:** after every production deployment a workflow checks that the site serves the deployed build, that every file the service worker caches exists and that onboarding reaches the overview without errors.
- Accessibility check (axe): 43 screens in both themes and two languages, no findings.

## 1.2.0 — 2026-10-25

The first improvement round and the open-source release.

- **Open source (24 October):** MIT for the code, CC BY-NC-SA 4.0 for the media; README with screenshots, contributing guide, code of conduct, security policy and templates; GitHub Actions CI.
- **Languages:** English by default, with the language chosen on the welcome screen or under More → Language; Polish, Ukrainian and Spanish completed (machine-assisted, not yet checked by native speakers); dates and numbers follow the interface language, amounts stay in Kč.
- **Plan and money:** plan amounts are edited in place; typed amounts accept thousands separators and a decimal comma; the year goals on the Overview became real goals, and old ones are migrated; the Overview legend fits narrow phones.
- **Safety:** backups are checked before they are restored; a forgotten PIN has an honest way out; deleting a goal asks first; the app is inert behind the PIN lock; a render error shows a recovery page instead of a blank screen; conservative security headers on Vercel.
- **Accessibility:** tip cards work from the keyboard, controls are labelled, text contrast is at least 4.5:1, the page has landmarks and inactive buttons are really disabled; reduced motion and Save-Data switch to the calm scene, and the forest video loads only after onboarding.
- **Reliability:** a hash-stamped `app.js` and a network-first service worker never mix two versions of the app; the app icon went from 256 kB to 96 kB; unit, translation, build and browser smoke tests run in CI.
- **Desktop:** the phone frame scales to fit laptop screens, and the label above it stays readable.
- **Design tooling:** the Impeccable design skill and review hooks for Claude Code and Codex.

## 1.1.0 — 2026-09-23

- The Overview follows the real current month, with month and year switching; expenses carry a date and are filtered by month; clearer labels and a next step for an empty plan.
- The categories run Need, Fun, Future me; Forest Calm is the default theme, with a new forest video without a watermark.
- Security: a PIN only, stored as a SHA-256 hash; the simulated Face ID is gone.
- Reminders as a calendar file (.ics) instead of notifications that did not work.
- More → Data: back up to a file and restore from a backup.
- Gender-neutral texts in the reflection, tips and simulation; cards and settings rows work from the keyboard with a visible focus.
- The JSX is precompiled into `app.js` with production React from `vendor/` (no Babel in the browser); a service worker for offline use; a meta description and Open Graph tags.

Earlier history is in the git log.
