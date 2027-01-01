# Kajal Designly

The website of Kajal, graphic designer: her work, her tutorials, a shop and a contact form. It lives at https://kajaldesignly.com.

- **To put it online**, follow [docs/GO-LIVE.md](docs/GO-LIVE.md).
- **To change what is on it**, sign in at [kajaldesignly.com/manage](https://kajaldesignly.com/manage). You don't need to touch the code.
- **To change the code**, read on, and see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Change the website

| To do this | Go here in `/manage` |
| --- | --- |
| Add a poster, logo, carousel or film | **Work**, then **Add a piece of work** |
| Choose what is on the home page, and which posters become the jigsaw | **Work**, open one, the boxes at the bottom |
| Add a tutorial | **Videos**. Paste the YouTube link; the cover comes by itself |
| Write an article | **Notes** |
| Sell an ebook, design files or a website kit | **Shop**, see below |
| Change the headline, photo, About text, email address or social links | **About and links** |
| Change the privacy, terms, refund and licence pages | **Policies** |
| Read what people wrote in the contact form | **Messages** |
| See who bought what, or send a new download link | **Orders** |

Nothing changes for visitors until you press **Save**. The arrows put things in another order. **Hide from visitors** keeps something without showing it.

## Sell something

1. In **Shop**, add a product with a title, a price, a sentence and at least one picture. Press **Save**.
2. Open it again and add the files under **Files for buyers** (at most 60 MB each).
3. Set it to **On sale** and save.

A price of 0 makes it free; people then only leave their name and email address. For real payments, connect Razorpay first ([docs/GO-LIVE.md](docs/GO-LIVE.md), step 6). To sell through another shop, paste its link under **Sell it somewhere else**.

After paying, a buyer can download at once, and gets the link by email too. This keeps files from being passed around:

- The link works for 72 hours, and each file can be downloaded 5 times.
- A new link, from `/orders`, goes only to the email address of the order. The old link stops working, and the count of downloads goes on.
- Every ZIP gets a small text file with the buyer's name and order number.

Nobody can stop a person from sending on a file they already have, but this makes it awkward. If an honest buyer is stuck, press **Send a new link** under **Orders**: it starts the count again. Both numbers are at the top of `server/src/modules/orders/application/orderService.ts`.

Kajal gets an email about every order and every message. Without an email service ([docs/GO-LIVE.md](docs/GO-LIVE.md), step 5), everything still works, but new links appear on the page instead.

To give money back, refund the payment in the Razorpay dashboard first. Then press **Mark as refunded** under **Orders**, which stops the downloads.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 22.22 or newer.

```bash
npm run dev
```

This installs what is missing, starts a small database and opens the website. Your email and password for `/manage` are in `server/.env`. What you change there stays on your computer and doesn't touch the real website.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts everything |
| `npm run check` | Runs every check and builds the website |
| `npm run pull-content` | Copies what is on the live website into `content/content.json` |

## With or without a server

`VITE_DATA_SOURCE` in `web/.env` decides where the content comes from.

- `api`: from the server. While the server sleeps or is down, visitors see the built-in content, so the page is never empty.
- `static`: only the built-in content from `content/content.json`. The contact form, `/manage` and the shop's own checkout are then off.

Run `npm run pull-content` and publish again now and then, for example after adding new work. The built-in content is then up to date, and Google and WhatsApp get a title and a picture for the new pages.
