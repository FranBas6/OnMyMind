<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logos/png/onmymind-logo-dark.png" />
    <img src="public/logos/png/onmymind-logo.png" alt="OnMyMind" width="420" />
  </picture>
</p>

<p align="center">
  <b>Get it out of your head.</b><br />
  A list app to jot down whatever is on your mind in seconds (tasks, shopping, events and notes)
  and find it again when you need it.
</p>

<p align="center">
  <b>English</b> · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-5A4BE6?style=flat-square&logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-5A4BE6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-5A4BE6?style=flat-square&logo=supabase&logoColor=white" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-offline%20first-5A4BE6?style=flat-square&logo=pwa&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-1%2C700%2B-5A4BE6?style=flat-square&logo=vitest&logoColor=white" />
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/movil-inicio-oscuro.png" />
    <img src=".github/readme/movil-inicio-claro.png" alt="Home: the inbox and the lists, each with its own icon" width="200" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/movil-pagos-oscuro.png" />
    <img src=".github/readme/movil-pagos-claro.png" alt="Recurring payments: the monthly and yearly total, direct debits, one due today and a free trial" width="200" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/movil-hoy-oscuro.png" />
    <img src=".github/readme/movil-hoy-claro.png" alt="Today: what is due across every list" width="200" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/movil-captura-oscuro.png" />
    <img src=".github/readme/movil-captura-claro.png" alt="Quick capture understanding «the Friday at 9pm»" width="200" />
  </picture>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/escritorio-compras-oscuro.png" />
    <img src=".github/readme/escritorio-compras-claro.png" alt="Desktop: sidebar, a list and a product with six months of price history" width="860" />
  </picture>
</p>

## What it is

Most to-do apps make you decide where something goes before you can write it down. OnMyMind does
it the other way round: you capture first, in a couple of seconds, and organise later, if you
want to. It is a mobile-first web app that installs like a native one, works without a
connection, and grew from a simple inbox into lists that hold notes, tasks, purchases and events
side by side. The app is in Spanish; it is the one I use every day.

## Features

- ⚡ **Capture in seconds.** The + on the phone or ⌘⇧Space on the computer, straight into the
  inbox. It understands written dates («Cena con Marta el viernes a las 21h»), a pasted list
  becomes one item per line, and anything shared from another app is saved too.
- 🗂️ **Lists that hold anything.** A list has no fixed type: notes, tasks, purchases and events
  live together, with sublists inside. Each list has its colour and an icon or emoji. To decide
  between options, a «pick one» sublist with a side-by-side «Compare» view.
- 🛒 **Purchases with prices.** The price is read from the shop page when you paste the link, a
  product can have several shops, and the list adds it all up. Every morning prices are checked
  again on their own (where the shop allows it), the history is kept and you get a notification when one drops.
- 💸 **Recurring payments.** Subscriptions and bills with their charge date: direct debits mark
  themselves as paid on the day, and the ones you pay yourself show up in Today as a reminder.
  What they add up to per month and per year, free trials with a reminder to cancel in time, and
  every month's charges on the calendar.
- 📎 **Documents.** PDF, Word, Excel or PowerPoint files on anything, so the invoice, the
  contract or the ticket is always at hand.
- 📅 **Today and the agenda.** What is due today across every list, any other day through its
  calendar, custom repeats, reminders and a morning summary. Events can also be subscribed to
  from the iPhone Calendar or Google Calendar.
- 👥 **Live sharing.** A list is shared with a link, and what the other person does shows up
  instantly, with their initial on what they add or complete.
- 🔒 **Private things.** A private key that opens with Face ID, a fingerprint or Touch ID. With
  it, protected notes encrypted on the device (the Wi-Fi password, the alarm code) and hidden
  lists that do not show up anywhere until unlocked.
- 📴 **Works offline.** It installs as an app, opens instantly with what is cached, and changes
  made without a connection are sent, in order, when it comes back.

## Technical highlights

- **Offline first, for real.** The TanStack Query cache is persisted to IndexedDB, and every
  write that can wait goes through a durable mutation queue that survives closing the app and is
  replayed in order when the connection returns. Optimistic updates everywhere, with rollback.
- **Security in the database, not in the client.** Row Level Security on every table, with the
  sharing rules (who sees a list, who can change the list itself and who can only work with what
  is inside it) enforced in PostgreSQL and covered by pgTAP tests. A strict Content Security
  Policy: no inline scripts, and only two from outside, both Cloudflare's (the sign-in captcha and
  the cookieless analytics).
- **Client-side encryption.** Protected notes are encrypted with AES-GCM before they leave the
  device. The vault key is wrapped with PBKDF2 (600,000 iterations) from the private key, and
  with the WebAuthn PRF extension so Face ID can unlock it. The database only ever sees
  ciphertext; decrypted text lives in memory and is dropped when the app locks.
- **Real-time without leaks.** Changes are broadcast from the database to a private channel per
  user, carrying ids only; each client refetches what it can see, so RLS still decides.
- **Prices that update themselves.** A scheduled Edge Function (`pg_cron`) reads product pages
  in layers (JSON-LD, product and Open Graph meta tags, microdata), stores the history and sends Web Push
  notifications (VAPID) when a price drops.
- **A well-behaved bot.** The page reader always identifies itself, obeys each shop's
  `robots.txt`, explains at `/bot` what it reads and how to opt out, and refuses internal
  addresses, checking where a domain actually resolves to, not just how it is written.
- **A light first load.** Nothing loaded at start-up imports a feature's screens, which cut what
  the sign-in page downloads by over a third; the rest arrives with each screen.
- **Error reports without personal data.** Sentry is only downloaded when something fails, and an
  allow-list rebuilds every report before it leaves: the error, the screen and the browser, never
  what people write, who they are or their IP. A test runs the real library and checks what goes
  over the network. Scheduled functions report their failures too.
- **Shops never see who is looking.** Product photos are copied once to private storage through an
  Edge Function and served from there, so opening a shared list does not reveal anyone's IP.
- **Charges that record themselves.** A PostgreSQL function scheduled with `pg_cron` records
  each direct-debit charge with its date and moves the payment on to the next one, without anyone
  opening the app; if months were missed it records each of them, and never the same one twice.
- **Dates and repeats.** An in-house Spanish natural-language date parser that declines when it
  is unsure, and recurrence rules (RRULE) computed identically in TypeScript and SQL, checked
  against a shared set of cases.

## How I work

- **Concept before code.** The product is written down first: features, data model,
  architecture and design system. Then each phase is planned in small sessions, each with its
  goal, the files it touches and a verification checklist that has to be met before closing it.
- **Design before code.** Every screen is designed first, as a design system with tokens tuned
  for WCAG AA contrast. Anything the design does not cover is decided explicitly and written
  down, never improvised in the code.
- **Decisions on record.** Architecture decisions are written as ADRs (13 so far): from
  Supabase vs Firebase and PWA vs native to the threat model of the private features.
- **Small, verified changes.** One branch per task, squashed into `develop`, with `main` only
  moving forward by fast-forward. A pre-push hook runs the type check, Deno checks for the Edge
  Functions, lint with zero warnings and the whole test suite: nothing red gets pushed.
- **Code that is easy to find your way around.** Organised by feature (lists, Today, sharing,
  the private features…) and, for the largest one, items, by topic: notes, events, purchases,
  payments, photos and documents, each with its logic, components and tests side by side.
- **Tested at every level.** Over 1,300 app and Edge Function tests (Vitest and Testing Library, written from the
  user's point of view), over 450 database tests (pgTAP) for RLS and SQL functions, and an
  end-to-end pass in a real browser, CSP included, before a session is closed. Every database
  change is a migration with its own tests.
- **QA before launch.** A full test pass of the app (functionality, accessibility, security,
  performance and legal) found 50 issues; they were fixed in ten batches, each one tested before
  it was merged.
- **Ready for things to go wrong.** A GitHub Action backs up the database and the uploaded files
  every night, encrypted, and keeps them for 30 days. The first backup was downloaded, decrypted
  and checked table by table.
- **Tools.** Besides the usual ones, I use AI assistants (Claude Code and Claude Design) to
  speed up implementation and design iterations, always within the plans, rules and checks
  above.

### By the numbers

| Phases | ADRs | Migrations | Design iterations | App tests | Database tests |
| :----: | :--: | :--------: | :---------------: | :-------: | :------------: |
|   6    |  13  |     40     |        31         |   1,328   |      462       |

## Tech stack

| Layer     | Technology                                                                       |
| --------- | -------------------------------------------------------------------------------- |
| Front end | React 19, TypeScript (strict), Vite, TanStack Router and TanStack Query          |
| UI        | Tailwind CSS 4, shadcn/ui and Radix, lucide icons, Recharts, dnd-kit             |
| Back end  | Supabase: PostgreSQL with RLS, Auth, Storage, Realtime and Edge Functions (Deno) |
| App       | PWA with its own service worker, IndexedDB cache, Web Push, WebAuthn             |
| Quality   | Vitest, Testing Library, pgTAP, ESLint (type-checked), Prettier, Husky           |
| Running   | Cloudflare Pages, Web Analytics and Turnstile, GitHub Actions, Sentry, Resend    |

---

More about this project and my other work on my portfolio: [franbasguil.pages.dev](https://franbasguil.pages.dev/en/projects/onmymind/)
