# Kirby Field Positions

Fields for tables of prices, quantities and amounts in the [Kirby CMS](https://getkirby.com) Panel. `positions` and `parts` pick their rows from pages, such as the products of a catalogue, `price` and `vat` hold a single value.

## Requirements

- Kirby 6.0.1 or later in the Kirby 6 series
- PHP 8.3+
- [Kirby Blueprint Open](https://github.com/grommasdietz/kirby-blueprint-open), which Composer installs with it
- [Kirby Pagepicker Status](https://github.com/grommasdietz/kirby-pagepicker-status) for `status`

## Installation

```bash
composer require grommasdietz/kirby-field-positions
```

> [!TIP]
> For a manual install, download the **Source code (zip)** archive of a GitHub release and copy it to `site/plugins/kirby-field-positions`. Install [kirby-blueprint-open](https://github.com/grommasdietz/kirby-blueprint-open) the same way.

## Quickstart

Add a `positions` field whose rows refer to the pages of a query:

```yaml
fields:
  positions:
    type: positions
    query: site.find("products").children.listed
    source: product
    fields:
      product:
        type: hidden
      name:
        type: text
      quantity:
        type: number
      price:
        type: price
```

A picked row shows the values of its page until it has its own, which can be edited in the table. Rows can also stand alone or form [groups](docs/usage/index.md#groups), and the table adds up the amounts.

### Documentation

- [Usage](docs/usage/index.md): The fields, their rows, values, groups, rates and VAT
- [Architecture](docs/usage/architecture.md): How the plugin builds on Kirby

All guides, including [contributions](docs/contributions/index.md) and [maintenance](docs/maintenance/index.md), are listed in the [documentation](docs/index.md).

---

## Project information

- [Changelog](CHANGELOG.md)
- [Security policy and reporting](SECURITY.md)
- [Contributing](CONTRIBUTING.md)

---

## License

[MIT](LICENSE.md) © 2026 Grommas Dietz
