# Kirby Positions

Fields for tables of prices, quantities and amounts. Two of them can pick their rows from pages, such as the products of a catalogue:

| Field       | For                                    | Rows                                                       |
| ----------- | -------------------------------------- | ---------------------------------------------------------- |
| `positions` | The lines of a document, e.g. an offer | Refer to pages or stand alone, also in groups of their own |
| `parts`     | A group of pages, e.g. a package       | Refer to pages                                             |

Both tables work the same way. A row shows the values of its page until it has its own, and they can be edited in the table. The field `price` is a `number` field that knows the [rate](#rates) for its unit, the field `vat` a `select` field for the rate of the [VAT](#vat).

## Requirements

- Kirby 6.0.1 or later, below 7. Checked against Kirby 6.0.2
- PHP 8.3 or later
- [kirby-picker](https://github.com/grommasdietz/kirby-picker#readme) for the dialog that picks pages
- [kirby-open](https://github.com/grommasdietz/kirby-open#readme) for the `open` option

## Installation

The repositories are private for now, and Kirby Positions needs other plugins of them. Add all of them to the `composer.json` of the site and require them:

```bash
for name in kirby-positions kirby-open kirby-picker; do
  composer config "repositories.$name" vcs "https://github.com/grommasdietz/$name"
done

composer require grommasdietz/kirby-positions:dev-main grommasdietz/kirby-open:dev-main grommasdietz/kirby-picker:dev-main
```

---

## Positions

```yaml
positions:
  label: Positions
  type: positions
  query: site.find("products")
  lines: page.lines
  source: product
  rates: kirby.option("rates")
  vat: kirby.option("vat")
  vatField: taxed
  fixed: page.isSent
  currency: EUR
  open: drawer
  translate: false
  columns:
    name:
      inline: true
    quantity:
      inline: true
    unit:
      inline: true
    price:
      inline: true
    vat:
      inline: true
  fields:
    product:
      type: hidden
    level:
      type: hidden
    group:
      type: hidden
    name:
      label: Name
      type: text
    quantity:
      label: Quantity
      type: number
    unit:
      label: Unit
      type: select
      options:
        hour: Hour
        day: Day
    price:
      label: Price
      type: price
      rates: kirby.option("rates")
      step: 0.01
    vat:
      label: VAT
      type: vat
      rates: kirby.option("vat")
```

The field takes the options of Kirby's `structure` field, and these:

| Option           | Value                                                                                                | Default         |
| ---------------- | ---------------------------------------------------------------------------------------------------- | --------------- |
| `query`          | The pages to pick from. Only listed pages are offered, on every level                                |                 |
| `lines`          | Query on the picked page for the pages or [lines](#in-php) that become rows                          | The picked page |
| `source`         | Name of the field that stores where a row comes from. Define it as `hidden`                          | `source`        |
| `rates`          | Query for the [rates](#rates), prices by unit for rows without one                                   |                 |
| `vat`            | Query for the rates of the [VAT](#vat)                                                               |                 |
| `vatField`       | Name of a `toggle` field in the same form. There is only VAT while it is on                          |                 |
| `fixed`          | Query that returns `true` once the rows no longer [follow](#values) their pages                      |                 |
| `info`           | Info text for the pages in the dialog                                                                |                 |
| `currency`       | Currency of prices and amounts, an ISO 4217 code or a template                                       | `EUR`           |
| `open`, `drawer` | Where the page of a row opens, as in [kirby-open](https://github.com/grommasdietz/kirby-open#readme) | `view`          |

### Editing in the table

A column with `inline: true` shows the input of its field, e.g. of a `text`, `number`, `price` or `select` field. The other cells open the row in a dialog. The amount is always calculated. The table is read-only while the page is locked.

As in other tables, the row below the pointer is highlighted, in Kirby's own color. It starts with the number of the row. For a group, the space beside its rows is highlighted as well, and pointing at this space highlights the group. Above an input, only the input is, as a click is for that one and not for the row. The name of a group is one cell up to the amount.

The first column numbers the rows. As in a `pagelist`, it shows the handle to drag a row once the pointer is above it. The page keeps its scroll position meanwhile. The rows of a [group](#groups) have a column of their own for this, one further to the right for each level, and start with 1 again. The empty cells before it belong to the groups above.

An empty `select` shows the value of the page in gray. Its list has “—” for it, as Kirby would list the value a second time. Choose “—” to go back to the value of the page.

The menu of a row has these actions:

| Action                      | For                                                                 |
| --------------------------- | ------------------------------------------------------------------- |
| Add, Select                 | Groups. Puts a new row or the rows of pages at their end            |
| Insert before, Insert after | All rows. Picks pages for this place, on the same level             |
| Edit                        | All rows. Opens the values of the row in a dialog                   |
| Open                        | Rows with a page. Opens the page itself, where `open` says          |
| Duplicate                   | All rows. The copy comes right after the row, a group with its rows |
| Remove                      | All rows. A group goes with its rows                                |

“Edit” and “Open” can show the same fields, so they look different: the dialog belongs to the open document, the drawer to the page. A change in the drawer reaches all rows that [follow](#values) the page.

`duplicate: false` disables “Duplicate”, as in a `structure` field.

The dialog changes the row once it is confirmed. A new row is only added then, so canceling leaves nothing behind.

### Fields of a row

A row takes its values from the fields or methods of the same name on its page, e.g. `price` from `page.price`. These names have a meaning:

| Name       | Meaning                                                                   |
| ---------- | ------------------------------------------------------------------------- |
| `level`    | Depth of the row in its [group](#groups). Define it as `hidden`           |
| `group`    | Marks a group without a page or without rows. Define it as `hidden`       |
| `quantity` | Factor for the price, an empty quantity counts as 1                       |
| `unit`     | Key of the [rate](#rates) for a row without a price                       |
| `price`    | Price of one unit, without VAT                                            |
| `vat`      | Rate of the [VAT](#vat) in percent                                        |
| `amount`   | Reserved. The last column shows price times quantity, which is not stored |

### Values

A row only holds what differs from its page. Every empty field shows the value of the page in gray and follows it. To go back to the value of the page, empty the field.

This ends when the query `fixed` returns `true`, e.g. for a document that was sent. From then on, rows only show what they hold themselves. The model has to store all values at that point, see [`rows()`](#in-php). `following()` is the way back. It leaves out every value that equals the one of its page, a rate or the usual VAT.

A row whose page is deleted loses the values it got from there. `detach()` copies them into the row, for a `page.delete:before` hook.

Rows are stored with their filled fields only, always in the same order. So a row that was moved and moved back equals the saved one, and the Panel shows no unsaved changes.

### Groups

A page whose `lines` are not just itself becomes a group: a heading with the name of the page and one row for each line below. It is a template for the document, so a change to its rows never reaches the page. To get removed rows back, pick the group again.

“Add group” in the menu of the table adds a group without a page. Both kinds work the same way and take any rows, also other groups:

- “Add” and “Select” in the menu of a group put rows into it
- A row that is dropped between the rows of a group becomes part of it, also one right below an empty group
- At the end of a group, move the row to the right or left to put it into the group or out of it
- A group stays when its last row is moved or removed

A heading only shows the sum of its rows, so its name takes the columns up to the amount. Rows and groups can have any order.

Everything that counts directly into the total looks like the rows of any other table: the groups and the single rows. Their bold amounts add up to it. The rows inside a group and the total itself only inform, so they have the color of the table header. The amounts inside a group are dimmed, as the group already contains them. Once the table is read-only, all rows have the same color, as in Kirby, and all text inside a group is dimmed. Before that, gray only stands for a value of the page.

The content is one list. The rows after one with a higher `level` belong to it, which makes it a heading. `group` marks a heading that has no page, or a picked one for as long as it has no rows:

```yaml
- name: Travel
- product: page://website
- product: page://design
  level: 1
  quantity: 10
- group: true
  name: Extras
- name: Workshop
  level: 1
```

### Rates

A rate is the price of one unit, such as an hour. `rates` is a query for an array, keyed by the values of the field `unit`:

```php
'rates' => ['hour' => 85, 'day' => 500],
```

A row without a price uses the rate for its unit. The table and the dialog show it in gray, and it changes with the unit. A price in the row always comes first, also if it is 0.

The rate itself is not stored, so a changed rate reaches all rows without a price that are not [fixed](#values).

### VAT

`vat` is a query for the rates in percent, as one number or a list:

| The query returns    | The table                                                                   |
| -------------------- | --------------------------------------------------------------------------- |
| Nothing, `[]` or `0` | Has no VAT. The column and the field `vat` are hidden, the total is the sum |
| `19`                 | Uses 19 % for every row. Editors can choose 0 %                             |
| `[19, 7]`            | Uses 19 % for every row. Editors can choose 7 % or 0 %                      |

The first rate is the usual one. A row only stores another one, the table shows the usual one in gray. As with all values, a row follows its page first, e.g. a book with 7 %. To start without VAT and choose it for single rows, begin the list with 0, e.g. `[0, 19]`.

Prices and amounts are without VAT. Below them, the table has the net total, one line for each rate above 0 and the total including VAT. The VAT is calculated from the net sum of each rate and rounded to cents, not row by row. A group has no VAT of its own, only its rows do.

With `vatField`, a `toggle` field of the form turns the VAT on and off, e.g. for a document without VAT. The table follows it at once. While it is off, there is no column, and the total is the sum. A row keeps its own rate for when the field is on again. An empty value counts as off.

[Fixed](#values) rows hold their rate, so a later change of the query does not reach them. `rows()` writes it into them.

The field `vat` also works in other forms, such as that of a product. Its option `rates` takes the same query. Without rates, it is hidden.

---

## Parts

A `parts` field lists the pages that form a group, in one order for all of them:

```yaml
parts:
  label: Parts
  type: parts
  pages: page.children
  create: product
  query: site.find("products")
  lines: page.lines
  source: product
  open: drawer
  columns:
    name:
      inline: true
    quantity:
      inline: true
    price:
      inline: true
  fields:
    product:
      type: hidden
    name:
      label: Name
      type: text
    quantity:
      label: Quantity
      type: number
    price:
      label: Price
      type: number
```

It takes the options of `positions`, and these:

| Option   | Value                                                                       |
| -------- | --------------------------------------------------------------------------- |
| `pages`  | Query for the pages that are always part of the group, such as its subpages |
| `create` | Blueprint or list of blueprints for new subpages                            |

- With `create`, the button “Add” creates a subpage in Kirby's dialog and opens it
- Editors pick further pages from `query`, on every level. The dialog leaves out the page of the field itself
- The menu of a row has “Open” for its page, not “Edit”, and removes the row. Removing a picked page only takes it out of the group. A page of `pages` is deleted, after a question and only with the permission to do so
- An empty cell shows the value of the page as its placeholder. A value in an `inline` column replaces it in this group only
- A page whose `lines` are not just itself is a group inside the group. Its lines are locked rows below it, as they belong to that group
- Rows can have any order. Pages of `pages` without a row come last, so a new subpage appears at the end
- A click on a row opens its page, also for a locked row. An `inline` cell takes the input instead
- A row whose page has unsaved changes has an orange line, also inside a group
- Only listed pages are shown. The row of an unlisted page stays stored and returns with the page. The row of a deleted page is removed with the next change
- The content only holds the order, the picked pages and the values of the rows

---

## In PHP

```php
use GrommasDietz\Positions\Line;
use GrommasDietz\Positions\Parts;
use GrommasDietz\Positions\Positions;
use GrommasDietz\Positions\Rates;
use GrommasDietz\Positions\Vat;

$positions = Positions::of($page, 'positions');

$positions->lines();  // list of `Line`, with the pages behind them
$positions->amount(); // sum without VAT, null without any price
$positions->vat();    // VAT by rate, such as [['rate' => 19.0, 'amount' => 3.8]]
$positions->total();  // sum including VAT, null without any price
$positions->rows();   // rows with all values that apply to them, to store once they are fixed

$positions->following(); // rows without the values of their pages, to store once they follow them again

$positions->detach($rows, $page); // rows that keep the values of a page that gets deleted

$lines = Parts::of($page, 'parts');

$lines[0]->page;              // page of the first part
$lines[0]->value('quantity'); // value of the row, otherwise of the page
Line::sum($lines);            // sum, null without any price

$rates = Rates::of($page, 'kirby.option("rates")');

$lines[0]->price($rates);  // price of the line, otherwise the rate
Line::sum($lines, $rates); // sum with the rates

Vat::format(19.0); // the rate in the language of the user, such as 19 %
```

The `lines` query of both fields can return pages or a list of `Line`. With `$line->with(['quantity' => 2])`, a line brings values of its own. `Line::group($heading, $lines)` puts lines below another one, for a group inside a group.

---

## How it works

### PHP

- `Field\PositionsField` extends Kirby's `StructureField`. Its API returns the rows for picked pages at `fields/{name}/lines` and the values of pages at `fields/{name}/sources`, only for pages that the user may list
- `Field\PartsField` extends `PositionsField`. Its `sources` also have the pages that are always part of it and the lines of groups
- `Field\PriceField` extends Kirby's `NumberField` and adds the rates to its props
- `Field\VatField` extends Kirby's `SelectField` and takes its options and placeholder from the rates. It accepts a stored rate that the query no longer returns
- `Line` is a page with the values it has as a line. `Positions`, `Parts`, `Rates` and `Vat` read the fields for templates, hooks and other fields

### Panel

- `k-positions-field` extends `k-structure-field`. The value only has the rows as stored, the values of their pages are kept next to it. They come with the field and load again after the events that also refresh a `pagelist`
- A row opens in Kirby's `k-form-dialog` with the fields of the structure drawer. The dialog has no state for a read-only form, so the fields are disabled one by one
- `k-positions-table` extends `k-table` with a template of its own, as Kirby's table has only one column for the numbers and cannot join cells. It has one such column for each level. The name of a row spans those that it does not need. Kirby only drags one row, so the other rows of its group follow with each step. Meanwhile, the table keeps its height, as Safari would scroll up without it. After that, the rows go back to where Vue has put them, and Vue sorts them. The place of a row decides which levels it can have. The table also keeps the row below the pointer, as CSS alone cannot find the cells that belong to a group
- `k-parts-field` extends `k-positions-field` and adds the pages without a row and the locked lines of groups to the table, never to the value
- The event `model.changes` of [kirby-model-drawer](https://github.com/grommasdietz/kirby-model-drawer#readme) marks rows whose page has unsaved changes
- `k-price-field` shows the rate as its placeholder
- The table calculates amounts and VAT while the editor types. `Line::round()` uses the same rule, so that both show the same cents
- `k-positions-select-input` extends `k-select-input` and keeps its placeholder out of the list. The dialog uses it through `k-positions-select-field` and `k-vat-field`
- `k-positions-field-preview` is the cell of all columns. Kirby's table already takes the input of a cell, as for `toggle` fields

---

## Tests

`composer test:checks` runs [tests/positions.php](tests/positions.php), which is part of `composer verify`. It creates a temporary site and checks the picked rows, their values, groups, amounts, rates, changed and deleted pages, fixed rows, the VAT, the parts of a group, the API and permissions.

---

## Limitations

> [!IMPORTANT]
> The fields extend internals of Kirby's structure field and its table. Test them again after every Kirby update.

- A value that a group has for one of its lines is copied into the row when the group is picked. It does not follow the group
- A line that a group gets or loses later does not reach the documents that already have the group
- A group contains a page once. Use the quantity for more
- In a `parts` table, the rows of a group inside the group are locked. Sort and remove them in that group
- The rows of `parts` have no dialog of their own, so only `inline` columns can replace a value
- There are no discounts, and prices cannot include VAT
- A narrow table hides the column `vat` first, then all others except the name and the amount
- A `parts` table has no VAT, it only shows amounts without it
- The PHP classes read the default language

## License

[GD Commercial Plugin License](LICENSE.md) © 2026 Grommas Dietz
