# Decisions

## [2026-11-03] Firm's records as JSON lists in one Supabase table
- Chose: one row per list in `ska_records` (staff.json, vehicles.json…), read and saved through `src/lib/data/store.ts`, with `local-data/` as the offline copy.
- Over: full relational tables for every list right away.
- Why: the lists were already JSON files on the owner's computer; this put them online for Vercel with no migration of each screen, and saves merge safely when two people save at once.

## [2026-11-05] Sign in with a 6-digit code, default 000000
- Chose: mobile number, then a 6-digit code entered in six boxes; everyone starts on 000000 and changes it in Settings › Account. Codes saved hashed in `login-codes.json`.
- Over: free-text passwords (old `passwords.json`, no longer read) and the mobile number as default password.
- Why: easier on phones for staff; the owner asked for a single default code.

## [2026-11-05] Own name and photo in profiles.json, not staff.json
- Chose: name changes and photos saved by person id in `profiles.json`; photos are small square JPEGs served from `/profile-photo/{id}` to signed-in users.
- Over: renaming people in `staff.json`.
- Why: a staff member's id comes from their name there, and every sale, note and code is filed under that id.

## [2026-11-05] Drivers don't sign in; a vehicle carries its driver
- Chose: driver logins and pages removed; the driver is saved on the vehicle (`driver` in vehicles.json for own vehicles, `driverName`/`driverMobile` for rented ones). Sales, Vehicles and People all read it from there.
- Over: driver accounts, and drivers linked to vehicles in several places.
- Why: drivers don't use the app, and two sources had drifted apart.

## [2026-11-05] One bill series for godown and lorry bills, numbered on save
- Chose: the next number is the latest saved bill + 1 (starting at 1); lorry bills get their numbers inside the save, so two people never get the same one. Nobody types bill numbers.
- Over: typed bill numbers and separate series.
- Why: the owner wants 1, 2, 3… across godown and lorry bills.

## [2026-11-05] Lorry sales recorded as bills
- Chose: each sale from a company lorry is a bill (date, number, buyer, bags, amount); the total invoice value defaults to the bills added up but can be typed.
- Over: one sold quantity per item, then sales by place.
- Why: the owner sells a lorry over several bills and needs each one's price.

## [2026-11-05] Vehicle costs and freight stay off the bill
- Chose: named "vehicle other costs" and freight per bag (rented vehicles) recorded with the sale, never added to the customer's bill. No freight chart.
- Over: an "Other" charge added to the bill and a freight rate chart by village.
- Why: these are the firm's own costs; the owner sets freight per bag on each sale.

## [2026-11-05] Removed attendance, View as and the freight chart
- Chose: remove them completely; salary is now gross minus loan instalments.
- Over: keeping them unused.
- Why: the owner doesn't use them.

## [2026-11-05] Sample data only as tagged demo records
- Chose: sample parties, vehicles and suppliers removed; a week of sample godown bills (billed to Cash customer) and 6 sample Deccan purchases kept with `demo: true` and a "Sample" tag, excluded from every ledger, balance and ageing.
- Over: no sample data at all, or sample customers back in Parties.
- Why: the owner wants to try Sales and Purchases while keeping real balances clean.

## [2026-11-05] Personal bank accounts in banks.json
- Chose: Personal › Banks saves accounts in the same `banks.json` record with `"scope": "personal"`.
- Over: device-only storage (how Money › Add bank still works).
- Why: personal accounts must survive across devices and stay apart from business accounts.

## [2026-11-05] Official SKA logo & native 2-step login flow
- Chose: Replaced the placeholder icon with the official multi-color Sri Kameswari Agencies logo (`/logo.png`) across the entire app (login page, sidebar, mobile top bar, install prompts, and app icons).
- Chose: Maintained the two-step verification flow styled in the modern card aesthetic:
  - Step 1: User enters their mobile number / username; the system searches and verifies the staff profile.
  - Step 2: System welcomes the user with their name, initials avatar, and designation badge, then displays the 6-digit PIN input with the eye reveal toggle and auto-submit.
  - Options: "Not you? Change number" back button, "Remember me" checkbox, and "Forgot code?" guidance.
  - Three service badges: Timely Delivery, Quality Products, Strong Relations.
- Over: single-screen simultaneous inputs or AI backdrop clones.
- Why: combines the desired visual design and real brand logo with the security and personalization of greeting staff by name before asking for their code.

## [2026-11-05] Invoice number in lorry purchases
- Chose: Added an "Invoice number" field to `LorryPurchaseForm` and passed it through `saveLorryPurchase` / `checkLorry` to store on `lorry.invoiceNo`.
- Chose: Displayed the company invoice number in `LorryMeta`, `LorryCost`, and in the lorry purchases export table.
- Why: allows tracking the supplier's actual bill/invoice reference for lorries bought to sell straight off the truck.

## [2026-11-05] Custom product items in Add Product
- Chose: Support adding custom products in addition to Cement (bags) and Steel (kg) via a 3-way Segmented switcher (`Cement (bags)`, `Steel (kg)`, `Custom item`).
- Chose: For custom items, provide customizable Category / Group (with one-click quick presets: Paints, Pipes, Hardware, Bricks, Chemicals, Aggregates, Other) and Unit of Measure (Pieces, Boxes, Bundles, Bags, Kg, Meters, Litres, or custom typed unit).
- Chose: Preserved strict MT calculations for cement (bags / 20) and steel (kg / 1000) while making MT optional (returns 0 and hides `0 MT` chips) for items sold by piece, box, litre, bundle, etc.
- Chose: Added category filter buttons and category badges in `ProductList` to easily browse and manage items by category.
- Over: Hardcoding a fixed list of categories or only allowing cement and steel.
- Why: Hardware agencies and building material suppliers regularly stock and sell sundry items (pipes, paint buckets, binding wire, tools, bricks, chemicals) alongside core cement and steel.

## [2026-11-05] Removal of sample purchases and sales
- Chose: Cleared all deterministic sample purchases and sample sales from `src/lib/data/sample.ts`.
- Chose: Godown sales, lorry sales, and godown purchases now start completely empty (0 sample records), preserving genuine business records entered by staff/owner.
- Why: User requested a clean slate without mock/demo transaction records cluttering sales and purchase registers.

## [2026-12-07] White theme
- Chose: White pages and a white sidebar and bars; cards drawn by a cement-grey line (#e7e9ee) instead of a grey page and shadows. Ledger-ink indigo (#2747b5) for buttons, links and the open tab; the saffron of the SKA logo (#e07b0a) only as the brand mark (open-page marker, "gold" icon tones). All in the tokens at the top of `src/app/globals.css`.
- Chose: Motion only where it means something: each screen settles in once as it opens (fade-up), menus and pop-overs grow from where they opened (pop-in), sheets slide up, buttons press in. No hover zooms. All of it stops under "reduce motion".
- [2026-12-21] The screen fade-up uses fill mode backwards, never both: a transform kept after the animation makes every position: fixed child (the phone save bar) sit inside the page box instead of the screen.
- Over: The dark navy sidebar, the blue and teal wash behind pages, gradient bars under titles and tinted figure cards.
- Why: The owner asked for the whole app in a white theme with better colours and animations. The sign-in page keeps its dark showcase panel on desktop, matching the owner's reference.

## [2026-12-07] Dashboard as analytics, built from one activity read
- Chose: `getActivity()` in `src/lib/data/index.ts` lists every godown bill, lorry bill, purchase, lorry purchase, receipt, payment and expense; the dashboard filters it in the browser by the shared date filter (Today by default), so figures, chart and list always agree.
- Chose: CSS keyframes for the sign-in page motion (turning spirographs, staggered entrance) over adding GSAP: no new dependency, and nothing can stay hidden if animation pauses.
- Why: The owner asked for a structured analytics dashboard showing everything that happened, and a different animation on the sign-in page.

## [2026-12-07] One list of who we sell to
- Chose: `buyerKinds` / `isBuyer()` in `src/lib/party-kinds.ts` (customer, sub-dealer, contractor, builder); every picker, receipt, order, quotation and ageing filter uses it instead of listing kinds.
- Chose: firm details in messages and on the sign-in page are read from the records, never written in the code (the repository is public).
- Why: The owner asked for Contractor and Builder parties that show up when selling, and for no hardcoded data.

## [2026-12-07] Customer portal with its own session
- Chose: a separate signed cookie (`ska-customer`, `src/lib/customer-session.ts`) holding only the party id, 30 days long; proxy.ts keeps /portal for it and sends a customer who opens a staff page back to /portal. A staff session never opens the portal and the other way round.
- Chose: first PIN = the party's mobile number (the owner's request), then a popup that cannot be closed until they set their own 6-digit PIN; PINs are scrypt hashes in `customer-pins.json`, wrong tries limited to 8 per number per 15 minutes.
- Why: the owner wanted parties to see their own account, signing in like staff do but on a separate page.

## [2026-12-08] Suspense loads take the stock when loaded
- Chose: a load's goods leave the godown when it is saved (stock movements of kind "suspense"); billing it counts them back and the bill takes what was actually sold, so a bill may sell less or more than was loaded. Cancelling puts the stock back. Billing reuses New sale (`?load=<id>`, `suspenseLoadId` on the sale), so prices, discount, approval and bill numbers work as for any bill.
- Why: the owner wanted a cart-like load on a vehicle, picked later in sales and given to whoever takes it; the godown stock should show what is really still in the godown.

## [2026-12-08] Personal vehicles live only in Private
- Chose: a personal vehicle is any non-rented car or bike (`isPersonalVehicle`). `getVehicles()` filters them out at the data layer, so every business screen (Fleet, sale and load pickers, transfers, reports, notices) drops them at once; `getPersonalVehicles()` (owner only) feeds Private › Vehicles. Their detail and edit page stays at /fleet/[id] (owner only) and links back to Private.
- Why: the owner asked that personal vehicles be seen only in Private. Side effect: their paper renewals no longer appear in notifications.

## [2026-12-08] App name kept apart from the firm
- Chose: a separate record `app-name.json` (name, short name) read through `getAppName()`, with a fixed default (it no longer follows a firm rename, which the owner reported as a bug). The sign-in page, sidebar, page titles, manifest and share image use it; bills, quotations, statements, reminders and the sign-in page's business details (JSON-LD) keep the firm's name.
- Why: renaming the firm was renaming the app; the owner wanted to change the app's name on its own.

## [2026-12-08] No sample data anywhere
- Chose: delete the sample generators (sample.ts, sample-phase2/3/4, sample-fleet) and build the lists only from the records (masters.ts). What has no record store yet is a typed empty list (`notStoredYet` in src/lib/data/index.ts), so those screens stay in shape and show empty; each moves to real records when its form is built. Sample-flagged lorries in the records are hidden, not deleted.
- Why: the owner wants the app fully dynamic, showing only the firm's real records. Removing Advances was the owner's call too.

## [2026-12-08] Approving a waiting sale inline in the list
- Chose: rate and bill no. inputs in the sale's own row (DataTable gained `tableLink` so that row's first cell isn't a link), not a dialog.
- Why: the owner asked for "same space like excel", not a separate box. Less common fields (discount, vehicle costs, reject) stay on the bill page.

## [2026-12-08] Quick-note reminders without push notifications
- Chose: `remindAt` and `done` on the note record; the bell adds due reminders on every request (outside the daily notifications cache); the notes ball sets client timers for the next 24 hours and toasts.
- Why: no push service or background worker exists; this covers the app being open and the bell covers the rest. Browser push can come later.

## [2026-12-08] 3D product models in CSS, not images or WebGL
- Chose: CSS 3D faces (preserve-3d) for the bag, rod bundle and carton, coloured per product from its id, spinning with one CSS animation.
- Why: the owner wanted a turning 3D bag, steel and box per product; CSS 3D adds no dependency or download and stays sharp. A three.js model would be heavier for a list of tiles.

## [2026-12-08] One Filter & sort button on every list
- Chose: DataTools always draws a single Filter & sort button (a panel, or a bottom sheet on phones, with folding sections) in place of chip rows; server lists keep their filters in the address (`urlFilters`), browser lists keep them in state (`ListFilterSort`).
- Why: the owner found the rows of chips cluttered and asked for the sales list's Filter & sort everywhere a list is filtered or sorted.

## [2026-12-08] Damaged bags are a note, not a stock change
- Chose: torn and clotted bags are saved on the purchase or lorry (`damaged`) and shown with it; godown stock and lorry stock still count every bag that came.
- Why: the owner asked for them as an optional mention. Whether damaged bags should come off sellable stock (or go to a claim with the company) is the owner's call later.

## [2026-12-08] Editing a bill or purchase redoes its stock
- Chose: an edit replaces the record (same id and number) and swaps its stock movements: the old ones are removed (found by the sale's id, or for older sales by godown, item, quantity and bill name) and new ones written; when an old movement can't be found it is counted back with an "Edited ..." movement instead. Sale bills get their own Edit bill form rather than the long New sale form.
- Why: the owner wants every record editable like quotations; stock must stay right after a change, and the New sale form's suspense-load and approval paths don't fit editing.
- Who: owner for any bill and lorry purchase; owner and office for purchases, receipts, payments, expenses and parties; the office edits only sales still waiting for approval (prices stay the owner's).

## [2026-12-08] Lorry papers can come later, but are needed to close the lorry
- Chose: a lorry purchase saves with just the truck number; the company invoice no., total invoice value and items are checked when the lorry is marked sold out, and shown as missing until then.
- Why: the owner often gets the truck before the company's invoice; the figures must still be complete before the lorry's sale is closed.

## [2026-12-08] One app-wide guard for unsaved forms
- Chose: a single listener in the app shell that marks a form edited on input (pickers that are buttons call markEdited), catches in-app link clicks and the tab closing, and asks Save / Discard / Keep editing. Save presses the form's own save button.
- Why: every form gets it without wiring each one, and saving still goes through the form's own checks. The phone's back button is not caught, because the App Router gives no reliable way to stop it.

## [2026-12-08] Mock data lives in code and is opt-in per screen
- Chose: sample suspense loads and bills are built in src/lib/data/mock.ts on every read (ids start with "mock-"), never written to the records. getSales, getVehicleLoads and getDashboard add them only when a screen passes `samples: true` (Sales list, Suspense loads, new bill form, home); reports, notifications, WhatsApp, ledgers and stock never see them, and every save refuses a "mock-" id.
- Why: the records are the firm's real Supabase data; the owner wants to try the screens with samples without them reaching stock, ledgers or messages.

## [2026-12-08] Bank statement lines wait for the owner before becoming receipts
- Chose: imported statement lines are kept apart (bank-lines.json) until someone says who paid and the owner authorises; authorising makes the receipt or payment, or links one entered by hand (same amount within 3 days), in one save.
- Why: money in the bank often was already entered as a receipt by the staff who collected it; this way nothing is counted twice and no receipt appears without the owner's yes. The PDF is still read on the device only.

## [2026-12-08] Home dashboard calendar tied to the shared date filter
- Chose: an interactive `DashboardCalendar` card beside "Sales and purchases by day" in `BusinessAnalytics`, sharing calendar grid/navigation helpers with `DatePicker` via `src/lib/calendar.ts`, and wired to `useDateFilterControl(salesPresets)`.
- Over: a static display-only calendar widget or duplicating `DatePicker`'s grid math.
- Why: clicking any day, "This month", or "Today" on the calendar immediately filters the dashboard's figures, chart, money-out breakdown, and activity list using the same URL date filter, while showing inflow/outflow activity dots in the SKA indigo and saffron palette.

## [2026-12-08] Read-sync coalescing, party balance caching, and shallow dashboard date filters
- Chose: coalesce concurrent `syncRecords()` calls with a 3-second read TTL in `store.ts` while `saving()` always calls `syncRecords(true)`; cache party balances and ageing per `(today, dataVersion)` in `data/index.ts`; and use `history.replaceState` + `useSyncExternalStore` (`shallow: true`) for Home Dashboard date/calendar controls.
- Over: hitting Supabase `eu-west-3` on every overlapping read call, recomputing full party ledgers multiple times per request, and running a full RSC round-trip on every calendar day click.
- Why: cuts redundant remote round-trips and repeated CPU work across the shell and notifications while preserving exact multi-server conflict safety on writes and instant zero-network date filtering on the dashboard.

## [2026-12-08] Use api.whatsapp.com/send instead of wa.me for pre-filled messages
- Chose: build all click-to-chat URLs via `whatsappUrl()` in `src/lib/whatsapp/url.ts` targeting `https://api.whatsapp.com/send?phone=91...&text=...` with `encodeURIComponent`.
- Over: `https://wa.me/...` short links.
- Why: WhatsApp's `wa.me` redirector corrupts emojis (`✅`, `▫️`, `🙏`, `📞`) into `U+FFFD` replacement characters when handing off to desktop WhatsApp, while `api.whatsapp.com/send` preserves UTF-8 emoji byte sequences intact.

## [2026-12-09] Damaged bags as their own stock line
- Chose: a godown purchase's torn and clotted bags go into the godown as inward stock movements marked `damaged: true` (same purchase ref), shown as "Maha PPC (Damaged)" on Godown stock and in the Stock summary report. `getStockBalances()` (what sales, loads and low-stock read) counts only good stock; `getDamagedStock()` gives the damaged lines.
- Over: keeping them as a note only (the godown counted every bag as good), or a separate "damaged" product per item.
- Why: the owner wants damaged goods visible in the godown under the item's name, and not billed as good bags. A flag on the movement keeps one product per item and is removed with the purchase's other movements on edit or delete.

## [2026-12-09] The admin edits and deletes everything
- Chose: the owner role (the owner and the other admins) can edit and delete every record, whatever its status or who entered it: bills, sales, purchases, rents, receipts, payments and the rest. Office and other staff keep their narrower rules.
- Over: owner edits limited by status (for example only some screens with Edit or Delete).
- Why: the owner asked for it (2026-12-09): the admin must be able to fix any mistake. Rule 11 in AGENTS.md.

## [2026-12-09] Filter & sort applies with one Apply button
- Chose: every choice in the Filter & sort panel is in view (no folding rows or dividing lines); a tap only marks it, and Apply changes the list in one step (address filters and dates are written together). Closing the panel without Apply changes nothing; Clear all resets at once.
- Over: each tap changing the list straight away, with each filter folded in its own row.
- Why: the owner wanted to pick one or more choices and then apply them, in a cleaner panel. Done in the shared `components/ui/filter-sort.tsx`, so every list gets it.


## [2026-12-10] Party types as a saved list
- Chose: the types of party we sell to are one saved list (`party-types.json`), starting with Customer, Sub-dealer, Contractor, Builder and Mason. The first types keep their old stored values (customer, sub_dealer…) so saved parties still match; a type added in the app is stored by its name. Supplier (company), lorry owner and the cash counter stay fixed because they have their own rules. A type can be deleted only when no party is of that type.
- Over: the fixed list of kinds in code, which needed a code change for every new type.
- Why: the owner wants to add Mason and any other type themself, and delete ones they don't use, with every screen following the list.

## [2026-12-10] Employee & Customer public sign-in customization in app-name.json
- Chose: extend `app-name.json` (`src/lib/app-name-defaults.ts`, `src/lib/data/app-name.ts`) with shared Common branding (`name`, `shortName`, `tagline`, `proprietor`), left-panel showcase copy, and dynamic right-side access rules (`employee.access`: `allowDirectory`, `allowedRoles`, `blockedStaffIds`; `customer.access`: `enabled`, `blockedKinds`, `blockedPartyIds`, `requirePinChange`), enforced in `getSignInPeople()`, `/login`, `/portal/login`, and `customerSignIn()`.
- Over: keeping hardcoded sign-in access or exposing form-label text editors.
- Why: lets the owner/office control who can sign in on the right side of both `/login` and `/portal/login` dynamically (using saved party types and staff/customer lists) while keeping the showcase copy and customer phone-number default PINs manageable in one place.

## [2026-12-10] Torn and clotted bags as separate stock lines
- Chose: each kind of damaged bag is its own godown stock line ("Maha PPC (Torn)", "Maha PPC (Clotted)"); older damaged bags without a kind stay as "(Damaged)".
- Over: one combined "(Damaged)" line per item.
- Why: the owner enters torn and clotted separately and wants to see each count in stock.

## [2026-12-10] A sale is a trip; rent freight on the owner's account
- Chose: every FOR or RENT sale with a vehicle counts as one trip (no separate trip record), and rent freight (bags x rate per bag) is a credit line on the rented vehicle's owner party ledger.
- Over: a separate trips list typed in by hand, or freight kept only as a note.
- Why: the sale already has the vehicle, driver and bags, so trips and freight follow without double entry, and the owner's balance shows what we owe them.

## [2026-12-10] Regions hold areas; a party has a region and an area
- Chose: a saved list of regions, each with its own areas; a party stores the region's name and its area as its place.
- Over: a flat list of places.
- Why: the owner's sub-dealer sheets are split by region (division) with villages under each, and wants to add parties by area.

## [2026-12-10] Pie charts on Analytics: fixed colours, at most six slices
- Chose: donuts with six checked colours (colour-blind safe in this order) plus grey "Other"; a slice keeps its colour by its all-dates rank; every donut has a legend with amount and share. Ordered things (receivables ageing) stay a segmented bar, and long lists (top customers) stay ranked bars.
- Over: a colour per rank in the period, or pies for everything.
- Why: the owner asked for pie charts; fixed colours keep "Gara" the same colour in every period, and the legend figures keep it readable without telling colours apart.

## [2026-12-15] "Shown to customers" is its own flag, apart from "in use"
- Chose: a product's `hidden` flag (Customer app switch) keeps it off the customer's page only; `active` stays "in use" and still takes it out of new sales, purchases, quotations and orders.
- Over: reusing `active` for the portal, as the old Settings › Products "Available" button did (it also hid the product from staff billing, though its label said billing was unaffected).
- Why: the owner wants to stop customers ordering an item without the staff losing it on bills. Stock for customers is separate again: by hand, or "Follow godown stock", which only marks a product out when it has stock records and they total zero.

## [2026-12-15] Payment method is Cash or Bank only
- Chose: new receipts and payments save "cash" or "bank"; the old "upi", "cheque" and "neft" values stay on saved entries and every label reads them as Bank.
- Over: rewriting saved entries, or keeping UPI, cheque and NEFT as choices.
- Why: the owner wants only cash and bank; leaving old values untouched means nothing saved changes, and grouping by Cash or Bank (analytics, reports) keeps the totals right.

## [2026-12-15] Signing in marks attendance; the admin authorises it
- Chose: a staff member's first sign-in of the day records them present at that time, waiting for an admin on the Attendance calendar; the admin can also set present, half day, leave or absent for anyone, which counts as authorised.
- Over: staff tapping Mark attendance only (still there), or marking from the app layout on every page load.
- Why: the owner asked that signing in shows in attendance; the sign-in action is the one place that runs once per sign-in, and the mark is wrapped so it can never stop someone signing in.

## [2026-12-15] The owner's checklist isn't behind the Personal PIN
- Chose: Personal › Activities sits behind the PIN like the rest of Personal, but ticking and editing the checklist only checks the owner role, so the dashboard's side panel works without unlocking.
- Over: the PIN on every tick.
- Why: the owner asked for it on the dashboard to tick through the day; the dashboard is already owner-only.

## [2026-12-20] Uploaded files live in their own locked table, not in the records
- Chose: a separate table ska_files (base64, up to 4 MB a file) behind three functions guarded by the same data key as ska_records, read only when a file is opened; on a computer, local-data/files/. Uploads go through a route (/api/files), since server actions take at most 1 MB.
- Over: keeping files inside the JSON records (every server fetches every record on start and every change, so files there would slow the whole app), or Supabase Storage (needs a service key the app doesn't have).
- Why: the owner wanted documents on insurance, warranties, chits and the Documents page; this keeps the app fast and the files as private as the records.

## [2026-12-20] Two kinds of stock transfer, and debit notes on the ledger
- Chose: self transfers (between our godowns, in transit until received) and transfers to others (out of the count for good, no money), each with stock movements under its own id prefix so an edit swaps them and a delete puts the stock back. A debit note is its own record that the ledger adds as a debit, so balance, ageing, credit checks and the customer's statement all include it.
- Over: one transfer list with a "to" that is sometimes a party; a debit note as a fake sale.
- Why: the owner described them as different things: one moves our own stock, the other gives it away without billing; a debit note is "any kind of expense the admin adds to the existing ledger".

## [2026-12-20] The app is "SKA One Trade"
- Chose: SKA One Trade (short name SKA One) for the app itself; each firm keeps its own name on bills and quotations.
- Over: "Trade One".
- Why: the owner offered both; SKA keeps the name staff and customers know, "One Trade" covers both firms (Agencies and Traders), and "Trade One" alone is generic and easy to confuse with other apps.

## [2026-12-20] Supplier credit notes reuse the debit note record; sign-in stops per account
- Chose: a credit note from a supplier is the same record as a customer debit note with kind "supplier" (set from the party's type, own number series): both are a debit on the party's ledger (a customer owes more, we owe a supplier less). The 6-minute sign-in stop counts wrong codes per account the login resolves to, in each server's memory, never per internet address.
- Over: a separate supplier credit-note list and ledger kind; locking by address; keeping lock counts in Supabase.
- Why: the ledger maths is the same, so one record keeps balances, ageing and the screens in step. The shop's staff share one connection, so an address lock would stop everyone; writing every wrong try to the records would let anyone outside cause database writes.

## [2026-12-20] Customer app offers are chosen on the order and given on the bill
- Chose: an offer is chosen by the customer at checkout and saved on the order (its name and what it gives); staff give it when the bill is made. A use is an order with the offer that isn't cancelled. Points are earned when the order is placed, by the owner's rules (per order and per ₹), plus an offer's extra points; each such entry is tied to its order, and cancelling or deleting the order takes them back (bringing it back gives them again), so place-and-cancel can't pile up points. The owner gives or takes away points by hand. Offers and the loyalty rules are their own records (offers.json, settings in loyalty.json).
- Over: changing the order's prices or the bill automatically; points only after an order is billed.
- Why: bills are made by staff from orders with rates that change, so a discount is safest applied by them on the bill; points at ordering is how it already worked.
- [2026-12-21] Offers and loyalty points share one Customer app tab (Offers & points); offer products are picked category > brand > type and stored as product ids (a whole brand is all its ids at the time of saving, so a type added later is not in an older offer).
- [2026-12-21] No giving or taking away points by hand (owner removed it): points come only from orders and offer points, tied to their order.

## 2026-12-21: Records reads during an internet drop
A read that can't reach Supabase tries once more, then uses the copy already loaded, but only if that copy is under a minute old. Sign-in codes and PINs are checked against the same copy, so a longer outage fails instead of checking them against old records. Saves never use the old copy.

## 2026-12-22: Cash & expenses as one menu item with two tabs
Staff cash (who holds the cash) and Expenses (what it was spent on) share one menu item and switch between /money/cash and /money/expenses; they are not merged into one list, because handovers would look like spending and both totals would go wrong. A section marked `inside` in lib/sections.ts gets no menu entry or More card of its own and lights its parent item.

## 2026-12-22: Staff cash rules
- Cash moved between people is its own record (cash-handovers.json: from, to, amount, date, who recorded it). "office" is now the admin (no office cash box, not counted: cash leaves the staff books when submitted to the admin and enters them when the admin gives it); the owner and admins' cash is the admin's; "bank:<id>" is a deposit or a withdrawal; "admin" is new cash an admin puts in.
- Sums are added in whole paise. A save that would leave anyone (not banks) below zero on any day from its date on is refused; a day already short only blocks a change that makes it shorter.
- Staff without Banks access record cash receipts only, as collected by themselves. Expenses a manager records from their own cash or cash they gave someone are "pending" and count nowhere until the owner approves; pending ones still count as claims when checking for a shortfall.
- Lorries in Sales go by receivedOn (falls back to invoiceDate).

## 2026-12-22: Admin's assistant
- Chat UI in components/assistant/, shown to the owner only (it will read business figures). The question goes to the server action askAssistantAction; the key (ANTHROPIC_API_KEY) is read only on the server.
- Not connected yet: connecting means adding the official @anthropic-ai/sdk (asked first, per the dependency rule) and calling client.messages.create with model claude-opus-5-5 inside askAssistantAction.

## 2026-12-22: People access form
- A person's title (designation) is only how they're addressed; their main work (role) sets their usual screens. Details (godowns, vehicle, Handles banks = /money/banks, Manages sub-dealers = /people/mapping) show only when they apply.

## 2026-12-25: Staff and customer apps on one site
The staff app's install scope is '/', which takes in the customer pages (/portal), and a manifest can't leave a path out. Until the customer app gets its own subdomain, AppWindowGuard (root layout) keeps them apart: an installed window remembers the side of its first page (sessionStorage) and covers pages of the other side with a hand-off screen.
