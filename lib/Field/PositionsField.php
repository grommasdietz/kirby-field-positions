<?php

namespace GrommasDietz\Positions\Field;

use GrommasDietz\Open\Field\OpensModels;
use GrommasDietz\PagePickerStatus\Dialog\PagePickerDialogController as StatusPagePickerDialogController;
use GrommasDietz\Positions\Dialog\PagePickerDialogController as ExceptPagePickerDialogController;
use GrommasDietz\Positions\Line;
use GrommasDietz\Positions\Rates;
use GrommasDietz\Positions\Vat;
use Kirby\Cms\Language;
use Kirby\Cms\Page;
use Kirby\Data\Yaml;
use Kirby\Form\Field\StructureField;
use Kirby\Panel\Controller\Dialog\PagePickerDialogController;
use Kirby\Reflection\Attributes\Prop;
use Kirby\Toolkit\Str;

/**
 * A `structure` field for the positions of a document
 *
 * Editors add positions by hand or pick source pages, such as products.
 * A picked position shows the values of its page until it has its own.
 */
class PositionsField extends StructureField
{
    use OpensModels;

    /**
     * Currency of the prices and amounts, as an ISO 4217 code
     */
    #[Prop]
    protected string $currency = 'EUR';

    /**
     * Query that returns `true` once the positions
     * no longer follow their pages and the rates
     */
    #[Prop(export: false)]
    protected string|null $fixed = null;

    /**
     * Info text for the pages in the picker
     */
    #[Prop(export: false)]
    protected string|null $info = null;

    /**
     * Query for the pages or lines that become positions when the
     * editor picks a page. Without it, the picked page is the position.
     */
    #[Prop(export: false)]
    protected string|null $lines = null;

    /**
     * Query for the pages to pick from
     */
    #[Prop(export: false)]
    protected string|null $query = null;

    /**
     * Whether the picker can open the subpages of a page, as in
     * Kirby's `pagepicker` field
     */
    #[Prop(export: false)]
    protected bool $subpages = true;

    /**
     * Only offers pages of this status in the picker, on every
     * level, as the option of kirby-pagepicker-status. Without
     * that plugin, it has no effect.
     */
    #[Prop(export: false)]
    protected string|null $status = null;

    /**
     * Query for the prices by unit of positions without one
     */
    #[Prop]
    protected string|null $rates = null;

    /**
     * Name of the field that stores where a position comes from
     */
    #[Prop]
    protected string $source = 'source';

    /**
     * Query for the rates of the VAT, the first one is the usual one
     */
    #[Prop]
    protected string|null $vat = null;

    /**
     * Name of a `toggle` field in the same form that turns the VAT on
     */
    #[Prop]
    protected string|null $vatField = null;

    public function api(): array
    {
        $field = $this;

        return [
            [
                'pattern' => 'lines',
                'action'  => fn (): array => $field->pick($field->requested()),
            ],
            [
                'pattern' => 'sources',
                'action'  => fn (): array => $field->sources($field->requested()),
            ],
        ];
    }

    public function columns(): array
    {
        return [
            ...parent::columns(),
            'amount' => [
                'align'  => 'right',
                'label'  => $this->i18n('grommasdietz.field-positions.amount'),
                'mobile' => true,
                'width'  => '15ch',
            ],
        ];
    }

    public function currency(): string
    {
        return $this->stringTemplate($this->currency) ?: 'EUR';
    }

    public function dialogs(): array
    {
        return [
            'picker' => fn (): PagePickerDialogController => $this->pickerDialog(),
        ];
    }

    /**
     * The field `vat` only shows where there can be VAT. The table
     * hides it as well while the field that turns it on is off.
     */
    public function fields(): array
    {
        $fields = parent::fields();

        if (isset($fields['vat']) === true) {
            $fields['vat']['hidden']  = $this->hasVat() === false;
            $fields['vat']['options'] = Vat::options($this->vat(), array_column($this->value, 'vat'));
        }

        return $fields;
    }

    /**
     * Fixed positions hold their VAT, whatever the query says by now
     */
    public function hasVat(): bool
    {
        return $this->isFixed() === true ? array_column($this->value, 'vat') !== [] : $this->vat() !== [];
    }

    public function isFixed(): bool
    {
        return $this->fixed !== null && $this->model()->query($this->fixed) === true;
    }

    /**
     * The rows for picked pages. They only hold what differs from
     * their page, such as a quantity that a group has changed.
     *
     * @param list<string> $ids
     * @return array{rows: list<array<string, mixed>>, sources: array<string, array<string, mixed>>}
     */
    public function pick(array $ids): array
    {
        $lines = [];

        foreach ($this->find($ids) as $page) {
            $lines = [...$lines, ...$this->listable(Line::of($page, $this->lines))];
        }

        return [
            'rows' => array_map(
                fn (Line $line): array => $this->row([...$line->own, strtolower($this->source) => $line->id()]),
                $lines
            ),
            'sources' => $this->sources(array_map(static fn (Line $line): string => (string)$line->id(), $lines)),
        ];
    }

    /**
     * The form holds the saved rows. The table shows
     * the unsaved ones, so their pages come along as well.
     */
    public function props(): array
    {
        $language = Language::ensure($this->translate() === true ? 'current' : 'default');
        $changes  = $this->model()->version('changes')->read($language)[$this->name()] ?? null;
        $rows     = [...$this->value, ...Yaml::decode($changes)];

        return [
            ...parent::props(),
            'sources' => $this->sources(array_column($rows, strtolower($this->source))),
        ];
    }

    /**
     * @return array<string, float>
     */
    public function rates(): array
    {
        return $this->isFixed() === true ? [] : Rates::of($this->model(), $this->rates);
    }

    /**
     * @return list<string>
     */
    public function requested(): array
    {
        return Str::split((string)$this->kirby()->request()->get('items', ''));
    }

    /**
     * What the table shows of the pages behind its rows, by their ID
     *
     * @param list<string> $ids
     * @return array<string, array<string, mixed>>
     */
    public function sources(array $ids): array
    {
        $sources = [];

        foreach ($this->isFixed() === false ? $this->find($ids) : [] as $page) {
            $line = new Line($page);

            $sources[(string)$line->id()] = $this->describe($line);
        }

        return $sources;
    }

    /**
     * Rows only hold fields with a value, in one order. The table sends
     * them the same way. So a row that was moved and then moved back
     * equals the saved one, and the Panel sees no change.
     */
    public function toFormValue(): array
    {
        return array_map($this->row(...), parent::toFormValue());
    }

    public function toStoredValue(): array
    {
        return array_map($this->row(...), parent::toStoredValue());
    }

    /**
     * @return list<float>
     */
    public function vat(): array
    {
        return $this->isFixed() === true ? [] : Vat::of($this->model(), $this->vat);
    }

    public function vatField(): string|null
    {
        return $this->vatField !== null ? strtolower($this->vatField) : null;
    }

    /**
     * @return array{path: string, changes: bool, values: array<string, string>}
     */
    protected function describe(Line $line): array
    {
        return [
            'path'    => (string)$line->page?->panel()->path(),
            'changes' => $line->page?->version('changes')->exists('*') === true,
            'values'  => $line->values($this->valueFields()),
        ];
    }

    /**
     * Never discloses a page that the current user must not list
     *
     * @param list<mixed> $ids
     * @return list<Page>
     */
    protected function find(array $ids): array
    {
        $pages = array_map(
            fn (mixed $id): Page|null => is_string($id) === true && $id !== '' ? $this->kirby()->page($id) : null,
            $ids
        );

        return array_values(array_filter($pages, static fn (Page|null $page): bool => $page?->isListable() === true));
    }

    /**
     * Lines of pages that the user may list
     *
     * @param list<Line> $lines
     * @return list<Line>
     */
    protected function listable(array $lines): array
    {
        return array_values(array_filter(
            $lines,
            static fn (Line $line): bool => $line->page?->isListable() === true
        ));
    }

    /**
     * Kirby's page picker or, for a `status`, the one of
     * kirby-pagepicker-status. `except` leaves out a page
     * with all pages below it.
     */
    protected function pickerDialog(Page|null $except = null): PagePickerDialogController
    {
        $args = [
            'model'    => $this->model(),
            'info'     => $this->info,
            'query'    => $this->query,
            'subpages' => $this->subpages,
        ];

        if ($this->status !== null && class_exists(StatusPagePickerDialogController::class) === true) {
            return new StatusPagePickerDialogController(...[...$args, 'status' => $this->status, 'except' => $except]);
        }

        if ($except !== null) {
            return new ExceptPagePickerDialogController(...[...$args, 'except' => $except]);
        }

        return new PagePickerDialogController(...$args);
    }

    /**
     * A row in its shortest form, see `toFormValue()`
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    protected function row(array $row): array
    {
        $row['level'] = (int)($row['level'] ?? 0) ?: null;
        $short        = [];

        foreach ([strtolower($this->source), 'level', 'group', ...$this->valueFields()] as $name) {
            if (in_array($row[$name] ?? null, [null, '', false], true) === false) {
                $short[$name] = $row[$name];
            }
        }

        return $short;
    }

    /**
     * Names of the fields that take a value from a page
     *
     * @return list<string>
     */
    protected function valueFields(): array
    {
        return array_values(array_diff(
            array_keys($this->fields()),
            [strtolower($this->source), 'level', 'group']
        ));
    }
}
