<?php

namespace GrommasDietz\Positions;

use Kirby\Cms\ModelWithContent;

/**
 * Prices for one unit, such as an hour or a day
 *
 * A rate is the price of every line with this unit that has none of its
 * own.
 */
final class Rates
{
    /**
     * The rates that a query returns for a model, keyed by unit
     *
     * @return array<string, float>
     */
    public static function of(ModelWithContent $model, string|null $query): array
    {
        $rates = $query !== null ? $model->query($query) : null;

        return array_map(floatval(...), array_filter(is_array($rates) === true ? $rates : [], is_numeric(...)));
    }
}
