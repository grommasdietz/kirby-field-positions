<?php

namespace GrommasDietz\Positions;

use Kirby\Cms\Page;
use Kirby\Cms\Pages;
use Kirby\Content\Field;
use Kirby\Exception\InvalidArgumentException;

/**
 * A line of a table, such as a product in an offer
 *
 * Its own values come first. Without one, the value comes from the field
 * or method of its page with the same name, e.g. `page.price`.
 *
 * Lines form a list in the order they are shown. The value `level` says
 * how deep a line lies: those after a line with a higher level belong
 * to it, which makes it the heading of a group.
 */
final class Line
{
    /**
     * Values of the line itself
     *
     * @var array<array-key, mixed>
     */
    public readonly array $own;

    /**
     * @param array<array-key, mixed> $own Empty values are left out
     */
    public function __construct(
        public readonly Page|null $page,
        array $own = []
    ) {
        $this->own = array_filter($own, static fn (mixed $value): bool => $value !== null && $value !== '');
    }

    /**
     * The lines of a page. Without a query, the page itself is the line.
     * The query returns pages or lines. If these are not just the page,
     * it is their group and comes first.
     *
     * @return list<self>
     */
    public static function of(Page $page, string|null $query = null): array
    {
        $lines = self::inside($page, $query);

        return self::isSingle($page, $lines) === true ? $lines : self::group(new self($page), $lines);
    }

    /**
     * The lines the query returns for a page
     *
     * @return list<self>
     */
    public static function inside(Page $page, string|null $query = null): array
    {
        $lines = $query !== null ? $page->query($query) : [$page];
        $lines = $lines instanceof Pages ? $lines->values() : $lines;

        if (is_array($lines) === false) {
            throw new InvalidArgumentException(
                message: sprintf('The query "%s" must return pages or lines', $query)
            );
        }

        return array_values(array_map(
            static fn (self|Page $line): self => $line instanceof self ? $line : new self($line),
            $lines
        ));
    }

    /**
     * A heading with lines, which move one level down.
     * A group without lines is left out.
     *
     * @param list<self> $lines
     * @return list<self>
     */
    public static function group(self $heading, array $lines): array
    {
        return $lines === [] ? [] : [
            $heading,
            ...array_map(static fn (self $line): self => $line->with(['level' => $line->level() + 1]), $lines),
        ];
    }

    /**
     * Whether a line of a list is a group, which only has the
     * amounts of its lines. Those follow with a higher level.
     *
     * @param list<self> $lines
     */
    public static function isHeading(array $lines, int $index): bool
    {
        $line = $lines[$index];

        return
            isset($line->own['group']) === true ||
            ($lines[$index + 1] ?? $line)->level() > $line->level();
    }

    /**
     * Whether the only line of a page is the page itself
     *
     * @param list<self> $lines
     */
    public static function isSingle(Page $page, array $lines): bool
    {
        return count($lines) === 1 && $lines[0]->page?->is($page) === true;
    }

    /**
     * Price times quantity, null without a price.
     * A line without a quantity counts once.
     */
    public static function total(mixed $price, mixed $quantity): float|null
    {
        if (is_numeric($price) === false) {
            return null;
        }

        return self::round((float)$price * (is_numeric($quantity) === true ? (float)$quantity : 1.0));
    }

    /**
     * Rounds to cents as the Panel does, half a cent away from zero. PHP 8.4
     * would round 1.5 * 1.15 down, as the result is stored as 1.72499….
     */
    public static function round(float $amount): float
    {
        return round((float)sprintf('%.15h', $amount * 100)) / 100;
    }

    /**
     * Sum of the lines, null as long as none has a price
     *
     * @param list<self> $lines
     * @param array<string, float> $rates Prices by unit for lines without one, see `Rates`
     */
    public static function sum(array $lines, array $rates = []): float|null
    {
        $sum = null;

        foreach ($lines as $index => $line) {
            $amount = self::isHeading($lines, $index) === true ? null : $line->amount($rates);

            if ($amount !== null) {
                $sum += $amount;
            }
        }

        return $sum;
    }

    /**
     * @param array<string, float> $rates
     */
    public function amount(array $rates = []): float|null
    {
        return self::total($this->price($rates), $this->value('quantity'));
    }

    /**
     * Reference to the page, as stored in a field
     */
    public function id(): string|null
    {
        return $this->page?->uuid()?->toString() ?? $this->page?->id();
    }

    public function level(): int
    {
        return (int)($this->own['level'] ?? 0);
    }

    /**
     * Price of the line, otherwise the rate for its unit
     *
     * @param array<string, float> $rates
     */
    public function price(array $rates = []): float|null
    {
        $price = $this->value('price');

        return is_numeric($price) === true ? (float)$price : $rates[(string)$this->value('unit')] ?? null;
    }

    public function value(string $field): string|null
    {
        $value = $this->own[$field] ?? $this->page?->query('page.' . $field);
        $value = $value instanceof Field ? $value->value() : $value;

        return is_scalar($value) === true && $value !== '' ? (string)$value : null;
    }

    /**
     * Values for the fields of a position, without the empty ones
     *
     * @param list<string> $fields
     * @return array<string, string>
     */
    public function values(array $fields): array
    {
        return array_filter(
            array_combine($fields, array_map($this->value(...), $fields)),
            static fn (string|null $value): bool => $value !== null
        );
    }

    /**
     * Rate of the VAT in percent, otherwise the first one of the list
     *
     * @param list<float> $rates See `Vat`
     */
    public function vat(array $rates = []): float|null
    {
        $rate = $this->value('vat');

        return is_numeric($rate) === true ? (float)$rate : $rates[0] ?? null;
    }

    /**
     * The same line with other values of its own
     *
     * @param array<array-key, mixed> $own
     */
    public function with(array $own): self
    {
        return new self($this->page, [...$this->own, ...$own]);
    }
}
