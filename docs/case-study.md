# Case study: table booking with a live floor plan

A portfolio project by Minhajul Hasan. The restaurants and guests in the screenshots are invented.

[Try it live](https://table-booking-ff6ba.web.app). The landing page has a floor plan you can book on without an account.

## The problem

Many small restaurants still take bookings by phone and write them in a paper diary. Calls arrive during service, the diary is in one place, and nothing stops two people being promised the same table.

## What I built

- Guests open a link or scan a QR code, choose a time and a table, and book.
- The owner sees it on the floor plan straight away, then seats, moves or closes the booking with a tap.
- Owners set up their own restaurant: opening hours, closed dates, booking rules and one of eight looks in their own colours.
- A room designer lets them draw their real room: its shape, tables, areas such as a terrace, and fixtures.
- Both sides are told about new, changed and cancelled bookings while the site is open.
- It runs on Firebase's free plan, with no server to look after.

## One hard decision

With no server of my own, the database had to be the referee. Each half-hour at each table is a record that can be created once and never overwritten. A booking and its records are saved together or not at all. If two guests press the button at the same moment, one wins and the other is offered what is left.

The same rules check opening hours. They cannot work out timezones, so each restaurant stores its coming clock changes, and the rules read the local time from those.

## What is provisional

- No confirmation emails or reminders yet. They need a paid plan.
- One restaurant per owner and no staff accounts.
- Not yet tried by a working restaurant.
