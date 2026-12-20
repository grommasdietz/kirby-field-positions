<?php

namespace GrommasDietz\Positions;

use Kirby\Cms\ModelWithContent;
use Kirby\Cms\Pages;
use Kirby\Exception\InvalidArgumentException;

/**
 * The parts in a `parts` field of a page, such as a group of products
 *
 * The field holds the order, the picked pages and values that only
 * apply here. Everything else comes from the pages of the parts.
 */
final class Parts
{
    /**
     * All listed parts in the order of the editors. Pages of the query
     * `pages` that the field does not hold yet come last.
     *
     * @return list<Line>
     *
     * @throws InvalidArgumentException If the blueprint of the model has no such field
     */
    public static function of(ModelWithContent $model, string $field): array
    {
        $definition = $model->blueprint()->field($field);

        if (($definition['type'] ?? null) !== 'parts') {
            throw new InvalidArgumentException(
                message: sprintf('The blueprint "%s" has no parts field "%s"', $model->blueprint()->name(), $field)
            );
        }

        $source = strtolower($definition['source'] ?? 'source');
        $lines  = [];

        foreach ($model->content('default')->get($field)->yaml() as $row) {
            $part = $model->kirby()->page((string)($row[$source] ?? ''));

            if ($part?->isListed() === true && $part->is($model) === false) {
                $lines[$part->id()] ??= new Line($part, $row);
            }
        }

        foreach (self::own($model, $definition['pages'] ?? null) as $part) {
            $lines[$part->id()] ??= new Line($part);
        }

        return array_values($lines);
    }

    /**
     * Listed pages that are always part of the model
     */
    public static function own(ModelWithContent $model, string|null $query): Pages
    {
        $pages = $query !== null ? $model->query($query) : null;

        return $pages instanceof Pages ? $pages->listed() : new Pages([]);
    }
}
