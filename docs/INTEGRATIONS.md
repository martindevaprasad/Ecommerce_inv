# Integrations guide

How to connect photo storage, email and WhatsApp, and how the background jobs run.

## Where the keys go

**In the app.** Open **Settings → Integrations**, press **Connect** next to a service, fill in the form and save. Only owners and admins can see this screen. Each studio connects its own storage, email and WhatsApp.

- Keys are encrypted (AES-256-GCM) before they are stored. Only the server can read them.
- A saved secret is never shown again. To change other fields, leave the secret box empty and it is kept.
- **Edit** changes a connection. The plug icon disconnects it and deletes the saved keys.
- Until a service is connected the app keeps working: uploads add sample images, and messages are written to the log as *Skipped*.

**One thing to set on the server before going live:**

```
SETTINGS_ENCRYPTION_KEY=<a long random string>
```

Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. This is the key that encrypts everything entered in the Integrations screen. Keep a copy somewhere safe. If it is lost or changed, the saved keys cannot be read and must be entered again; nothing else is affected. Without it the app still works, using a key derived from the database address — fine for trying things out, not for production.

| Where you run the API | Where server variables go |
| --- | --- |
| Local (`npm run dev`) | `server/.env` (copy from `server/.env.example`) |
| Vercel | Project → Settings → Environment Variables, then redeploy |
| Any other host | That host's environment / secrets screen, then restart |

**Optional: deployment-wide defaults.** The same settings can also be given as server variables (`STORAGE_*`, `SMTP_*`, `WHATSAPP_*` — listed in `server/.env.example`). A studio that has not connected its own service uses these. What a studio saves in the app always wins. The app then shows the connection as *Set on the server*.

---

## 1. Photo storage (S3 or Cloudflare R2)

Any S3-compatible bucket works: Cloudflare R2, AWS S3, Backblaze B2, Wasabi, DigitalOcean Spaces, MinIO.

### How it works

1. The photographer picks files in a gallery.
2. The browser makes a small JPEG preview of each photo (1600 px on the long edge).
3. The API issues a signed upload link per file, valid for 15 minutes.
4. The browser sends the original and the preview **straight to the bucket**. Photos never pass through the API server, so file size is not limited by it.
5. The gallery shows previews. Originals are downloaded through short-lived signed links.

RAW files (`.cr3 .arw .nef .dng`) are stored as they are. Browsers cannot decode them, so they show as a named tile without a preview.

Files are laid out as `<organisation>/galleries/<gallery>/originals/…` and `…/previews/…`.

### The form

| Field | Required | Meaning |
| --- | --- | --- |
| Provider | — | Fills in sensible defaults for R2, Amazon S3, Backblaze B2, DigitalOcean Spaces or any other S3-compatible service |
| Bucket name | yes | The bucket you created |
| Endpoint | all except Amazon S3 | Service address, e.g. `https://<account-id>.r2.cloudflarestorage.com` |
| Region | yes | `auto` for R2; the bucket's region for Amazon S3, e.g. `ap-south-1` |
| Access key ID | yes | From the access key you created |
| Secret access key | yes | Shown once by the provider; stored encrypted |
| Public URL | no | CDN or public bucket address for previews. Leave empty to keep the bucket private |
| Use path-style addresses | no | Only for MinIO and some self-hosted services |

**Save and test** saves the connection and checks that the bucket can be reached.

**Changing buckets later.** Photos already uploaded stay in the old bucket; the app does not move them. Galleries uploaded before the change stop showing until you copy the files across (the folder layout is the same) or switch back.

### Option A — Cloudflare R2 (recommended: no download fees)

1. Cloudflare dashboard → **R2** → **Create bucket**. Name it, e.g. `studio-photos`. Location: Automatic.
2. **R2 → Manage R2 API Tokens → Create API token**. Permission: **Object Read & Write**. Scope it to this one bucket. Copy the *Access Key ID* and *Secret Access Key* — the secret is shown once.
3. Note your **Account ID** (shown on the R2 overview page).
4. Open the bucket → **Settings → CORS Policy** and paste the policy below.
5. In **Settings → Integrations → Photo storage → Connect**, choose *Cloudflare R2* and enter:
   - Endpoint: `https://<account-id>.r2.cloudflarestorage.com`
   - Region: `auto`
   - Bucket name, Access key ID and Secret access key from the steps above

### Option B — AWS S3

1. S3 → **Create bucket** in the region nearest your clients (Mumbai is `ap-south-1`). Keep **Block all public access** on.
2. IAM → create a user with an access key and this policy (replace the bucket name):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::studio-photos/*" },
    { "Effect": "Allow", "Action": ["s3:ListBucket"], "Resource": "arn:aws:s3:::studio-photos" }
  ]
}
```

3. Bucket → **Permissions → Cross-origin resource sharing** → paste the policy below.
4. In **Settings → Integrations → Photo storage → Connect**, choose *Amazon S3* and enter the region (`ap-south-1`), the bucket name and the two keys. There is no endpoint to fill in.

### CORS policy (required for both)

The browser uploads directly, so the bucket must accept requests from the address the app is served on. Replace the origins with yours and keep `localhost` only while developing.

```json
[
  {
    "AllowedOrigins": ["https://app.yourstudio.in", "http://localhost:5173"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

If uploads fail with "Storage answered 403" or a CORS error in the browser console, this policy is the first thing to check.

### Private or public?

- **Private (default)** — leave *Public URL* empty. Every preview and download uses a signed link that expires. Best for client work.
- **Public** — set *Public URL* to a public bucket URL or CDN domain. Previews load faster and can be cached, but anyone holding a link can open it. Originals are still downloaded through signed links.

### Checks and limits

- **Test connection** checks that the bucket exists and the key can reach it. It does not test CORS — upload one real photo to confirm that.
- A gallery cannot be sent to a client until it has photos.
- Deleting a photo, or deleting a booking, removes its files from the bucket.
- Uploads go in batches of 20, three files at a time. Keep the tab open until the progress bar finishes.
- Not built yet: resumable uploads for very large video files, and a client-facing gallery link (the client portal was left out on purpose).

---

## 2. Email (SMTP)

Any SMTP provider works. Good options for India: Amazon SES, Zoho ZeptoMail, Brevo, Resend, Postmark. Avoid a personal Gmail account — it rate-limits and lands in spam.

### Setup

1. Create an account with a provider and **verify your sending domain** (they give you SPF and DKIM records to add to your DNS). Without this, mail goes to spam.
2. Create SMTP credentials.
3. In **Settings → Integrations → Email → Connect**, enter:

| Field | Example |
| --- | --- |
| SMTP host | `smtp.zeptomail.in` |
| Port | 587 for most providers; 465 for SSL/TLS |
| Username | Given by the provider (often `apikey` or your login) |
| Password or API key | Stored encrypted |
| From | `Venus Studio <hello@venusstudio.in>` — the address must be on your verified domain |
| Reply-to | Optional; where client replies go |

4. Save, type your own address next to **Send test**, and check the message arrives (and not in spam).

### What gets sent

| Event | When | Attachment |
| --- | --- | --- |
| Quotation sent | "Mark as sent" with *Also send it to the client* ticked | The quotation PDF |
| Booking confirmed | Booking moves to Confirmed | — |
| Payment receipt | A payment is recorded | — (receipt number in the text) |
| Event reminder | The day before each event | — |
| Photos ready for selection | Gallery sent for selection | — |
| Final gallery delivered | Gallery delivered | — |
| Balance reminder | Invoice passes its due date | — |

Each one can be switched off per channel in **Settings → Client notifications**.

---

## 3. WhatsApp — implementation plan

**Short answer: yes, this app can push WhatsApp notifications itself.** It uses Meta's official *WhatsApp Business Cloud API*. The sending code is built and queued through the same outbox as email. What remains is account setup on Meta's side, which only you can do, plus template approval.

### What you need to know first

- WhatsApp does not allow a business to send free-form text to a client out of the blue. Business-initiated messages must use a **template** that Meta has approved. This app sends templates only.
- The phone number you connect **cannot be in use on the normal WhatsApp or WhatsApp Business phone app**. Use a new number, or migrate the existing one (it stops working in the phone app).
- Meta charges per delivered template message. In India, utility templates (confirmations, receipts, reminders) cost a fraction of a rupee each; marketing templates cost more. Check Meta's current rate card before going live.
- Meta reviews templates. Utility templates are usually approved within minutes to a day.

### Phase 1 — Meta account (about one hour, plus verification wait)

1. Create or open a **Meta Business portfolio** at business.facebook.com.
2. At developers.facebook.com → **Create app** → type **Business** → add the **WhatsApp** product.
3. In *WhatsApp → API Setup* you get a test number immediately. Use it for the first test.
4. **Add your real phone number** and verify it by SMS or call. Set the display name (your studio name; Meta reviews it).
5. Complete **business verification** in Business Settings → Security Centre. Unverified accounts are limited to 250 business-initiated conversations per day; verified ones start at 1,000 and rise automatically with good quality.
6. Add a payment method under WhatsApp Accounts → Payment settings.

### Phase 2 — Permanent access token

The token on the API Setup page expires in 24 hours. For production:

1. Business Settings → Users → **System users** → Add (role: Admin).
2. Assign it your app (Full control) and your WhatsApp account (Full control).
3. **Generate token** → select your app → expiry *Never* → permissions `whatsapp_business_messaging` and `whatsapp_business_management`.
4. Copy the token and the **Phone number ID** (API Setup page — this is not the phone number itself).
5. In **Settings → Integrations → WhatsApp → Connect**, enter:

| Field | Meaning |
| --- | --- |
| Phone number ID | The long number from the API Setup page |
| Access token | The permanent System User token; stored encrypted |
| Default country code | `91` — added to ten-digit numbers saved without one |
| Template language | Must match the language your templates are created in (`en`, `en_US`, `ta`…) |
| API version | Leave as it is unless Meta retires it |
| Template name prefix | Optional, e.g. `venus_` |

No app ID or app secret is needed for sending; those are only required for the webhook step listed at the end of this section.

Then save and use **Send test**. This sends Meta's built-in `hello_world` template to the number you type. On the test number, the recipient must first be added to the allowed list on the API Setup page.

### Phase 3 — Create the seven templates

WhatsApp Manager → **Message templates → Create**. Category **Utility**, language **English** (must match *Template language* in the form). The name must match exactly, and the body must use the same number of variables in the same order. The wording is yours to change — only the name and variable order matter.

| Template name | Variables, in order | Suggested body |
| --- | --- | --- |
| `quotation_sent` | 1 client name · 2 studio name · 3 quotation number · 4 total amount · 5 valid until | Hi {{1}}, thank you for considering {{2}}. Your quotation {{3}} for {{4}} is ready and valid until {{5}}. Reply here if you would like any changes. |
| `booking_confirmed` | 1 client name · 2 booking title · 3 event date · 4 studio name | Hi {{1}}, your booking "{{2}}" is confirmed for {{3}}. We will be in touch before the day. — {{4}} |
| `payment_received` | 1 client name · 2 amount · 3 receipt number · 4 balance due | Hi {{1}}, we have received your payment of {{2}}. Receipt number {{3}}. Balance due: {{4}}. Thank you. |
| `event_reminder` | 1 client name · 2 event name · 3 event date and time · 4 venue | Hi {{1}}, a reminder that {{2}} is on {{3}} at {{4}}. Our team will arrive ahead of time. |
| `gallery_selection` | 1 client name · 2 gallery title · 3 studio name | Hi {{1}}, your photos from "{{2}}" are ready. Please share your selections so we can begin the final edit. — {{3}} |
| `gallery_delivered` | 1 client name · 2 gallery title · 3 studio name | Hi {{1}}, your final gallery "{{2}}" has been delivered. Thank you for choosing {{3}}. |
| `payment_reminder` | 1 client name · 2 invoice number · 3 balance due · 4 due date | Hi {{1}}, a gentle reminder that {{3}} is due on invoice {{2}} (due {{4}}). Please ignore this if you have already paid. |

Meta rejects templates that start or end with a variable or have variables side by side; the bodies above avoid that. If you want a prefix on the names (for example `venus_quotation_sent`), set *Template name prefix* to `venus_`. The exact names the app will use are listed in **Settings → Client notifications**.

### Phase 4 — Go live

1. Switch the Meta app from Development to **Live** mode.
2. In **Settings → Client notifications**, tick WhatsApp for the events you want. Start with *Payment receipt* and *Booking confirmed*.
3. Record a small test payment against your own number and confirm the message arrives.
4. Watch **Settings → Message log** for a week. Failed messages show Meta's error text and a **Retry** button. Common ones:
   - *Template name does not exist in the translation* — name or language does not match.
   - *Number of parameters does not match* — the template has a different number of variables.
   - *Recipient not in allowed list* — you are still on the test number.

### How sending works inside the app

- When something happens (payment recorded, booking confirmed…) a row is written to the **outbox** in the same database transaction. If the action fails, no message is queued.
- The `outbox.deliver` job picks rows up every minute and sends them. A failure is retried up to five times with growing gaps.
- Phone numbers are normalised: a bare ten-digit number gets the default country code (`91`).
- Reminders are sent once per event or invoice, never twice.

### Not built yet — the natural next steps

| Step | What it adds | Effort |
| --- | --- | --- |
| Attach the quotation PDF in WhatsApp | A *document header* template; the PDF is uploaded to Meta first. Today the PDF goes by email, and the **Share** button on a quotation hands it to the WhatsApp app on your phone | Small |
| Delivery and read receipts | A webhook endpoint that Meta calls; the message log shows Delivered / Read | Small |
| Incoming replies | The same webhook; replies saved against the lead or customer | Medium |
| Opt-out handling | Record "STOP" replies and stop messaging that client | Small, needs the webhook |

Until the PDF step is built, the fastest manual route is: open the quotation → **Share** → pick WhatsApp. On a phone this attaches the PDF directly.

---

## 4. Background jobs

| Job | Runs | What it does |
| --- | --- | --- |
| `outbox.deliver` | every minute | Sends queued emails and WhatsApp messages |
| `invoices.overdue` | hourly | Marks invoices past their due date as overdue, creates a follow-up task, queues a balance reminder |
| `events.reminder` | hourly | Queues the day-before reminder for tomorrow's events |
| `leads.followup` | hourly | Creates a call task for leads whose follow-up date has passed |
| `quotations.expire` | every 6 hours | Marks sent quotations past their validity as expired |
| `galleries.expire` | every 12 hours | Archives published galleries whose share link has expired |
| `housekeeping` | daily | Deletes expired sign-in sessions, old job logs, unfinished uploads and delivered messages older than 90 days |

Each job records when it last ran, so nothing runs twice and nothing is lost if the server restarts. **Settings → Background jobs** shows the last run and result of each, with **Run now**.

### Long-running server (local, Railway, Render, Fly, a VPS)

Nothing to do. The API runs the jobs on a one-minute timer (`JOBS_IN_PROCESS=true`, the default). If you run more than one API instance this is still safe — each job claims its run in the database first.

### Vercel (serverless)

A serverless function is not running between requests, so something must call it:

1. Set `CRON_SECRET` to a long random string in the Vercel project.
2. Have a scheduler call `GET https://<your-domain>/api/v1/jobs/cron` with the header `Authorization: Bearer <CRON_SECRET>`. Each call runs whichever jobs are due.

Two ways to schedule it:

- **Vercel Cron (Pro plan)** — add this to `vercel.json`. Vercel sends the `CRON_SECRET` header itself.

  ```json
  "crons": [{ "path": "/api/v1/jobs/cron", "schedule": "*/5 * * * *" }]
  ```

  The Hobby plan only allows one run per day, which is too slow for message delivery.

- **Any external scheduler (works on every plan)** — cron-job.org, GitHub Actions, UptimeRobot or EasyCron, every 5 minutes, with the header above. Where a custom header is not possible, `?key=<CRON_SECRET>` on the URL also works.

A five-minute schedule means a message can wait up to five minutes before it is sent. That is fine for receipts and reminders.

---

## 5. Online meetings (Google Meet and Zoom)

Staff schedule a video call from an enquiry (the lead drawer) or a booking (the customer card). The app creates the meeting at the provider, saves the join link, adds it to the Calendar, and sends it to the client by email and WhatsApp. A reminder goes out about an hour before.

### How it works

- **Providers are plug-ins.** Each one is a file in `server/src/services/meetings/` implementing `MeetingProvider` (create, update, delete, refresh, optional webhooks) and is listed in `index.ts`. The Settings card draws its form and setup steps from the provider's manifest, so adding Microsoft Teams means one new server file and no web changes.
- **One connection per studio per provider** (`MeetingConnection`). Tokens and keys are sealed with the same AES-256-GCM key as the other integrations and never reach the browser.
- **Tokens refresh on demand**, just before a call to the provider, so nothing has to stay in memory between requests (this matters on Vercel). If the provider refuses the connection (password changed, access revoked), it is marked *Reconnect needed* and Settings says so.
- **Who can do what:** owners and admins connect providers. Owners, admins, branch managers, sales and coordinators can schedule (`meetings.manage`). Anyone who can see the enquiry or booking can see its meetings and join links. Zoom's *Start as host* link is shown only to people who can schedule.
- The meeting is created at the provider first and saved here only if that worked. If saving here then fails, the provider meeting is deleted again.

### Google Meet (OAuth: each studio signs in with Google)

Set up once per deployment:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the **Google Calendar API**.
2. Under **APIs & Services → OAuth consent screen**, choose *External*, then add the scopes `openid`, `email` and `https://www.googleapis.com/auth/calendar.events`.
3. Under **Credentials → Create credentials → OAuth client ID → Web application**, add this authorised redirect URI:
   `<APP_URL>/api/v1/meetings/oauth/google_meet/callback`
   For local development that is `http://localhost:5173/api/v1/meetings/oauth/google_meet/callback`.
4. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `APP_URL` (the public address, e.g. `https://app.yourdomain.in`) on the server.
5. While the app is in *Testing* mode, only test users listed on the consent screen (at most 100) can connect. `calendar.events` is a sensitive scope, so before other studios can use it, submit the app for Google's verification, which takes a few days to a few weeks.

Each studio then opens **Settings → Online meetings → Google Meet → Connect** and signs in. Meetings go on that account's primary calendar with a Meet link. Google does not email guests itself (`sendUpdates=none`); the studio's own messages do that.

### Zoom (Server-to-Server OAuth: each studio pastes its own app keys)

Nothing to set up on the server. Each studio:

1. Signs in at [marketplace.zoom.us](https://marketplace.zoom.us/) with the Zoom account that should host the meetings, then goes to **Develop → Build App → Server-to-Server OAuth App**.
2. Adds the scopes `meeting:write:meeting:admin`, `meeting:update:meeting:admin`, `meeting:delete:meeting:admin` and `user:read:user:admin`, then activates the app.
3. Pastes the **Account ID**, **Client ID** and **Client Secret** into **Settings → Online meetings → Zoom**. The app checks them with Zoom before saving.
4. Optional, for two-way sync: under **Feature → Event Subscriptions**, copies the *Secret Token* into the form and saves. Then pastes the webhook address that Settings shows (`<APP_URL>/api/v1/webhooks/zoom/<id>`) and subscribes to *Meeting started, ended, updated* and *deleted*. Zoom validates the address when it is saved. After that, changes made in Zoom show up in the app.

### WhatsApp templates

Online meetings add three messages to **Settings → Client notifications**, each with its own template to approve in Meta (`meeting_invite`, `meeting_reminder`, `meeting_cancelled`). Their variables are listed there. Email works without templates.

### Not built yet

- Microsoft Teams (Graph `onlineMeetings`): add `services/meetings/teams.ts`.
- Google push notifications (Calendar `watch` channels) so changes made in Google Calendar sync back. Zoom already syncs through its webhook.
- Per-staff connections, so each photographer hosts from their own account.

---

## Checklist

- [ ] `SETTINGS_ENCRYPTION_KEY` set on the server and a copy kept safe
- [ ] Bucket created, connected in Settings, CORS policy added, *Test connection* passes, one real photo uploaded and downloaded
- [ ] Sending domain verified, email connected in Settings, test email received (not in spam)
- [ ] Meta business verified, number added, WhatsApp connected in Settings with a permanent token, `hello_world` test received
- [ ] Seven templates approved (ten with online meetings); names match **Settings → Client notifications**
- [ ] On Vercel: `CRON_SECRET` set and a scheduler calling `/api/v1/jobs/cron`
- [ ] Online meetings: `APP_URL` set; for Google Meet, `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` set and the consent screen verified; a test meeting created from an enquiry
- [ ] Studio address, GSTIN, payment details and standard terms filled in under **Settings → Quotations, invoices & receipts**
