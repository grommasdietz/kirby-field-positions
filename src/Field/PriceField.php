<?php

namespace GrommasDietz\Positions\Field;

use GrommasDietz\Positions\Rates;
use Kirby\Form\Field\NumberField;
use Kirby\Reflection\Attributes\Prop;

/**
 * A `number` field for the price of one unit
 *
 * Its placeholder is the rate for the unit that the field
 * next to it holds. An empty price stands for this rate.
 */
class PriceField extends NumberField
{
    /**
     * Query for the rates, keyed by unit
     */
    #[Prop]
    protected string|null $rates = null;

    /**
     * Name of the field with the unit
     */
    #[Prop]
    protected string $unit = 'unit';

    /**
     * @return array<string, float>
     */
    public function rates(): array
    {
        return Rates::of($this->model(), $this->rates);
    }
}
