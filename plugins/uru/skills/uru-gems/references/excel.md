# An Excel file with linked formulas

## Contents

- [Choose the way](#choose-the-way)
- [Make the workbook in the page](#make-the-workbook-in-the-page)
- [Check the file, not only the page](#check-the-file-not-only-the-page)

Read this when a person wants to download numbers from a Gem and go on working
with them in Excel: a budget, a forecast, a price model, three linked
statements. A file with values only is dead: the person changes an input and no
total moves. Give each calculated cell a formula **and** its value.

For a plain list of rows, values are enough: write the rows with the same
library and leave out the formulas.

## Choose the way

| The person has | Do this |
| --- | --- |
| No Excel file yet, or a model whose rows and years change | Make the workbook in the page (below). Each person gets a file of their own, at once |
| Their own Excel template with formulas and a look they want to keep | Fill its input cells with [`files.editCells`](uru-json.md). Uru recalculates the file and keeps the other formulas |

`files.editCells` changes the one shared Library file and saves a new version of
it. It takes about 20 seconds and up to 500 cells in one call, and only a
released Version may do it. An export during another one is refused with
`file_changed`. A later export starts from the inputs that the last person left,
and everyone who can open the file sees them. So set every input cell in each
call, and never use this way for the private numbers of one person or for a
download button that many people press.

## Make the workbook in the page

Use the package `write-excel-file` (21 KB, loaded on the click). It writes
formulas, values, number formats, colors and frozen rows. Add
`"write-excel-file": "4.1.23"` to `dependencies` in `package.json`.

Write each calculation **once**. The code below makes the formula for Excel and
the number for the page from the same line, so the two can't differ. Do not
write formulas by hand next to a second calculation in TypeScript.

`src/features/<name>/linked-sheets.ts`

```ts
import type { Cell, Sheet } from 'write-excel-file/browser';

export interface Term {
    value: number;
    text: string;
    joined?: true;
}

export interface Line {
    key: string;
    sheet: string;
    label: string;
    format: string;
    total?: boolean;
    input?: (column: number) => number | null;
    formula?: (column: number, at: At) => Term | null;
}

export interface At {
    (key: string, column: number): Term;
    sum: (first: string, last: string, column: number) => Term;
}

const FIRST_ROW = 4;
const part = (term: Term) => (term.joined ? `(${term.text})` : term.text);
const join = (sign: string, value: number, terms: Term[]): Term => ({ value, text: terms.map(part).join(sign), joined: true });

export const plus = (...terms: Term[]): Term => join('+', terms.reduce((sum, term) => sum + term.value, 0), terms);
export const minus = (a: Term, b: Term): Term => join('-', a.value - b.value, [a, b]);
export const times = (...terms: Term[]): Term => join('*', terms.reduce((product, term) => product * term.value, 1), terms);
export const over = (a: Term, b: Term): Term => ({ value: b.value === 0 ? 0 : a.value / b.value, text: `IF(${part(b)}=0,0,${part(a)}/${part(b)})` });
export const negative = (a: Term): Term => ({ value: 0 - a.value, text: `-${part(a)}`, joined: true });
export const atLeastZero = (a: Term): Term => ({ value: Math.max(0, a.value), text: `MAX(0,${a.text})` });
export const cents = (a: Term): Term => ({ value: roundLikeExcel(a.value), text: `ROUND(${a.text},2)` });
export const constant = (value: number): Term => ({ value, text: String(value) });

function roundLikeExcel(value: number): number {
    const hundredths = Math.round(Math.abs(value) * 100 * (1 + 4 * Number.EPSILON));
    return hundredths === 0 ? 0 : (Math.sign(value) * hundredths) / 100;
}

export function columnName(index: number): string {
    return (index >= 26 ? columnName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));
}

export function linkedSheets(lines: Line[], headings: string[]) {
    const names = [...new Set(lines.map((line) => line.sheet))];
    const inSheet = (sheet: string) => lines.filter((line) => line.sheet === sheet);
    const place = new Map(names.flatMap((name) => inSheet(name).map((line, index) => [line.key, { line, row: FIRST_ROW + index }] as const)));
    if (place.size !== lines.length) throw new Error('Two lines have the same key');
    const known = new Map<string, number | null>();
    const open = new Set<string>();

    const find = (key: string) => {
        const found = place.get(key);
        if (!found) throw new Error(`No line has the key ${key}`);
        return found;
    };
    const read = (key: string, column: number): number | null => {
        if (column < 0 || column >= headings.length) throw new Error(`${key} has no column ${column}`);
        const id = `${key}:${column}`;
        const done = known.get(id);
        if (done !== undefined) return done;
        if (open.has(id)) throw new Error(`${key} needs itself in column ${column}`);
        open.add(id);
        const { line } = find(key);
        const value = line.input ? line.input(column) : (line.formula?.(column, atFrom(line.sheet))?.value ?? null);
        if (value !== null && !Number.isFinite(value)) throw new Error(`${key} is not a number in column ${column}`);
        open.delete(id);
        known.set(id, value);
        return value;
    };
    const atFrom = (from: string): At => {
        const address = (key: string, column: number) => {
            const { line, row } = find(key);
            const cell = `${columnName(column + 1)}${row}`;
            return line.sheet === from ? cell : `'${line.sheet.replaceAll("'", "''")}'!${cell}`;
        };
        const at = (key: string, column: number): Term => ({ value: read(key, column) ?? 0, text: address(key, column) });
        const sum = (first: string, last: string, column: number): Term => {
            const { line, row } = find(first);
            const end = find(last);
            if (end.line.sheet !== line.sheet || end.row < row) throw new Error(`${first} to ${last} is not a range`);
            const keys = inSheet(line.sheet).slice(row - FIRST_ROW, end.row - FIRST_ROW + 1);
            const value = keys.reduce((total, { key }) => total + (read(key, column) ?? 0), 0);
            return { value, text: `SUM(${address(first, column)}:${columnName(column + 1)}${end.row})` };
        };
        return Object.assign(at, { sum });
    };

    const toCell = (line: Line, column: number): Cell => {
        const value = read(line.key, column);
        if (value === null) return null;
        const style = { type: Number, value, format: line.format, ...(line.total ? { fontWeight: 'bold' as const } : {}) };
        if (line.input) return { ...style, textColor: '#0000FF' };
        const formula = line.formula?.(column, atFrom(line.sheet))?.text;
        return formula ? { ...style, formula } : style;
    };

    const sheets = (title: string): Sheet<Blob>[] =>
        names.map((name) => ({
            sheet: name,
            stickyRowsCount: FIRST_ROW - 1,
            stickyColumnsCount: 1,
            columns: [{ width: 44 }, ...headings.map(() => ({ width: 14 }))],
            data: [
                [{ value: `${title}: ${name}`, fontWeight: 'bold', fontSize: 14 }],
                [{ value: 'Blue numbers are inputs. Every other number is a formula.' }],
                [null, ...headings.map((value): Cell => ({ value, fontWeight: 'bold', align: 'right' }))],
                ...inSheet(name).map((line) => [
                    { value: line.label, ...(line.total ? { fontWeight: 'bold' as const } : {}) },
                    ...headings.map((_, column) => toCell(line, column)),
                ]),
            ],
        }));

    return { read, sheets };
}
```

`src/features/<name>/model.ts` lists the lines in the order of the sheets. A line
has `input` (a number the person may change) or `formula`. Column 0 is the
first number column. A line that carries on from the year before, such as `cash`,
starts from an input in column 0.

```ts
import { cents, constant, linkedSheets, minus, negative, plus, times } from './linked-sheets';
import type { Line } from './linked-sheets';

const MONEY = '#,##0;(#,##0);"-"';

export function buildModel(sales: number[], costShare: number, openingCash: number) {
    const lines: Line[] = [
        { key: 'salesInput', sheet: 'Inputs', label: 'Sales', format: MONEY, input: (year) => sales[year] ?? null },
        { key: 'costShare', sheet: 'Inputs', label: 'Cost, share of sales', format: '0.0%', input: () => costShare },
        { key: 'openingCash', sheet: 'Inputs', label: 'Opening cash', format: MONEY, input: (year) => (year === 0 ? openingCash : null) },
        { key: 'sales', sheet: 'Income', label: 'Sales', format: MONEY, formula: (year, at) => at('salesInput', year) },
        { key: 'cost', sheet: 'Income', label: 'Cost', format: MONEY, formula: (year, at) => negative(times(at('sales', year), at('costShare', year))) },
        { key: 'profit', sheet: 'Income', label: 'Profit', format: MONEY, total: true, formula: (year, at) => at.sum('sales', 'cost', year) },
        { key: 'cash', sheet: 'Cash', label: 'Closing cash', format: MONEY, formula: (year, at) => plus(year === 0 ? at('openingCash', 0) : at('cash', year - 1), at('profit', year)) },
        { key: 'check', sheet: 'Cash', label: 'Difference (must be 0)', format: MONEY, formula: (year, at) => cents(minus(at('profit', year), times(at('sales', year), minus(constant(1), at('costShare', year))))) },
    ];
    return { lines, ...linkedSheets(lines, sales.map((_, year) => `Year ${year + 1}`)) };
}
```

The page draws its table from `model.read(line.key, column)`, and the button
makes the file:

```ts
try {
    const { default: writeExcelFile } = await import('write-excel-file/browser');
    await writeExcelFile(model.sheets('Forecast'), { fontFamily: 'Arial', fontSize: 10 }).toFile('forecast.xlsx');
    setMessage('The file is in your downloads.');
} catch {
    setMessage('The file could not be made. Try again.');
}
```

- Put every number that a person may change on one sheet, `Inputs`, in blue.
  Never write such a number inside a formula. A fixed number, such as the 365
  days of a year, may stay in it.
- Keep the value beside the formula. Excel opens a downloaded file in Protected
  View and calculates nothing there. Without the value the person sees 0 or an
  empty cell.
- Set the font as above. Without it, bold cells can get another font.
- No line may need itself. Interest on the average debt needs the cash, and the
  cash needs the interest: use the opening debt.
- A new helper gives the value and the text of the same calculation. Set
  `joined: true` when its text has an operator outside brackets, as in `plus`; a
  function such as `MAX(...)` needs none.
- `over` gives 0 when it divides by 0. Where 0 would mislead, let the line give
  `null` for that column, which is an empty cell.
- A sheet name has at most 31 characters and none of `[ ] : * ? / \`.
- Show a line "Difference (must be 0)" on the page and in the file. It compares
  two ways to the same number, such as total assets with liabilities plus equity
  where the cash comes from the cash flow. A line that repeats the calculation
  it checks is always 0 and proves nothing.
- The file holds everything in the lines, also what the page does not draw.
  Build the lines only from rows this viewer may read.

An HTML Gem has the library `xlsx` ([libraries](authoring.md#libraries-in-an-html-gem)).
A cell with both parts is `{ t: 'n', v: 710600, f: 'Income!B4*Inputs!B2', z: '#,##0' }`.
It writes no colors and no bold text.

## Check the file, not only the page

A click that works does not prove the formulas. In a chat with a sandbox:

1. Run the code of the model with `write-excel-file/node` and save the file.
2. Change two inputs in it with `openpyxl`, and recalculate it as the built-in
   skill `xlsx` says.
3. Build the model again in code with the same two inputs. Every number must be
   the same as in the recalculated file, no cell may show an error, and each
   difference line must be 0.

With no sandbox, you can't open the file yourself. Ask the person to download it,
change one input and look at the totals. Or ask them to put a copy in the
Library: `library_fs` `op: "edit_cells"` changes an input in that copy and gives
the recalculated totals with `read_ranges`, and the number of formula errors.

Then use `page_check` with a step that clicks the button, and read the message
in the answer. It proves that the page made a file, not that the formulas are
right. Tell the person which of these checks you did.
