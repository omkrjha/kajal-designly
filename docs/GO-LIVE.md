# Put the new website online

The website itself stays on Netlify and the server on Render, like the old one. The old website keeps working until step 4, and its database is never touched.

## 1. Put the code on GitHub

Make a new, empty, private repository, for example `kajal-designly`. Then, in this folder:

```bash
git init -b main && git add . && git commit -m "New website"
```

```bash
git remote add origin https://github.com/YOUR-NAME/kajal-designly.git && git push -u origin main
```

Passwords are in `server/.env`, which is never uploaded.

## 2. Start the new server on Render

1. In the Render dashboard, choose **New**, **Blueprint**, and pick the repository. Render reads `render.yaml`.
2. Fill in what it asks for:

| Name | Value |
| --- | --- |
| `MONGODB_URI` | The address of your MongoDB Atlas database. The old server has it under Environment. The new website makes its own database in there, `kajal_designly`. |
| `OWNER_EMAIL` | The email address Kajal signs in with |
| `OWNER_PASSWORD` | A **new** password of at least 12 characters. Don't reuse the one from the old website. |
| `RESEND_API_KEY` and the three `RAZORPAY_…` | Leave them empty for now |

3. When it is running, open its address with `/api/health` at the end. It should say `{"ok":true}`.
4. If the address is not `https://kajal-designly.onrender.com`, put the right one into `netlify.toml`, next to `to =`, and push that change.

## 3. Try it on Netlify first

1. In Netlify, choose **Add new project** and pick the repository. All settings come from `netlify.toml`.
2. Open the address Netlify gives you, such as `something.netlify.app`, and look at every page.

The forms and `/manage` don't work on this trial address, because the server only accepts changes from kajaldesignly.com. Until the domain has moved, use `/manage` on the address of the server on Render; it shows the same website.

## 4. Move the domain

1. In the **old** Netlify project, under **Domain management**, remove `kajaldesignly.com`.
2. In the **new** project, add it. If the domain's DNS points to the old project by name, change that record to the new project's name. Netlify shows what to enter.
3. Sign in at `kajaldesignly.com/manage`, change something small and save it. Send yourself a message with the contact form.
4. In Render, **suspend the old server** (`portfolio-backend`). On it, anyone could make an account with full rights.
5. In [Google Search Console](https://search.google.com/search-console), send in `https://kajaldesignly.com/sitemap.xml`.

Old addresses such as `/projects` and `/products` lead to the new pages.

## 5. Turn on the emails

1. Open a free account at [Resend](https://resend.com). The free plan sends up to 100 emails a day.
2. Under **Domains**, add `kajaldesignly.com`. Resend shows a few DNS records. Add them where the domain's DNS is managed (in Netlify, if the domain uses Netlify DNS: **Domain management**, **DNS records**). They don't change the website. Wait until Resend says **Verified**.
3. Under **API Keys**, make a key that can only send ("Sending access").
4. In Render, under **Environment**, put it into `RESEND_API_KEY`. Nobody else should see this key, so don't put it into a chat or on GitHub.
5. Send yourself a message with the contact form. An email should arrive at the address in `OWNER_EMAIL`. Look in the spam folder too.

Emails come from `hello@kajaldesignly.com`. That address can only send. For an answer to reach you, fill in the email address under **About and links** in `/manage`; answers to the download emails then go there.

## 6. When you want to sell

1. Read the four texts under **Policies** in `/manage` and make them true for you. They are a starting point, not legal advice.
2. Open a [Razorpay](https://razorpay.com) account. They check the website and its policy pages.
3. Add the product in `/manage` and upload its ZIP there, under **Files for buyers**. Don't use Google Drive: a Drive link can be passed on, and doesn't run out.
4. In the Razorpay dashboard, make **test** keys first. Put them into `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on Render.
5. Under **Webhooks**, add `https://kajal-designly.onrender.com/api/v1/gateway/razorpay` (the address of your server on Render) for the events `payment.captured` and `order.paid`. Make up a secret, and put the same one into `RAZORPAY_WEBHOOK_SECRET`. This way an order is still marked as paid if the buyer closes the page too early.
6. Buy something from yourself with a test card. Then replace the test keys with live ones.

## Good to know

- **Render's free plan sleeps** after 15 quiet minutes and needs up to a minute to wake up. Visitors don't notice, because the page shows its built-in content and wakes the server in the background. `/manage` tells you to wait. If you sell regularly, the smallest paid plan is worth it.
- **Large files**: if a big upload in `/manage` fails, do it on the address of the server on Render instead.
- **`TRUST_PROXY`** tells the server how many stations a visitor passes before reaching it, so it can slow down someone who tries passwords. It is set to 2. If you get "Too many attempts" without a reason, try 3.
- **Space**: the free database of MongoDB Atlas holds 512 MB. The kits are under 3 MB each, so this is plenty. For ebooks with video or packs over 60 MB, the files would have to move to a storage service such as Cloudflare R2.
- **Backups**: everything Kajal adds is in MongoDB Atlas. `npm run pull-content` keeps a copy of the public part in this folder, but not messages, orders, hidden things or files for buyers.
