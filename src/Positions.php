<?php

namespace GrommasDietz\Positions;

use Kirby\Cms\ModelWithContent;
use Kirby\Cms\Page;
use Kirby\Exception\InvalidArgumentException;

/**
 * The positions in a `positions` field of a model
 *
 * A position picked from a page, such as a product, only holds the values
 * that differ from it. The others follow the page, an empty price the rate
 * for the unit and an empty VAT the usual one. This ends once the positions
 * are fixed. From then on, they only show what they hold themselves.
 */
final class Positions
{
    /**
     * @param array<string, mixed> $definition
     */
    private function __construct(
        private readonly ModelWithContent $model,
        private readonly string $field,
        private readonly array $definition
    ) {
    }

    /**
     * @throws InvalidArgumentException If the blueprint of the model has no such field
     */
    public static function of(ModelWithContent $model, string $field): self
    {
        $definition = $model->blueprint()->field($field);

        if (($definition['type'] ?? null) !== 'positions') {
            throw new InvalidArgumentException(
                message: sprintf('The blueprint "%s" has no positions field "%s"', $model->blueprint()->name(), $field)
            );
        }

        return new self($model, $field, $definition);
    }

    /**
     * Sum of all positions without VAT, null as long as none has a price
     */
    public function amount(): float|null
    {
        return Line::sum($this->lines(), $this->isFixed() === false ? $this->rates() : []);
    }

    /**
     * Rows that take over the values of a page, as they
     * could not follow it anymore after it was deleted
     *
     * @param list<array<string, mixed>> $rows
     * @return list<array<string, mixed>>
     */
    public function detach(array $rows, Page $page): array
    {
        return array_map(function (array $row) use ($page): array {
            $line = new Line($this->page($row), $row);

            return $line->page?->is($page) === true ? $this->complete($line) : $row;
        }, $rows);
    }

    /**
     * All positions without the values that equal those of their page, a
     * rate or the usual VAT, so that they follow them again. The opposite
     * of `rows()`.
     *
     * @return list<array<array-key, mixed>>
     */
    public function following(): array
    {
        $rates = $this->rates();
        $vat   = $this->vatRates();

        return array_map(function (Line $line) use ($rates, $vat): array {
            foreach (array_intersect($this->fields(), array_keys($line->own)) as $field) {
                $other = $line->with([$field => null]);
                $usual = match ($field) {
                    'price' => $other->price($rates),
                    'vat'   => $other->vat($vat),
                    default => $other->value($field),
                };

                if ($usual !== null && self::isSame($usual, $line->own[$field]) === true) {
                    $line = $other;
                }
            }

            return $line->own;
        }, $this->all());
    }

    public function isFixed(): bool
    {
        $query = $this->definition['fixed'] ?? null;

        return $query !== null && $this->model->query($query) === true;
    }

    /**
     * A line with a higher level belongs to the one
     * before it, which makes that one a heading
     *
     * @return list<Line>
     */
    public function lines(): array
    {
        $lines = $this->all();

        return $this->isFixed() === false ? $lines : array_map(
            static fn (Line $line): Line => new Line(null, $line->own),
            $lines
        );
    }

    /**
     * All positions with all values that apply to them,
     * as the document has to hold them while it is fixed
     *
     * @return list<array<string, mixed>>
     */
    public function rows(): array
    {
        $rates = $this->rates();
        $vat   = $this->vatRates();
        $lines = $this->all();
        $rows  = [];

        foreach ($lines as $index => $line) {
            // a product can have a rate although there is no VAT
            $hasVat = $vat !== [] && Line::isHeading($lines, $index) === false;
            $rows[] = array_filter([
                ...$this->complete($line),
                'price' => $line->price($rates),
                'vat'   => $hasVat === true ? $line->vat($vat) : null,
            ], static fn (mixed $value): bool => $value !== null);
        }

        return $rows;
    }

    /**
     * Amount to pay, null as long as no position has a price
     */
    public function total(): float|null
    {
        $amount = $this->amount();

        return $amount !== null ? Line::round($amount + array_sum(array_column($this->vat(), 'amount'))) : null;
    }

    /**
     * VAT of all positions, one entry for each rate above zero. It is
     * calculated from the sum of these positions, the highest rate first.
     *
     * @return list<array{rate: float, amount: float}>
     */
    public function vat(): array
    {
        $isFixed = $this->isFixed();
        $vat     = $isFixed === false ? $this->vatRates() : [];
        $rates   = $isFixed === false ? $this->rates() : [];
        $lines   = $isFixed === true || $vat !== [] ? $this->lines() : [];
        $sums    = [];

        foreach ($lines as $index => $line) {
            $rate   = (string)$line->vat($vat);
            $amount = Line::isHeading($lines, $index) === true ? null : $line->amount($rates);

            if ((float)$rate > 0 && $amount !== null) {
                $sums[$rate] = ($sums[$rate] ?? 0) + $amount;
            }
        }

        krsort($sums, SORT_NUMERIC);

        return array_map(static fn (int|string $rate, float $sum): array => [
            'rate'   => (float)$rate,
            'amount' => Line::round(Line::round($sum) * (float)$rate / 100),
        ], array_keys($sums), $sums);
    }

    /**
     * All positions with their pages, also once they are fixed
     *
     * @return list<Line>
     */
    private function all(): array
    {
        return array_map(
            fn (array $row): Line => new Line($this->page($row), $row),
            array_values($this->model->content('default')->get($this->field)->yaml())
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function complete(Line $line): array
    {
        return [...$line->values($this->fields()), ...$line->own];
    }

    /**
     * @return list<string>
     */
    private function fields(): array
    {
        return array_map(strtolower(...), array_keys($this->definition['fields'] ?? []));
    }

    /**
     * A number can be stored as a text as well, such as `90` and `90.00`
     */
    private static function isSame(mixed $a, mixed $b): bool
    {
        return is_numeric($a) === true && is_numeric($b) === true
            ? (float)$a === (float)$b
            : (string)$a === (string)$b;
    }

    /**
     * @param array<string, mixed> $row
     */
    private function page(array $row): Page|null
    {
        $id = $row[strtolower($this->definition['source'] ?? 'source')] ?? null;

        return is_string($id) === true && $id !== '' ? $this->model->kirby()->page($id) : null;
    }

    /**
     * @return array<string, float>
     */
    private function rates(): array
    {
        return Rates::of($this->model, $this->definition['rates'] ?? null);
    }

    /**
     * Empty as long as the field that turns the VAT on is off
     *
     * @return list<float>
     */
    private function vatRates(): array
    {
        $field = $this->definition['vatField'] ?? null;

        if ($field !== null && $this->model->content('default')->get($field)->toBool() === false) {
            return [];
        }

        return Vat::of($this->model, $this->definition['vat'] ?? null);
    }
}
