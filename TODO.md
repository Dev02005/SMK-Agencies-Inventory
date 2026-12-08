# To Do (top = highest priority)

## Next up
- [ ] Save godown sales for real: number each bill from the shared series on save (like lorry bills), keep cash customer name and phone, vehicle costs and freight per bag, and move stock out of the godown.
- [ ] Save godown purchases for real: stock into the chosen godown and the supplier's ledger.
- [ ] Ask every staff member to change their sign-in code from 000000 (Settings › Account).
- [ ] Assign each driver to their commercial vehicle (People › driver › Edit, or Vehicles › vehicle › Edit).
- [ ] Fix the one driver whose mobile number has only 9 digits on the staff list (People shows it in orange).
- [ ] Delete the mock data in src/lib/data/mock.ts (and its imports and `samples` flags in index.ts) when the owner says.

## Later
- [ ] Decide whether "Unloading charges" should count as missing on lorries that have none.
- [ ] Decide whether selling lorries show on days they had no sales.
- [ ] Add entries (and statement import) for personal bank accounts, saved in the records.
- [x] Remove all sample data (2026-12-08: every screen reads only the firm's records).
- [x] Removed the add forms that only said "saved" and stored nothing (2026-12-08). Build any of them again only with real saving.
- [ ] Delete `src/lib/.trashed-1796402500-sections.ts`.

## Ideas (not committed)
- Leave deductions in salary now that attendance is gone.
- Reconnect staff names and phones on bills to WhatsApp reminders.
- [x] Torn or clotted bags on a godown purchase come off sellable stock into their own "(Damaged)" line (owner chose this, 2026-12-09).
- [ ] Damaged stock: a way to sell damaged bags on a bill (at a lower rate) or write them off; today they only sit in the godown as "(Damaged)".
- [ ] Purchases saved before 2026-12-09 with damaged bags still count them as good stock until the purchase is edited and saved again.
- [ ] Go through every screen (sales, lorry sales, purchases, lorry purchases, rents, receipts, payments, expenses, orders, quotations, suspense loads, parties, vehicles) and give the owner Edit and Delete where one is missing (AGENTS.md rule 11).
