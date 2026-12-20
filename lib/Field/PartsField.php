<?php

namespace GrommasDietz\Positions\Field;

use GrommasDietz\Open\Dialog\PageCreateDialogController;
use GrommasDietz\Positions\Line;
use GrommasDietz\Positions\Dialog\PagePickerDialogController;
use GrommasDietz\Positions\Parts;
use Kirby\Cms\Page;
use Kirby\Form\Interface\ProvidesAcceptedPageBlueprints;
use Kirby\Reflection\Attributes\Prop;

/**
 * A `positions` field for the parts of a group, such as a package
 *
 * The pages of the query `pages` are always part of it, editors pick
 * others. A value in a row replaces the one of its page, only here.
 */
class PartsField extends PositionsField implements ProvidesAcceptedPageBlueprints
{
    /**
     * Query for the pages that are always
     * part of it, such as the subpages
     */
    #[Prop(export: false)]
    protected string|null $pages = null;

    /**
     * Blueprints of the subpages that editors can add
     *
     * @var list<string>|string
     */
    #[Prop(export: false)]
    protected array|string $create = [];

    /**
     * @return list<string>
     */
    public function acceptedPageBlueprints(): array
    {
        return array_values((array)$this->create);
    }

    public function dialogs(): array
    {
        $model = $this->model();

        return [
            'picker' => fn () => new PagePickerDialogController(
                except:   $model instanceof Page ? $model : null,
                model:    $model,
                info:     $this->info,
                query:    $this->query,
                subpages: $this->subpages,
            ),
            'create' => fn () => new PageCreateDialogController(
                parent:     $model instanceof Page ? $model : null,
                blueprints: $this->acceptedPageBlueprints()
            ),
        ];
    }

    public function hasPageBlueprint(string|null $blueprint = null): bool
    {
        $blueprints = $this->acceptedPageBlueprints();

        return $blueprint !== null ? in_array($blueprint, $blueprints, true) : $blueprints !== [];
    }

    public function props(): array
    {
        return [
            ...parent::props(),
            'create' => $this->hasPageBlueprint(),
        ];
    }

    /**
     * The pages that are always part of it come first. A page with other
     * lines than itself is a group of its own and comes with those lines.
     *
     * @return array<string, array{path: string, changes: bool, values: array<string, string>, own: bool, group: bool, lines: list<array{path: string, changes: bool, values: array<string, string>, level: int}>}>
     */
    public function sources(array $ids): array
    {
        $own     = $this->ownPages();
        $sources = [];

        foreach ([...$own, ...$this->find($ids)] as $page) {
            $id    = (string)(new Line($page))->id();
            $lines = Line::inside($page, $this->lines);
            $group = Line::isSingle($page, $lines) === false;

            $sources[$id] ??= [
                ...$this->describe(new Line($page)),
                'own'   => in_array($page, $own, true),
                'group' => $group,
                'lines' => array_map(
                    fn (Line $line): array => [...$this->describe($line), 'level' => $line->level() + 1],
                    $group === true ? $this->listable($lines) : []
                ),
            ];
        }

        return $sources;
    }

    public function toFormValue(): array
    {
        return $this->shorten(parent::toFormValue());
    }

    public function toStoredValue(): array
    {
        return $this->shorten(parent::toStoredValue());
    }

    /**
     * Only listed pages are shown
     */
    protected function find(array $ids): array
    {
        return array_values(array_filter(parent::find($ids), static fn (Page $page): bool => $page->isListed()));
    }

    /**
     * @return list<Page>
     */
    private function ownPages(): array
    {
        return Parts::own($this->model(), $this->pages)->filterBy('isListable', true)->values();
    }

    /**
     * Leaves out what the table shows without a row: its own pages at the
     * end, as long as they have their usual order and no values. Rows of
     * archived pages come last, as they are not shown. Those of deleted
     * pages are dropped. The table sends its rows the same way.
     *
     * @param list<array<string, mixed>> $rows
     * @return list<array<string, mixed>>
     */
    private function shorten(array $rows): array
    {
        $source = strtolower($this->source);
        $own    = array_map(static fn (Page $page): string => (string)(new Line($page))->id(), $this->ownPages());
        $shown  = [];
        $hidden = [];

        foreach ($rows as $row) {
            $id = $row[$source] ?? '';

            if ($this->find([$id]) !== []) {
                $shown[] = $row;
            } elseif ($id !== '' && $this->kirby()->page($id) !== null) {
                $hidden[] = $row;
            }
        }

        // what the table shows after these rows, without rows for it
        $usual = static fn (array $first): array => array_map(
            static fn (string $id): array => [$source => $id],
            array_values(array_diff($own, array_column($first, $source)))
        );
        $rest = $usual($shown);
        $end  = count($shown);

        while ($end > 0 && [...array_slice($shown, $end - 1), ...$rest] === $usual(array_slice($shown, 0, $end - 1))) {
            $end--;
        }

        return [...array_slice($shown, 0, $end), ...$hidden];
    }
}
