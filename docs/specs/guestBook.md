# Product spec: Guestbook

Date: 2026-12-27 · Status: product decisions closed, ready for an implementation plan · Owner: Juan

This spec says what the feature does and why. How it is built (storage, rendering, moderation channel) is left open in §10.

## 1. What it is and why

A page where any visitor can leave a short signature (name, country, a tweet-length note and, optionally, their website) and read other people's, filtered by country.

**Goal:** give the site some personality. It is a detail for people who explore, a nod to the guestbooks of the old web.

**What it is not:** social proof or a metric. The page has to look good and make sense with 3 signatures or with 300. It does not compete with the case studies for attention.

**Success:** someone passing by signs because reading the other signatures made them want to, and a reader leaves feeling there is a person behind the site.

## 2. Decisions

| Topic | Decision |
|---|---|
| Identity | Anonymous form. No login, no email. |
| Moderation | Nobody sees a signature until Juan approves it. |
| After sending | A thank-you view takes the place of the back link, title and form: a title, a message that the signature is under review, and a button back to the guestbook. The signature itself is not shown, not even to its author. It has no URL of its own: a reload brings back an empty form. |
| Publishing delay | An approved or removed signature may take a few minutes to show up or disappear. |
| Reading pace | Juan reviews signatures once a week. Internal commitment: the page promises no deadline. |
| Name | Free text. Nicknames are fine. |
| Country | Pick from a list. Preselected option: "Prefer not to say". |
| Note | Required, up to 280 characters, no line breaks. |
| Website | Optional. |
| Form placement | On its own page, `/{locale}/guestbook/sign/`, short. The list has a button that leads there, under the lead. |
| Privacy and removal lines | The privacy line is with the form. The removal line is with the list. |
| Each signature shows | Name (linked if they left a website), country name, note, and the month it was sent. |
| Flags | None. The interface is text-first, and Windows usually renders flag emojis as letters. |
| Date | Month sent, in the site's existing format ("dic 2026" / "Dec 2026"). |
| Filter | Only countries that have signatures, with their count, plus "All" and "No country". |
| Order | Newest first, by date sent. |
| Pagination | None in v1: every signature is on the page. Revisit at around 100. |
| Languages | One shared list on both pages. The interface is translated; notes stay as written. |
| Voice | First person, like the rest of the site. |
| How people get there | A link in the footer's second row, after Uses, to the list; the list's button to the sign page. Not in the main nav. |
| Empty page | An invitation to be the first to sign. |
| Search engines | The list is indexed, like the other sections. The sign page is `noindex` and left out of the sitemap. |
| Removals | A small line at the bottom of the list, linking to Juan's public email. |
| Analytics for the sign page | No event of its own: its page view and the signature event are enough. |

## 3. Flows

### 3.1 Sign

1. The visitor opens the guestbook, sees the approved signatures, and presses the button to sign.
2. On the sign page, they fill in name and note and, if they want, country and website.
3. They send it. If something is invalid, the error appears next to the field and nothing they typed is lost.
4. If it was sent, the thank-you view takes the page's place, at the same URL. It says the signature is under review and has a button back to the guestbook. The list does not change.

### 3.2 Moderate (Juan)

1. Juan finds out there are new signatures.
2. He approves or discards each one.
3. Approved: it appears on both language pages with the month it was sent.
4. Discarded: it is never published. The author is not told (there is no way to reach them).
5. A published signature can be taken down later, even if by hand.

### 3.3 Read and filter

1. "All" is the default, newest first.
2. The filter lists only countries with at least one approved signature, with their count, plus "No country" if any signature has none.
3. Picking a country shows only its signatures.
4. The choice is kept in the URL so it can be shared, with the same value in both languages (for example `?country=es`).
5. Switching language keeps the filter. Today the ES/EN switch drops URL parameters, so this is new behavior.

## 4. Fields and rules

| Field | Required | Rule |
|---|---|---|
| Name | Yes | Free text, suggested limit of 40 characters. No HTML. |
| Country | No (default "Prefer not to say") | Closed list, with names in the page's language. |
| Note | Yes | 1 to 280 characters, with a visible counter. An emoji counts as 1. No HTML, no markdown. Line breaks become spaces. |
| Website | No | A valid http(s) URL. Shown as a link on the name, `nofollow ugc`, opening in a new tab with the site's hidden "(opens in a new tab)" notice. |

## 5. Copy

Starting point; Juan sets the final wording.

| Place | ES | EN |
|---|---|---|
| Title and footer link | Guestbook | Guestbook |
| Lead | Pasaste por acá: dejá tu firma. | You stopped by: leave your mark. |
| Button to the sign page | Firmar el guestbook | Sign the guestbook |
| Sign page, back link | ← Guestbook | ← Guestbook |
| Sign page, title | Firmá el guestbook | Sign the guestbook |
| Sign page, lead | Una nota corta alcanza. La leo antes de publicarla. | A short note is enough. I read it before it goes up. |
| Note placeholder | ¿Qué te trajo por acá? | What brought you here? |
| Default country option | Prefiero no decir | Prefer not to say |
| After sending, title | ¡Gracias por firmar! | Thanks for signing! |
| After sending, message | Tu firma está en revisión: la leo antes de publicarla. | Your note is under review: I read it before it goes up. |
| After sending, button | Volver al guestbook | Back to the guestbook |
| Empty page | Todavía no firmó nadie. Tu firma puede ser la primera. | No one has signed yet. Yours could be the first. |
| Removals | ¿Querés que saque tu firma? Escribime. | Want your note removed? Write to me. |
| Filter | Todos · Sin país | All · No country |

Still to write: field labels, send button, error messages, and the page's meta description.

## 6. Fit with the existing site

- **URLs:** `/es/guestbook/` and `/en/guestbook/` for the list, and `/es/guestbook/sign/` and `/en/guestbook/sign/` to sign (the same slug in both languages), all through the existing route map, which also provides the language switch and hreflang.
- **Design:** the site has no text fields, selects, field errors or character counter yet. They are new pieces, built from the existing tokens, and must work in every theme in both day and night modes.
- **Analytics:**
  - A successful signature sends its own event, with no name, note or website. It is not a contact conversion and does not reuse `contact_form_submit`.
  - The removal link does not count as `email_click`, which is a contact conversion.
  - The content of a signature never reaches analytics. This includes session replay, and clicks on a signer's link: today an outbound click sends the link's text, which here would be the person's name.
- **Colophon:** its Deploy row says the Worker only picks the language on `/`. Update it, in both languages, to match how the site works once this ships.
- **Forks:** this repo is also a template. The pages and the footer link exist only where the guestbook is configured, and a fork never inherits Juan's signatures. On Juan's site the guestbook is visible even with 0 signatures.

## 7. Edge cases

- **Double submit:** the button is disabled while sending, and the same browser should not be able to send the same note twice in a row.
- **Sending fails:** the visitor sees an error, keeps what they wrote and can try again.
- **Spam and bots:** Juan should not get 200 bot alerts, even if nothing is published without approval. Protection must be invisible to visitors (no annoying captcha).
- **A link or an email inside the note:** shown as plain text, never turned into a link.
- **Long names or notes with no spaces:** they wrap and do not break the layout.
- **Unknown country in the URL, or one with no signatures:** show "All".
- **Accessibility:** the form works with the keyboard alone, errors and the thank-you message are announced to screen readers, and the filter is an accessible control.
- **Without JavaScript:** the list of signatures is still readable. Filtering and signing may not work.

## 8. Out of scope (v1)

- Login, avatars, reactions or replies.
- Showing authors their own signature while it is under review.
- Automatic translation of notes.
- An admin panel, if the moderation mechanism makes it avoidable.
- A map of signatures or public statistics.
- Telling authors their signature was published.

## 9. Risks

- **"Prefer not to say" preselected** may leave most signatures without a country, and the filter (half the feature) without a point. Check after the first 20 or so; if it happens, try another default or a friendlier question.
- **Few signatures at first:** the page has to work empty or with 2 or 3. No big counts and no "X people signed" in the header.
- **Slow approvals:** if weekly reviews slip, "I read it before it goes up" starts to work against the site.

## 10. Open, to settle in the implementation plan

- Where signatures are stored.
- Whether the page stays static and is regenerated, or is rendered on request. Today every page is static HTML on Cloudflare Workers.
- How Juan is notified, and how he approves, discards and takes down signatures.
- How spam protection works.
