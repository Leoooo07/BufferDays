# BufferDays

[**Try the live example**](https://hemantlabs.github.io/BufferDays/BufferDays.html) · [Test results](https://github.com/hemantlabs/BufferDays/actions/workflows/check.yml)

Try a two-day delay, then three. Watch the date the balance falls below the ₹4,000 reserve.

![Sample view of BufferDays](./preview.jpg)

**How many days can an incoming payment slip before a bill eats into your reserve?** Compare on-time and delayed receipts day by day. The tool checks every delay from 0 to 30 days and shows the first day below your chosen floor.

[**Download BufferDays.html**](https://github.com/hemantlabs/BufferDays/releases/latest/download/BufferDays.html) · [Release notes](https://github.com/hemantlabs/BufferDays/releases/latest) · [Source ZIP](https://github.com/hemantlabs/BufferDays/archive/refs/heads/main.zip) · [Give feedback](https://github.com/hemantlabs/BufferDays/issues/new?template=feedback.yml)

## Time a purchase

[Try the purchase calendar](https://hemantlabs.github.io/BufferDays/BufferDays.html#purchase). Enter a one-time expense to compare the earliest feasible date with and without delayed income. Each candidate must protect the reserve on every forecast day. Bills and the purchase clear before income. Existing shortfalls block the result. Dates beyond the forecast are outside the calculation.

## Try the example

1. Open the downloaded HTML file in a desktop browser. The sample starts on 1 July 2026 with ₹18,000 and a ₹4,000 reserve.
2. At a seven-day delay, the client invoice arrives on 11 July. The reserve first breaks on 7 July. The lowest balance is **−₹200** on 9 July, so the gap to the reserve is **₹4,200**.
3. Set **Income delay** to two days. The invoice arrives on 6 July, before the loan instalment. At three days, both fall on 7 July and the bill clears first. Use **Explore a day** to see the movements.

If clients pay in instalments, use [DueLens](https://github.com/hemantlabs/DueLens) to list the balances still open. Import only those balances so you do not count money already received. [Explore all six tools](https://hemantlabs.github.io/hemantlabs/) · [GitHub profile](https://github.com/hemantlabs).

## When payroll and a receipt coincide

[Open the payroll example](https://hemantlabs.github.io/BufferDays/BufferDays.html#payroll-2) or choose a delay in the [portfolio case](https://hemantlabs.github.io/hemantlabs/#case) and continue here. This fictional plan starts on 1 July with ₹80,000 and a ₹30,000 reserve.

1. At one day of delay, the ₹50,000 receipt arrives on 4 July, ahead of payroll. The lowest balance is ₹70,000.
2. At two days, inspect 5 July. Payroll takes ₹60,000 out first. Cash drops to ₹20,000 before the receipt restores it to ₹70,000. The daily CSV shows a ₹10,000 reserve gap despite the same closing balance.

Only the example delay travels in the link. **Load example** returns to the standard ₹4,000 reserve case.

## Build a plan

Choose **Start fresh**. Enter the balance immediately before the first day, a non-negative reserve and a 14, 30, 60 or 90 day forecast. Choose **Apply settings**. Add income and bills individually with **Add entry** or import a CSV. Mark only uncertain income as flexible.

```csv
date,label,flow,amount,repeat,flexible
2026-07-02,Home rent,out,10000,monthly,no
04/07/2026,Client invoice,in,16000,once,yes
2026-07-05,Weekly supplies,out,1500,weekly,no
```

- Use `in` or `out`, `once`, `weekly` or `monthly`, and `yes` or `no`. Outgoings must be fixed. Use the first scheduled date, even when a recurring series started earlier.
- Recurrences preserve their original day. A 31 January series falls on the last day of February and returns to 31 March. The model uses calendar days without holiday shifts.
- Every flexible receipt in the window moves by the same delay. Receipts delayed past the last day are shown as deferred. Include older receipts in the opening balance only if received. Add any still outstanding with a realistic future date.
- The daily low equals the previous close less that day’s outgoings. The closing balance then includes receipts. The reserve gap is the amount needed to bring the lowest point back to the floor, never below zero. A zero gap does not cover omitted spending or events beyond the window.
- **Export daily CSV** includes the planned close, total income in the delayed scenario, bills, low, close and reserve gap for every day. The delay limit covers only the selected period and the 30 tested days of delay.

## Bring receivables from DueLens

In [DueLens](https://github.com/hemantlabs/DueLens), export the **Invoices** view. Filter out balances already collected. In BufferDays, start a plan on or after the snapshot date. Choose **Import → DueLens · append invoices**.

You can add an optional `expected_date` column to the exported CSV. Each date must be on or after the plan start. A blank or missing column uses the invoice due date. For a due date before the plan starts, enter a fallback date in the import window. Every receipt is flexible, so the delay slider shifts it from its scheduled date.

### Will both customers pay before payroll?

Choose **Start fresh**. Set the start to 1 July 2026, opening cash to ₹80,000, reserve to ₹30,000 and delay to zero. Apply settings and add a one-time ₹60,000 bill for 5 July. Paste these fictional rows into the DueLens import.

```csv
as_of,id,customer,due,open_inr,expected_date
2026-06-30,A,Kite,2026-06-21,5000,2026-07-03
2026-06-30,B,Fern,2026-06-25,45000,2026-07-06
```

Choose **Review import**. The preview shows up to four receipts in date order and a **₹5,000 reserve gap on 5 July** for the whole plan. Cancel, change Fern’s date to 3 July and review again. The gap drops to zero. Both plans close 6 July at ₹70,000. Confirm only the scenario you want to keep.

**Updating an invoice?** Suppose `IN-216 · North Kite` is already in your plan for ₹24,200. A later export shows ₹14,200 under North Kite Studio. BufferDays stops the entire import and keeps ₹24,200 in the plan. Use **Edit** to change the existing receipt to ₹14,200, then import only the new invoices.

Keep the `ID · Customer` format on income entries. BufferDays checks each ID against those labels, ignoring case and repeated spaces. It also rejects duplicate IDs within a file and exact label matches in the plan. If a label contains several spaced middle dots, each prefix is treated as a possible ID. Review manual receipts separately if you changed the ID or removed the separator.

## Files and privacy

The app works offline without an account, installation or bank connection. Choose **Save plan** for a local JSON copy. Use **Import** to restore it. A standard BufferDays CSV replaces entries and keeps the current settings. Close or reload the tab to discard unsaved changes. Local files are unencrypted. Keep exports and financial data private.

Use a UTF-8 comma-separated file with headers, up to 5 MB and 2,000 total entries. Use YYYY-MM-DD or DD/MM/YYYY dates and positive INR amounts up to ₹100 crore with at most two decimals. Quote amounts with commas. Use single-line names up to 120 characters. Calculations use integer paise. Check results against your source records.

## Development

Run `node --test test.cjs` with Node.js 24 or newer in the extracted folder. There are no packages to install. [Contribution guide](./CONTRIBUTING.md) · [MIT license](./LICENSE)

The CSV, INR and calendar helpers are adapted from [StatementCheck](https://github.com/hemantlabs/StatementCheck). Development and testing included AI assistance. All examples are fictional.
