# Contributing to BufferDays

Try the built-in case before submitting a change. Move the income delay from two to three days. Compare the daily low on 7 July with the ₹4,000 reserve.

## Report a result

Use the [feedback form](https://github.com/hemantlabs/BufferDays/issues/new?template=feedback.yml) and include the smallest fictional example, your settings, the expected result and what you saw. Issues, comments, commits and pull requests are public. Never share real records, plan files, credentials, private file paths or account screenshots.

## Test a change

1. Fork the project and create a branch from `main`. Keep the browser app self-contained. Place calculations in the embedded `engine` script and render user-provided text as text.
2. Add a test in `test.cjs`. Keep bills before same-day income. When testing delays, compare the day before and after a reserve breach. Check the original monthly day across February.
3. Run `node --test test.cjs` with Node.js 24 or newer. For interface changes, open the HTML offline. Try the example, new plan, CSV import, export and restore, including a narrow window and a keyboard.
4. Open a small pull request describing the change, how to reproduce it and which checks ran. Documentation corrections can include a manual check.
