# Progress Log

## Current status
The app runs in daily use with the firm's real lists (staff, suppliers, godowns, products, banks, vehicles, customers, lorries, purchases, and sales). Lorry sales, godown sales, and godown purchases are fully real with persistent local storage and live godown stock movements.

## Done
- [2026-10-31] Business app frontend on sample data (Next.js 16).
- [2026-11-01] Sign-in first, midnight sign-out, Account page; lorry sales, two firms, date filters, downloads and Share.
- [2026-11-03] Staff sign-in by phone, godown-only access, lorry purchases and sale updates, add and delete everywhere.
- [2026-11-03] Firm's records kept online in Supabase (`ska_records`) so the Vercel site has them; app runs in Paris next to the database.
- [2026-11-05] Sign-in with a 6-digit code (default 000000); Settings › Account changes the code; edit own name and profile photo.
- [2026-11-05] Removed: View as, attendance, freight chart, driver logins and driver pages, and the sample vehicle, supplier and party data.
- [2026-11-05] Lorry sales recorded as bills (date, number from the shared series, buyer, bags, amount), total invoice value, progress bars, Selling / Sold out tabs, missing details flagged on Home.
- [2026-11-05] New sale: only stock at the chosen godown; cash customer name and phone; named vehicle costs kept off the bill; freight per bag for rented vehicles; no Transport or paper memo.
- [2026-11-05] Owner edits any staff member (name, mobile, designation, driver's vehicle) and any vehicle (number, type, model, driver); vehicles grouped commercial, rented, personal; rented Boleros with their drivers.
- [2026-11-05] New supplier from the purchase page; Personal › Banks Add bank (saved as scope personal); Insurance Add button; sales print and download by day.
- [2026-11-05] A few sample godown bills (last 7 days) and 6 sample Deccan purchases kept as demo records, tagged Sample, out of every ledger.
- [2026-11-05] Integrated official Sri Kameswari Agencies logo across login, sidebar, mobile top bar, install prompt, and app icons; updated sign-in to a 2-step verification flow (enters mobile number -> searches & greets staff by name and designation -> prompts for 6-digit PIN with 6 boxes & eye toggle); removed the dealership credential and GSTIN footer text from the login page.
- [2026-11-05] Added "Invoice number" to New Lorry Purchase (`lorry-purchase-form.tsx`, `actions.ts`, and displayed in `LorryMeta`, `LorryCost`, and export table).
- [2026-11-05] Expanded Add Product to support custom product items beyond cement (bags) and steel (kg):
  - Segmented option for "Custom item" with category group selection (quick picks: Paints, Pipes & Fittings, Hardware, Bricks & Blocks, Chemicals, Aggregates, or custom typed category).
  - Flexible units of measurement (Pieces/Nos, Boxes, Bundles, Bags, Kg, Meters, Litres, or custom units).
  - Updated validation in `local-data.ts` (`isProduct`), `Product` type in `types.ts`, `addProduct` in `data/index.ts`, and server action `createProduct`.
  - Added dynamic category filtering and badges to `ProductList` and updated `ExportTable` on `/settings/products`.
  - Ensured compatibility across sales lines, stock balances, reports, and product picker dropdowns.
- [2026-11-05] Resolved export and prop errors across purchase and quotation forms:
  - Added missing `filledLines` export in `components/forms/item-lines.tsx` used by lorry purchases, godown purchases, and orders.
  - Added `allowNew` and `onCreated` support with inline custom product creator in `ProductPicker`.
  - Cleared unused imports/variables and confirmed 0 TypeScript errors and 0 ESLint warnings.
- [2026-11-05] Removed all sample purchases and sample sales per user request:
  - Cleared deterministic sample purchases and sample lorry purchase in `src/lib/data/sample.ts`.
  - Cleared past-day and today sample bills in `src/lib/data/sample.ts`.
  - Godown sales, lorry sales, and purchases now start completely clean (empty) until real entries are created.
- [2026-11-06] Implemented real persistence and live inventory integration for Godown Purchases and Godown Sales:
  - Added real local data persistence for purchases (`local-data/purchases.json`), sales (`local-data/sales.json`), and stock movements (`local-data/stock-movements.json`).
  - Implemented server actions `createPurchaseAction` (`src/app/(app)/purchases/actions.ts`) and `createSaleAction` (`src/app/(app)/sales/actions.ts`) with Next.js path cache revalidation.
  - Connected `PurchaseForm` (`/purchases/new`) to save purchases, record inward stock movements for the destination godown, and navigate to `/purchases`.
  - Connected `NewSaleForm` (`/sales/new`) to save bills in the shared numbering series, record negative stock movements for inventory deduction, and navigate to `/sales`.
  - Verified full visibility in Godown Purchases list (`/purchases`), Godown Sales list (`/sales`), Party ledgers, and Godown stock balances (`/stock`).
- [2026-11-06] Redesigned Product Management to remove standard cement assumption and support full custom items with pictures:
  - Removed standard cement assumption and default segmented tabs; added an interactive "+ Add item" button that opens an intuitive product creator.
  - Added category selector supporting existing categories (Cement, Steel, Paints, Hardware, Bricks & Blocks, Pipes, Electricals...) with "+ Add new category" to type any custom category.
  - Added full measurement metrics (kilos `kg`, bars / rods `bar`, bags `bag`, metric tonnes `mt`, pieces `piece`, bundles `bundle`, boxes `box`, metres `metre`, square feet `sqft`, litres `litre`, quintals `qtl`, trips `load`, and custom unit).
  - Added optional drag-and-drop / file upload picture box with browser canvas compression (max 320x320 JPEG) and photo thumbnail display in the product list.
  - Verified 0 TypeScript errors, 0 ESLint warnings, and successful Next.js build.
- [2026-12-07] Next.js 16.4.6 (security fix); phone sign-in page without the dark panel; whole app in a white theme (white sidebar, indigo actions, saffron brand mark, calmer motion).
- [2026-12-07] Owner dashboard rebuilt as an analytics page (date filter, figures, sales and purchases chart, where the money went, every transaction); the "All modules" grid removed from it (still under More). After approving a bill, the owner gets a customer message to send on WhatsApp or copy. Doubled ₹ fixed in all WhatsApp texts. Sign-in page: © 2026 D2W at the foot on phones, turning patterns and entrance on desktop. Removed unused code-input.tsx and send-reminder-dialog.tsx.
- [2026-12-07] No firm details in the code: bank account, UPI, phone numbers, owner's name, address, brands and godown places now come from the records (Settings › Firms, Users, Products, Godowns, WhatsApp; extra owner sign-in numbers from OWNER_ALT_MOBILES). Customer WhatsApp messages (bill approved, invoice, receipt, reminder, party reminder) are fully English and Telugu. Downloads leave out buttons and empty columns, keep tags apart from names, and name every filter picked. New party kinds Contractor and Builder, sold to like customers (sales, lorry bills, receipts, orders, quotations, ageing, pickers).
- [2026-12-07] Customer portal: its own sign-in at /portal/login (staff stay on /login; two separate pages, no switch). Customers, sub-dealers, contractors and builders sign in with their mobile number; the first PIN is that number, and a popup that can't be closed asks them to set a 6-digit PIN until they do (customer-pins.json, hashed). /portal shows their balance, billed, paid, over 30 days, how to pay, and their statement with PDF/Excel download. Customer side drawn as a blueprint with stacking blocks in teal and saffron; staff side has its own design. Sign-in pages now stream behind Suspense (fixes the blocking-prerender issue).
- [2026-12-08] Staff sign-in (/login) redrawn without circles: welded steel reinforcement mesh (ribbed TMT bars on the diagonal) across the whole panel, faint under the words and clearer towards the bottom right, with a slow band of light sweeping over it (src/components/sign-in/steel-mesh.tsx). Replaces the spirograph pattern and a short-lived route map; still when the device asks for reduced motion.
- [2026-12-08] Quotations: written first, sent after. New ones save as Draft and open the quotation; Edit changes a saved one (number kept; the kept samples can't be edited). Send panel on the quotation: WhatsApp as a PDF (phone share sheet; on a computer the PDF downloads and their chat opens with an English and Telugu message), Download PDF, and Show in their account / Take it out. Either way of sending marks it Sent. Customers see their quotations under "Quotations for you" in the portal and can open and download each one (/portal/quotations/[id]). PDF drawn on the device (src/lib/export/quotation-pdf.ts), same layout as the printed one, several pages when long.
- [2026-12-08] Suspense loads (Sales › Suspense loads, next to Lorry sales; owner and admins): load goods from a godown onto our own or a rented vehicle before the buyer is known, like a cart (suspense-loads.json). Stock leaves the godown when loaded. Each waiting load has Bill to a party (opens New sale filled with its godown, items and vehicle; New sale also has a Bill a suspense load picker) and Cancel load (stock goes back). Billing marks the load billed and links the bill. The old sample page under Stock now points here. Fixed: the Purchases list crashed (a click handler passed from a server page; new StopClick wrapper).
- [2026-12-08] Narrowed sidebar: one icon per group (Home, Sales, Money, Records, Insights, Private, Settings) instead of every page. Sales, Money and Records list their pages in a pop-out beside the icon (hover with a mouse, tap, or Enter; Escape or a tap outside closes it); the group icon is marked when the open page is inside it (sidebar-flyout.tsx).
- [2026-12-08] Sidebar group icons no longer repeat a page's icon (Sales is a shop, Money the rupee sign). New suspense load: the vehicle choice is now FOR / Rent like on a sale, with vehicle and driver side by side.
- [2026-12-08] Orders taken out of the sidebar's Sales group (Sales, Quotations, Purchases remain). The Orders pages, the Order quick add and the godown/field phone tabs are unchanged.
- [2026-12-08] Advances taken out of the sidebar's Money group. Its pages (/money/advances) are kept but no longer linked.
- [2026-12-08] Personal cars and bikes moved to Private › Vehicles (behind the PIN). getVehicles() now leaves them out, so Fleet, the vehicle pickers, the Vehicle costs report and the renewal notices show only commercial and rented vehicles; getPersonalVehicles() is owner only. A personal vehicle's page links back to Private. Shared card: components/fleet/vehicle-card.tsx.
- [2026-12-08] Home › Needs your approval: waiting sales grouped under the godown they go out from (godown name first, with how many wait). Settings › App name: the app's own name and short name (app-name.json), apart from Firm details; used by the sign-in page, sidebar, browser tab titles, installed app and share preview. Bills, quotations, statements and messages keep the firm name. Empty = the primary firm's name and SKA, as before.
- [2026-12-08] Godown sales list: the owner prices a waiting sale right in its row, like a spreadsheet (bill no. prefilled with the next free number, a rate per item, live total, Approve); discount, vehicle costs and Reject stay on the bill page. Approve and Reject now check the owner on the server. The dialog version was dropped.
- [2026-12-08] All sample data removed: the sample*.ts files are gone and every screen reads only the firm's records (src/lib/data/masters.ts builds godowns, products, people, parties, vehicles, banks and staff details from them; reminder-defaults.ts keeps the reminder messages). Screens with nothing saved yet (tours, targets, salary and loans, trips, service log, GPS, insurance, documents, bad debts, cash counts, handovers) show empty. Staff details no longer borrow a sample salary or joining date. Party opening balances are dated 1 April of the current financial year. Bank books show expenses paid from the account (receipts and payments don't name an account yet). Lorries saved from old sample purchases are hidden, not deleted. Advances deleted (pages, data, type, menu, access rule). Sample chips and tags, and the buttons that only showed a message (Count cash, Share statement, Add document, Mark received, Keep aside), removed.
- [2026-12-08] Forms that only said "saved" and stored nothing removed: New employee, Plan a visit, Hand over cash and New transfer pages (and their buttons and quick-add entries); the add forms on Vehicle (service log), Bad debts, Salary & loans, Targets, Insurance, Notes and Settings › Users; the Pay salaries button and the Save mapping board (Sub-dealer mapping now just shows who looks after each party). Settings › Reminders lost its Save and Send-a-test buttons and says saving is not built yet. Targets show a dash instead of NaN% when no target is set.
- [2026-12-08] App name no longer follows the firm: it has its own default (Sri Kameswari Agencies / SKA) and Settings › App name opens filled in. Settings › Godowns: Add godown button and an edit dialog (native <dialog>, so it no longer breaks inside the page). Quotations can be deleted (owner and office; list and quotation page). Quick add button beside the profile removed.
- [2026-12-08] Calculator: letters and doubled signs can't be typed or pasted (cleanSum); a toast says why, and = explains a wrong sum (trailing sign, brackets, divide by zero).
- [2026-12-08] Quick notes: reminders (date and time, with In 1 hour / This evening / Tomorrow 9 am picks), tick-off done, All / Reminders / Done views. A reminder toasts when it comes due while the app is open (or once on return within a day) and shows in the bell until ticked off.
- [2026-12-08] Bad debts removed completely (page, sidebar item, access rule, data function, type and the ledger write-off line). Nothing had been saved there.
- [2026-12-08] Godown stock: each godown shows one tile per product with a slowly turning 3D model (CSS 3D, no images): a cement bag printed with the brand and type, a tied bundle of steel rods with its size tag, a carton for anything else. Hover pauses it; reduced motion keeps it still. Low stock tiles are tinted.
- [2026-12-08] Orders back in the sidebar's Sales group (Sales, Orders, Quotations, Purchases), as the owner asked.

## In progress
- Nothing open. Last session ended after the demo data commit and the AI context kit.

## Blockers / open questions
- Godown sales and godown purchases are not saved for real yet, so godown bills don't take numbers in the shared bill series and cash customer details, vehicle costs and freight aren't stored.
- Should a selling lorry show on a day it sold nothing? (Lorry sales now lists only lorries bought or billed in the chosen dates.)
- "Unloading charges" counts as missing until ticked; if some lorries genuinely have none, the rule needs changing.
- Every staff member's code is 000000 until they change it: anyone with a staff mobile number can sign in.
- `src/lib/.trashed-1796402500-sections.ts` is an old stray backup copy; kept out of git, safe to delete.
