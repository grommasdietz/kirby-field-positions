# Architecture

## PHP

- `Field\PositionsField` extends Kirby's `StructureField`. Its API returns the rows for picked pages at `fields/{name}/lines` and the values of pages at `fields/{name}/sources`, only for pages that the user may list
- `Field\PartsField` extends `PositionsField`. Its `sources` also have the pages that are always part of it and the lines of groups
- `Dialog\PagePickerDialogController` extends Kirby's page picker dialog for `parts`. It leaves out the page of the field and the pages below it, so a group cannot become a part of itself
- With `status` and [kirby-pagepicker-status](https://github.com/grommasdietz/kirby-pagepicker-status#readme), both fields use the dialog of that plugin instead, which takes the same page to leave out. `PositionsField::pickerDialog()` chooses the dialog
- `Field\PriceField` extends Kirby's `NumberField` and adds the rates to its props
- `Field\VatField` extends Kirby's `SelectField` and takes its options and placeholder from the rates. It accepts a stored rate that the query no longer returns
- `Line` is a page with the values it has as a line. `Positions`, `Parts`, `Rates` and `Vat` read the fields for templates, hooks and other fields

## Panel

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

Next: Continue with [Contributions](../contributions/index.md)
