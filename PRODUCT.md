# Product

<!-- impeccable:product-schema 1 -->

The table booking project. The shared guide for all portfolio projects is `../PRODUCT.md`, and it applies here.

Taken from the project's own notes (`../CLAUDE.md`, `../PROJECTS.md`, `README.md`) without an interview. Lines marked *inferred* have not been confirmed by the owner.

## Platform

web

## Users

- **Portfolio visitors, the audience to impress:** owners of restaurants, cafés and small businesses in the UK, Europe, the US, Canada and Australia. They open a link on a phone and decide quickly.
- **Restaurant owners using the app:** set up the restaurant, then run bookings from the floor plan during service.
- **Guests:** open a link or QR code, or browse listed restaurants, then book, change or cancel a table.

*Inferred:* when design needs conflict, the order is the portfolio visitor's first impression, then the guest's booking, then the owner's daily use.

## Product Purpose

Restaurant table booking with a live floor plan, built as a portfolio project for minhajhasan.com. It should show that its maker can build a full-stack, real-time product with correct data, not only a static restaurant site. Success is a business owner trying it on a phone and wanting something like it built.

## Positioning

*Inferred:* owners draw their own room and dress the booking page in their own style, guests pick a real table on that plan, and the owner sees it at once. The database itself refuses double bookings.

## Operating Context

- Demo moment: a guest books on a phone and the table appears on the owner's floor plan without a refresh.
- Owners work at a desk before service and on a phone or tablet during it.
- Guests are mostly on phones. Customers and owners have separate accounts with fixed roles.

## Capabilities and Constraints

- Owner: setup, today's floor plan, bookings, guests, restaurant settings, room designer, style, share link and QR code.
- Guest: listed restaurants, booking with table and area choice, my bookings, notifications while the site is open.
- Currency, timezone, phone format and 12 or 24 hour time are configurable per business where used. Dates are written with the month as a word.
- Collect only the customer data needed and say why (UK and EU privacy law).
- React, Vite, TypeScript, Tailwind CSS, Lucide, Firebase on the free plan. No paid service without asking first.
- Out of scope: payments, multiple branches, staff accounts, photo uploads.
- Undecided: push alerts and email notifications (planned, not yet approved).

## Brand Commitments

- Fictional businesses only, recognisable to the target markets. Never imply a real client.
- The dashboard has its own look. Guest pages use one of eight styles (Deck plan, Kitchen garden, Paper tablecloth, Paris brasserie, Italian trattoria, Greek taverna, British pub, American diner) plus the owner's colours and typeface. Only the owner changes them.
- Short, plain sentences.

## Evidence on Hand

- Screenshots in `docs/`, case study draft in `docs/case-study.md`, automated booking and security-rule tests in `test/`.
- No real customers, testimonials, user counts or results. Do not invent any.
- Only images and fonts we have the right to use, with sources recorded in the README.

## Product Principles

- Design at 375px first, then widen.
- Start from the subject; avoid the generic AI look.
- Design loading, empty, error and success states.
- Nothing shifts under the user while they are using it.
- Use motion to explain a change, and respect reduced motion.

## Accessibility & Inclusion

Fully usable by keyboard with visible focus, WCAG AA contrast, reduced motion respected. Lighthouse mobile 90 or above in every category on public pages.
