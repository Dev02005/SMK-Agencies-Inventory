# To Do (top = highest priority)

## Next up
- [x] Run supabase/migrations/20261220000000_files.sql in Supabase (done by the owner 2026-12-20).
- [ ] Try a self transfer, a transfer to others and a debit note once on the live app when the owner agrees (they change real stock and balances; checked without saving).
- [ ] Add the first customer app offer and set the loyalty points rules (Customer app › Offers, › Loyalty points); then place one test order with an offer from a customer's sign-in when the owner agrees.
- [ ] Try a supplier credit note and deleting a lorry bill once on the live app when the owner agrees (they change real ledgers and lorry stock; checked without saving).
- [x] Save godown sales for real (done 2026-11-06).
- [x] Save godown purchases for real (done 2026-11-06).
- [ ] Ask every staff member to change their sign-in code from 000000 (Settings › Account).
- [ ] Assign each driver to their commercial vehicle (People › driver › Edit, or Vehicles › vehicle › Edit); Attendance then shows the vehicle beside them.
- [ ] Tie a bank to each firm in Settings › Firm details (Bank on quotations) so quotations print bank details.
- [ ] Check the customer page with a customer's sign-in (tabs Home, Products, Purchases, Statement, Account).
- [ ] Check the activities checklist wording against the notebook (Personal › Activities › Edit list).
- [ ] Fix the one driver whose mobile number has only 9 digits on the staff list (People shows it in orange).
- [ ] Delete the mock data in src/lib/data/mock.ts (and its imports and `samples` flags in index.ts) when the owner says.
- [ ] Try adding and deleting a party type once on the live app (Settings > Lists > Party types) when the owner agrees; it was checked without saving.

## Later
- [ ] Decide whether "Unloading charges" should count as missing on lorries that have none.
- [ ] Decide whether selling lorries show on days they had no sales.
- [ ] Add entries (and statement import) for personal bank accounts, saved in the records.
- [x] Remove all sample data (2026-12-08: every screen reads only the firm's records).
- [x] Removed the add forms that only said "saved" and stored nothing (2026-12-08). Build any of them again only with real saving.
- [x] Delete `src/lib/.trashed-1796402500-sections.ts` (2026-12-10: already removed from tree, alongside dead `block-stack.tsx` and `cancel-load.tsx`).

## Ideas (not committed)
- Leave deductions in salary now that attendance is gone.
- Reconnect staff names and phones on bills to WhatsApp reminders.
- [x] Torn or clotted bags on a godown purchase come off sellable stock into their own "(Damaged)" line (owner chose this, 2026-12-09).
- [ ] Damaged stock: a way to sell damaged bags on a bill (at a lower rate) or write them off; today they only sit in the godown as "(Damaged)".
- [ ] Purchases saved before 2026-12-09 with damaged bags still count them as good stock until the purchase is edited and saved again.
- [ ] Go through every screen (sales, lorry sales, purchases, lorry purchases, rents, receipts, payments, expenses, orders, quotations, suspense loads, parties, vehicles) and give the owner Edit and Delete where one is missing (AGENTS.md rule 11).
- [ ] Import the five sub-dealer sheets through Parties > Import from Excel (owner to do or agree; 149 new parties), then set credit limits.
- [ ] Add the five regions (ADV & Challapeta, Gara, NPT, Rajam, Maha) in Settings > Lists before importing the sub-dealer sheets, so each sheet lands in its region.
- [ ] Sales saved before 2026-12-10 have no vehicle, driver or freight: they don't count as trips until edited.
- [ ] Rent vehicles without an owner party in Fleet: their freight shows on Fleet > Drivers but not on any account.
- [ ] Same table look still to do on: receipts, payments, expenses, stock movements and the other money lists.
- [x] `sales/suspense/cancel-load.tsx` deleted (2026-12-10; row menu now provides Delete across suspense loads).
- [ ] Try placing an order from the customer portal with a real customer sign-in, then approve it as an admin.
- [ ] Orders made before 2026-12-13 show the owner as "placed by" (the real person was never saved).
- [ ] Security: the hidden SysAdmin sign-in accepts "sysadmin" / 000000 until a PIN is set; a session whose person was removed acts as the first profile (likely the owner); an admin with limited screens can lift their own limits in staff details.
