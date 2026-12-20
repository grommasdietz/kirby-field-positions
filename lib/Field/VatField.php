<?php

namespace GrommasDietz\Positions\Field;

use GrommasDietz\Positions\Vat;
use Kirby\Exception\InvalidArgumentException;
use Kirby\Form\Field\SelectField;
use Kirby\Reflection\Attributes\Prop;

/**
 * A `select` field for the rate of the value added tax
 *
 * Its options are the rates of the query and 0. The placeholder is the
 * first rate, an empty field stands for it. Without rates it is hidden.
 */
class VatField extends SelectField
{
    /**
     * Query for the rates in percent
     */
    #[Prop(export: false)]
    protected string|null $rates = null;

    public function isHidden(): bool
    {
        return $this->rates() === [];
    }

    /**
     * Also has the value of the field, if it is no longer one of the rates
     */
    public function options(): array
    {
        return Vat::options($this->rates(), [$this->value]);
    }

    public function placeholder(): string|null
    {
        $rates = $this->rates();

        return $rates !== [] ? Vat::format($rates[0]) : null;
    }

    /**
     * @return list<float>
     */
    public function rates(): array
    {
        return Vat::of($this->model(), $this->rates);
    }

    /**
     * Keeps a rate that the config no longer has
     */
    protected function validations(): array
    {
        return [
            // Kirby binds it to the field, so it cannot be static
            'vat' => function (mixed $value): void {
                if ($value !== '' && (is_numeric($value) === false || $value < 0 || $value > 100)) {
                    throw new InvalidArgumentException(key: 'validation.option');
                }
            },
        ];
    }
}
