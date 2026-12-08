# Bokeh — Studio Flow and Standard Operating Procedure

This is the working procedure for running a job in Bokeh, from the first enquiry to the final payment. It describes what the app does today. Each stage says who acts, what they do, and what the app does on its own.

## 1. The flow at a glance

```mermaid
flowchart LR
  A[Enquiry<br/>Lead: New] --> B[Follow-up<br/>Contacted → Qualified → Consultation]
  B --> C[Quotation sent → Negotiation]
  C -->|Convert to booking| D[Booking: Tentative]
  C -->|Mark lost| X[Lead: Lost]
  D --> E[Confirmed<br/>invoice raised]
  E --> F[Advance payment]
  F --> G[Scheduled]
  G --> H[In progress<br/>shoot day, gallery opens]
  H --> I[Editing]
  I --> J[Awaiting selection<br/>client picks photos]
  J --> K[Client review]
  K --> L[Delivered<br/>final gallery published]
  L --> M[Final payment]
  M --> N[Completed]
```

| # | Stage | Who | Screen | Status after |
|---|---|---|---|---|
| 1 | Capture the enquiry | Sales | Leads → New enquiry | Lead: New |
| 2 | Follow up and qualify | Sales | Leads → open the card | Contacted → Qualified → Consultation |
| 3 | Quote and negotiate | Sales | Leads (drag the card) | Quotation sent → Negotiation |
| 4 | Convert to booking | Sales | Lead → Convert to booking | Lead: Won, Booking: Tentative |
| 5 | Assign crew, confirm | Manager | Booking → Team, Mark confirmed | Booking: Confirmed |
| 6 | Collect the advance | Accountant | Finance → Record payment | Invoice: Partial |
| 7 | Schedule | Manager or coordinator | Booking → Mark scheduled | Scheduled |
| 8 | Shoot and upload | Photographer | Booking, Galleries → Upload | In progress |
| 9 | Edit | Editor | Tasks, Galleries | Editing |
| 10 | Client selection | Editor | Gallery → Send for selection | Awaiting selection |
| 11 | Review and deliver | Editor, manager | Booking → Client review, Gallery → Deliver final gallery | Delivered |
| 12 | Final payment, close | Accountant, manager | Finance, Booking → Mark completed | Invoice: Paid, Booking: Completed |

## 2. Who can do what

| Role | Can do | Cannot do |
|---|---|---|
| Owner, Admin | Everything (Admin: no billing) | — |
| Branch manager | Leads, quotations, bookings, status changes, cancel, payments, invoices, expenses, galleries, tasks, import, archive and delete for their branch | Refunds, packages, org settings, managing users |
| Sales manager | Leads (including reassigning and deleting), quotations, convert, create and update bookings, import data, view finance | Record payments, cancel bookings, galleries |
| Sales executive | Create and update leads, quotations, convert, create **tentative** bookings | Confirm or move bookings, reassign or delete leads, finance |
| Photographer | See bookings they are assigned to, upload photos, their tasks | Leads, finance, publishing a gallery |
| Editor | See assigned bookings, upload, send for selection, deliver gallery, their tasks | Leads, finance, moving booking status by hand |
| Accountant | View finance, record payments and refunds, raise and void invoices, add and edit expenses, view quotations | Leads, changing bookings, galleries |
| Coordinator | Update bookings and move status, tasks | Finance, uploading, cancelling |
| Freelancer | See assigned bookings, upload, their tasks | Everything else |

Photographers, editors and freelancers only see the bookings, tasks and galleries they are assigned to. **Assign the crew before the shoot, or they will not see the job.**

## 3. Procedure

### Stage 1 — Capture the enquiry (Sales)

1. Go to **Leads → New enquiry**.
2. Fill in name, phone or email, **source**, **event type**, event date, location, budget, priority and branch.
3. Save.

The app creates a "Follow up with …" call task due the next day, assigned to the lead owner. If the phone or email matches exactly one existing customer, the lead is linked to that customer.

Standard: every enquiry is entered the same day it arrives, with a phone number.

### Stage 2 — Follow up and qualify (Sales)

1. Open the lead card and log each contact (Call, WhatsApp, Email, Meeting) with a note and a **next follow-up date**.
2. Move the card as the conversation progresses: **Contacted → Qualified → Consultation**.

Logging the first call, message or meeting moves a New lead to Contacted automatically. A plain note does not.

Standard: no open lead without a next follow-up date.

### Stage 3 — Quote and negotiate (Sales)

1. Open the lead and press **Quotation** (or go to **Quotations → New quotation**). The client's name and phone are filled in.
2. Add one section per event — for example "Engagement and Sadangu" and "Wedding and Reception". Give each its date, its list of services (one per line) and its price. **Choose package** fills a section from a package.
3. Pick a **design**. The preview on the right is the exact PDF the client receives. The last page carries your standard terms; edit them for this client if needed.
4. Press **Save**, then **Download PDF** or **Share** (on a phone, Share hands the PDF to WhatsApp).
5. Press **Mark as sent**. The lead moves to **Quotation sent**. Leave *Also send it to the client* ticked to email the PDF if email is connected.
6. When the client answers, press **Client accepted** or **Client declined** on the quotation. Use **Duplicate** to make a revised version instead of changing one already sent.
7. If the client declines altogether, use **Mark lost** on the lead and give the reason.

A sent quotation expires by itself after its *valid until* date. Set your studio heading, default design and standard terms once in **Settings → Quotations, invoices & receipts**.

### Stage 4 — Convert to booking (Sales)

1. On the lead, choose **Convert to booking**.
2. Pick the package, booking title, event type, start and end time, and venue.
3. Leave **Confirm immediately** unticked unless the client has already committed. Sales executives cannot confirm.

The app creates the customer (or reuses the matching one), creates the booking as Tentative, freezes the price (package + 18% GST), marks the lead Won and closes the follow-up task. If several customers match, the app asks you to choose one.

A lead can only become Won by converting it. A lead cannot be converted twice.

For walk-ins and repeat clients, staff can skip the lead and use **Bookings → New booking**, which also allows several event dates, add-ons, a discount, crew and equipment in one go.

### Stage 5 — Assign the crew and confirm (Manager)

1. Open the booking. Under **Team**, use **Assign** to add the **lead photographer** and the **editor** (plus second shooters, assistants as needed).
2. When the client agrees, press **Mark confirmed**.

On confirmation the app:
- raises one invoice (`INV-year-number`) for the full amount, due in 7 days;
- creates "Confirm venue & timeline" (due 7 days before the event) and "Prepare equipment" (due the day before, assigned to the lead photographer);
- re-checks that reserved equipment is still free and blocks the confirmation if another booking holds it.

Standard: assign the lead photographer and editor **before** confirming, so the automatic tasks land on the right people. Tasks created while nobody is assigned stay unassigned.

### Stage 6 — Collect the advance (Accountant)

1. Go to **Finance**, find the invoice, press **Record payment**.
2. Enter amount, method and the reference (UPI ID, cheque number, bank reference).
3. Download the **receipt** from the Payments tab (or from the booking) and send it to the client. Each payment gets its own receipt number, and the receipt shows whether it was an advance, a part payment or the final payment, with the balance still due.

The first payment is recorded as the advance and the invoice becomes Partial. The app rejects an amount larger than the balance.

**Advance before confirmation.** If the client pays before the booking is confirmed, open the booking and press **Raise invoice → Booking amount**. Record the advance against it. Confirming the booking later does not raise a second invoice.

**Extra charges.** For anything on top of the agreed amount — extra album pages, more edited photos, travel — press **Raise invoice → Extra charges** on the booking or in Finance. The amount is added to the booking's total and balance.

**Invoice raised by mistake.** Use **⋮ → Void invoice**. Only invoices with no payment against them can be voided.

The invoice PDF (⋮ → **Download invoice PDF**) shows your address, GSTIN and payment details from Settings.

Standard: the package's advance percentage is collected before the booking is moved to Scheduled. The app does not enforce this; the manager checks the payment bar on the booking.

### Stage 7 — Schedule (Manager or coordinator)

1. Complete the "Confirm venue & timeline" task.
2. On the booking, press **Mark scheduled**.
3. Check the **Calendar** for crew and date clashes.

### Stage 8 — Shoot day and upload (Photographer)

1. On the day, the manager or coordinator presses **Mark in progress**.
2. The app opens a gallery for the booking and creates an "Upload originals" task for the lead photographer, due in 2 days.
3. The photographer opens **Galleries**, picks the booking's gallery, and uses **Upload**. Keep the tab open until the progress bar finishes.
4. The photographer ticks the upload task done.

Open a photo to download the original or delete it. If the gallery shows "Photo storage isn't connected yet", uploads add sample images only — an owner must connect storage first in **Settings → Integrations** (see `docs/INTEGRATIONS.md`).

A booking cannot be cancelled once it is In progress.

### Stage 9 — Edit (Editor)

1. The manager presses **Mark editing**. The app creates an "Edit selects" task for the editor, due in 14 days.
2. The editor works from **Tasks** and the gallery.

### Stage 10 — Client selection (Editor)

1. In the gallery, press **Send for selection**. The gallery becomes Proofing and the booking moves to **Awaiting selection** automatically.
2. Record the client's picks and comments on the photos.

A gallery with no photos cannot be sent.

### Stage 11 — Review and deliver (Manager, then Editor)

1. When selection is done, the manager moves the booking to **Client review**. The app creates a "Deliver final gallery" task for the editor, due in 7 days.
2. Once the client approves, the editor presses **Deliver final gallery**. The gallery is published with a link valid for 180 days, and the booking moves to **Delivered** automatically.

Always do step 1 before step 2. If the gallery is delivered while the booking is still in Awaiting selection, the gallery is published but the booking does not move, and a manager has to step it forward by hand.

If the client asks for changes, move the booking back to **Editing** from Client review.

### Stage 12 — Final payment and close (Accountant, then Manager)

1. The accountant records the remaining balance in **Finance**. The invoice becomes Paid.
2. The manager presses **Mark completed** on the booking. Any tasks still open on the booking are closed.

Standard: do not mark a booking completed while the invoice shows a balance. The app does not block this.

### Cancellations

Only owners, admins and branch managers can cancel, and only before the shoot starts (Tentative, Quotation sent, Confirmed or Scheduled). Cancelling voids unpaid invoices, releases reserved equipment and closes the booking's open tasks. An invoice with money already received is not voided; settle any refund with the accountant.

### Expenses

Record every cost in **Finance → Add expense**: amount, date, category, branch, a description and who was paid. Click an expense to correct or delete it.

### Archive and delete

Use the **⋮** menu on a lead, customer or booking.

- **Archive** hides the record from everyday lists and keeps everything. Use it for old enquiries, past clients and finished bookings. Find archived records with the **Archived** filter and restore them from the same menu.
- **Delete** is permanent and only offered when nothing of value depends on the record: a lead that never became a booking, a customer with no bookings or invoices, a booking that was never confirmed and has no payments. Deleting a booking sends its enquiry back to the pipeline.

Standard: archive by default. Delete only test entries and genuine mistakes.

### Bringing in old data

**Import data** (Workspace menu) loads customers, leads, past bookings and expenses from a CSV file.

1. Choose what you are importing and upload the file. Use **Download a template** if you are starting from a blank sheet.
2. Check the column matching. The app recognises common headings; correct any it missed.
3. Press **Check rows**. Nothing is saved yet — you get a list of rows with problems.
4. Fix the file or accept the skips, then press **Import**.

Dates may be written day-first (`13/03/2025`, `13.03.2025`, `13 Mar 2025`) and amounts with commas or "Rs". Customers already in the app (same phone or email) are matched, not duplicated. Imported bookings keep their old booking number if the file has one, and an amount already paid is recorded as a payment. Imports do not create tasks or send messages.

## 4. What the app does automatically

| When | The app |
|---|---|
| Lead created | Creates a follow-up call task, due next day |
| First call, message or meeting logged | Moves the lead from New to Contacted |
| Lead converted | Creates or reuses the customer, creates the booking, marks the lead Won, closes the follow-up task |
| Booking confirmed | Raises the invoice; creates venue and equipment tasks; confirms equipment holds |
| Booking in progress | Opens the gallery; creates the upload task |
| Booking editing | Creates the edit task |
| Gallery sent for selection | Moves the booking to Awaiting selection |
| Booking client review | Creates the delivery task |
| Gallery delivered | Publishes for 180 days; moves the booking to Delivered |
| Invoice fully paid | Closes payment follow-up tasks |
| Booking completed | Closes remaining tasks on the booking |
| Booking cancelled | Voids unpaid invoices, releases equipment, closes tasks |
| Quotation marked sent | Moves the lead to Quotation sent; emails the PDF if asked |
| Payment recorded | Issues a receipt number; queues a payment receipt message |
| Invoice passes its due date | Marks it Overdue, opens a payment follow-up task, queues a balance reminder (hourly check) |
| Day before an event | Queues an event reminder to the client |
| Lead follow-up date passes | Opens a call task for the lead's owner |
| Quotation passes its validity date | Marks it Expired |

Messages to clients go by email and WhatsApp once those are connected; until then they are listed as *Skipped* in **Settings → Message log**. Each message type can be switched off in **Settings → Client notifications**.

Every status change is written to the booking's **History**, and key actions to the audit log in Settings.

## 5. Daily and weekly routine

| When | Who | Check |
|---|---|---|
| Start of day | Sales | Leads with a follow-up due today; New leads older than a day |
| Start of day | Everyone | **Tasks → mine**, overdue first |
| Start of day | Manager | Dashboard schedule; the next 7 days in Calendar have crew assigned |
| After each shoot | Photographer | Originals uploaded within 2 days |
| Weekly | Accountant | Finance → Outstanding and Overdue; chase advances and balances |
| Weekly | Manager | Bookings stuck in Editing, Awaiting selection or Client review past the delivery deadline |
| Monthly | Owner | Dashboard revenue, pipeline and branch comparison |

## 6. Known limits

- **Advance and balance are not enforced.** A booking can be scheduled without an advance and completed with a balance due. Follow the standards in stages 6 and 12.
- **Client selection is recorded by staff.** There is no client-facing gallery link; staff mark the selections on the client's behalf.
- **Messages need setup.** Email and WhatsApp send only after an owner connects them in **Settings → Integrations**. WhatsApp also needs approved message templates. See `docs/INTEGRATIONS.md`.
- **WhatsApp carries text only.** The quotation PDF is attached to the email. For WhatsApp, use **Share** on the quotation.
- **Photo storage needs setup.** Until S3 or Cloudflare R2 is connected, uploads add sample images.
- **No online payments.** Payments are recorded by hand; there is no payment gateway.
- **No contracts or e-signature**, and no week or day calendar views or staff leave.
