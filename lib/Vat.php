<?php

namespace GrommasDietz\Positions;

use Kirby\Cms\ModelWithContent;
use Kirby\Toolkit\I18n;
use NumberFormatter;

/**
 * Rates of the value added tax, in percent
 *
 * The first rate applies to every line without one of its own. Without
 * any rate above zero there is no VAT at all.
 */
final class Vat
{
    /**
     * The rates that a query returns for a model, as one number or a list.
     * Editors can always choose 0 as well.
     *
     * @return list<float>
     */
    public static function of(ModelWithContent $model, string|null $query): array
    {
        $rates = $query !== null ? $model->query($query) : null;
        $rates = array_map(floatval(...), array_filter(is_array($rates) === true ? $rates : [$rates], is_numeric(...)));

        return array_filter($rates) === [] ? [] : array_values(array_unique([...$rates, 0.0]));
    }

    /**
     * Options of a `select` field
     *
     * @param list<float> $rates
     * @param list<mixed> $others Stored rates, which the list may no longer have
     * @return list<array<string, mixed>>
     */
    public static function options(array $rates, array $others = []): array
    {
        $others = array_map(floatval(...), array_filter($others, is_numeric(...)));

        return array_map(static fn (float $rate): array => [
            'disabled' => false,
            'icon'     => null,
            'info'     => null,
            'text'     => self::format($rate),
            'value'    => (string)$rate,
        ], array_values(array_unique([...$rates, ...$others])));
    }

    /**
     * A rate in the language of the user, such as 19 %
     */
    public static function format(float $rate): string
    {
        $formatter = new NumberFormatter(I18n::locale(), NumberFormatter::PERCENT);
        $formatter->setAttribute(NumberFormatter::MAX_FRACTION_DIGITS, 2);

        return $formatter->format($rate / 100) ?: $rate . ' %';
    }
}
