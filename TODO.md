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
- [ ] Ask the owner whether torn or clotted bags noted on a purchase should come off sellable stock (today they are a note only).
