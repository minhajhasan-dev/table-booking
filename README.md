# Table booking

Guests sign in and book a table on their phone. It appears on the owner's floor plan the same moment. One system, eight restaurant styles, and each owner can make their own.

**Live:** [table-booking-ff6ba.web.app](https://table-booking-ff6ba.web.app). You can try a booking on the landing page without an account.

Built by [Minhajul Hasan](https://minhajhasan.com). A concept project: the restaurants in it are made up.

![The landing page: a headline beside a floor plan drawn as a ship's deck](docs/landing.png)

| Owner's floor plan | Booking on a phone |
|---|---|
| ![Floor plan with bookings listed beside it](docs/owner.png) | ![Booking form with a table chosen on the plan](docs/booking-phone.png) |

## Run it

Needs Node.js 22 or later.

1. Copy `.env.example` to `.env` and fill in your Firebase web app's settings (Firebase console, Project settings, Your apps). These values are visible in any Firebase website. The security rules protect the data, not the settings.
2. In the Firebase console, turn on Google and Email/Password under Authentication, and create a Firestore database.
3. Publish the security rules once with `npm run deploy`.

```sh
npm install
npm run dev
```

Open http://localhost:5180. This uses your real Firebase project, so new accounts appear in the console under Authentication.

To work without touching the real project, run `npm run dev:local`. It uses a local copy of Firebase, accepts any made-up email, and clears its data when it stops. It needs Java (`brew install openjdk` on a Mac). If a page sticks on "Setting the tables…" after you open several addresses in a row, close the tab and open a new one. Chrome allows only six connections to the local copy. The live site isn't affected.

| Command | What it does |
|---|---|
| `npm run dev:local` | Runs the site on a local copy of Firebase |
| `npm test` | Tests the booking logic and security rules on local emulators |
| `npm run build` | Checks types and builds the website |
| `npm run deploy` | Builds, then publishes the site and security rules |

## Pages

Only the landing page is public. Every other page asks for sign-in first.

| Who | Page | What it does |
|---|---|---|
| Anyone | `/` | Landing page: one evening in a 3D model of the restaurant, told as you scroll |
| Anyone | `/signin`, `/signup/customer`, `/signup/owner` | Google, or an email and password |
| Owner | `/setup` | First visit: details, opening hours and booking rules, tables, style |
| Owner | `/dashboard` | Today's live floor plan: seat, finish, mark a no-show, change, cancel, take a booking |
| Owner | `/dashboard/bookings` | Upcoming, past and cancelled bookings, with search |
| Owner | `/dashboard/guests` | Each guest's visits, no-shows and upcoming bookings |
| Owner | `/dashboard/restaurant` | Details, hours, closed dates, how long a table is held, party size, how far ahead |
| Owner | `/dashboard/tables` | Room designer: room shape, tables (shape, seats 1 to 12, turn), named areas, fixtures, undo |
| Owner | `/dashboard/style` | Choose one of eight looks, then change its colours and heading typeface |
| Owner | `/dashboard/share` | Booking link and QR code |
| Customer | `/explore` | Restaurants whose owners chose to be listed, each in its own style |
| Customer | `/bookings` | Their bookings, live, with changing and cancelling |
| Signed in | `/r/<id>` | A restaurant's booking page, in its owner's style |

An account is a customer or an owner, chosen once when it is created.

A bell on every signed-in page shows live notifications: owners hear about new, changed and cancelled bookings, and guests hear when a restaurant moves, changes or cancels theirs. Sound and browser alerts are optional. Owners can permanently delete cancelled and no-show bookings, and guests can remove cancelled ones from their own list.

## Stack

React, TypeScript, Vite, Tailwind CSS, Lucide icons, Three.js (landing page only), and Firebase (Firestore, Authentication, Hosting) on the free Spark plan.

## Key decisions

**The database prevents double-booking.** A booking also saves one small record for each half-hour it holds, named after the table and time. They are saved together or not at all, and `firestore.rules` lets a record be created but never overwritten. The second guest to reach for a table is refused, even if they bypass the website.

**Guests get one booking a day at each restaurant,** so one account can't take the whole room. A second small record per guest and date enforces it, and it stops counting as soon as that booking is cancelled, finished or moved. The restaurant's own bookings have no limit.

**There is no server to maintain.** The browser talks to Firestore directly, so everything that matters is checked in `firestore.rules`: roles, who can see or change a booking, opening hours, closed dates, table sizes, party size and how far ahead.

**Clock changes are stored with the restaurant.** Database rules have no timezones, so each restaurant keeps its next few clock changes. That is how the rules can check opening hours on the restaurant's own clock. Times are stored as UTC.

**Notifications need no extra records.** Each booking notes its latest change and which side made it, and the account keeps when it last looked. The rules stop either side writing news in the other's name.

**Own colours stay readable.** Text on an owner's colours is set to black or white by contrast, and page backgrounds are kept pale. One floor plan component draws every style and every custom room, so the guest, the dashboard and the previews always match.

**Roles are fixed.** A role is written once and the rules refuse to change it. Only an owner can create or restyle a restaurant, and only their own.

**Firebase Authentication handles every account.** Firestore holds no passwords or emails, and refuses anyone who hasn't signed in.

**The dashboard has its own look.** The eight styles dress only the pages guests see, so the tool stays the same however the restaurant looks.

**The landing page doesn't load Firebase,** and the 3D room is an extra. Words appear first. Devices without 3D, slow devices and visitors saving data get a flat floor plan. The room is built in code, stops drawing off screen, has a pause button and holds still for people who ask for reduced motion.

**App Check is optional.** With a reCAPTCHA Enterprise site key in `.env`, the app proves to Firebase that requests come from this website. `npm run dev` then needs a debug token from `firebase appcheck:debugtokens:create`, saved in `.env.development.local` as `VITE_APP_CHECK_DEBUG_TOKEN`. Never add localhost to the key.

## Privacy

Firebase Authentication holds each person's name and email, plus a profile picture link from Google or a scrambled password for email accounts. Bookings store a name, an optional note and, for phone bookings the owner takes, a phone number. A record of which days each guest holds is kept alongside, by account ID. A guest's email is never shown to a restaurant. Deleting the account erases the account, its restaurant and all its bookings.

## Known limits

- No emails or reminders, and no photo uploads. Both need Firebase's paid plan.
- Notifications arrive only while the site is open in a tab. Alerts with the site closed need a server. Some phone browsers don't show browser alerts at all, so there they appear inside the page.
- Deleting a booking removes it for the guest as well, along with its notification.
- One restaurant per owner, with up to 20 tables, 6 areas and 30 fixtures. No staff accounts.
- Areas are rectangles. A table belongs to the area its centre is in.
- The database checks the size of the room's lists, not every item in them. Only the owner can write them.
- The dashboard loads the last two weeks and everything ahead, and fetches the rest of the last six months when a page needs it.
- The one-a-day limit doesn't stop someone making several accounts. A large group that needs two tables has to call.
- A party still seated past its time shows as occupied on the dashboard only. Guests can still book that table online.
- Explore shows up to 60 restaurants, with no search. Listing is the owner's choice and off by default.

## Fonts

Sofia Sans, Sofia Sans Extra Condensed, Gabarito, Caveat, Yeseva One, Limelight, Bodoni Moda, Marcellus, Alfa Slab One and Pacifico, self-hosted through Fontsource under the SIL Open Font License. All drawings are original SVG, and the 3D models are original too.
