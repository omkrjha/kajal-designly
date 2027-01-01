# How it is built

Three npm workspaces, all TypeScript:

| Folder | What it is |
| --- | --- |
| `content` | The rules for the content (zod), the built-in content, and the list of public pages. The other two use it, so a rule exists only once. |
| `server` | Express 5 and MongoDB. Node runs the TypeScript directly; there is no build step. |
| `web` | React 19, React Router, Vite, Tailwind 4 |

## The server

One folder per subject in `server/src/modules`: accounts, content, pictures, files, messages, orders, mail. Inside each:

- `domain`: types, and what the subject needs from a database, as an interface
- `application`: the rules, without Express or MongoDB
- `infrastructure`: MongoDB
- `http`: routes

`app.ts` puts the parts together and opens nothing, so tests can use it. `main.ts` reads the settings and starts it. Every error is `{ "problems": ["A sentence for people"] }`.

Decisions worth knowing:

- **There is one account**, made from `OWNER_EMAIL` and `OWNER_PASSWORD`. There is no sign-up. A new password in the settings signs everyone out.
- **The content is one document with a revision number.** If two windows save, the second is told to reload instead of overwriting the first.
- **The server decides the price** and checks Razorpay's signature. What the browser says about a payment is never believed.
- **Files for buyers have no public address.** They are streamed through the order, and only with the newest key of that order. The key is behind the `#` of the link, so it doesn't end up in the logs of page visits. `files/application/signZip.ts` adds the buyer's name to a ZIP while it is sent.
- **Emails never hold up a sale.** They go out in the background and are tried three times. If one fails, the owner sees it next to the order. `mail/domain/mailer.ts` is the interface for another email service.

## The website

`web/src/features` has one folder per subject, `web/src/app` the frame and the routes, `web/src/shared` what several subjects use. Colours, fonts and sizes are all at the top of `web/src/styles/index.css`.

- **Content** (`features/content/contentStore.ts`): a page starts at once with what this browser saw last, or the built-in content. Then it asks the server and updates itself.
- **The jigsaw** (`features/jigsaw`): `shapes.ts` cuts the pieces with the round knob of the logo, `engine.ts` moves and draws them on one canvas, `JigsawHero.tsx` connects that to the page. It stops drawing when nothing moves. "Do it for me" is there for keyboards, and with reduced motion nothing flies.
- **HTML per page** (`web/tools/pagesPlugin.ts`): the build writes a file for each page with its own title, description and picture, because WhatsApp and some search engines don't run JavaScript.

## Add a field

1. Add it to `content/src/schema.ts`, with a default, so that saved content stays valid.
2. Show it in the page under `web/src/features`.
3. Add an input in `web/src/features/manage/contentTabs.tsx`.
