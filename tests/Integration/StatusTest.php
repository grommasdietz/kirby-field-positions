<?php

declare(strict_types = 1);

namespace GrommasDietz\Positions\Tests\Integration;

use GrommasDietz\PagePickerStatus\Dialog\PagePickerDialogController as StatusPagePickerDialogController;
use GrommasDietz\Positions\Dialog\PagePickerDialogController as ExceptPagePickerDialogController;
use GrommasDietz\Positions\Tests\TestCase;
use Kirby\Form\Form;
use Kirby\Panel\Controller\Dialog\PagePickerDialogController;

/**
 * `status` with kirby-pagepicker-status, a development dependency
 */
final class StatusTest extends TestCase
{
    public function testWithoutStatusThePickerStaysKirbys(): void
    {
        $this->assertSame(PagePickerDialogController::class, $this->dialog('quote', 'positions', status: null)::class);
        $this->assertSame(ExceptPagePickerDialogController::class, $this->dialog('wares/set', 'parts', status: null)::class);
    }

    public function testPositionsOfferPagesOfTheStatusOnEveryLevel(): void
    {
        $dialog = $this->dialog('quote', 'positions');

        $this->assertInstanceOf(StatusPagePickerDialogController::class, $dialog);
        $this->assertSame(['logo', 'set'], $this->ids($dialog));
        $this->assertSame([false, true], array_column($dialog->props()['items'], 'hasChildren'));
        $this->assertSame(['one'], $this->ids($this->dialog('quote', 'positions', ['parent' => 'wares/set'])));
    }

    public function testTheSearchGoesThroughAllLevelsOfTheStatus(): void
    {
        $this->assertSame(['one'], $this->ids($this->dialog('quote', 'positions', ['search' => 'one'])));
        $this->assertSame([], $this->ids($this->dialog('quote', 'positions', ['search' => 'inner'])));
    }

    public function testPartsLeaveOutTheirGroup(): void
    {
        $dialog = $this->dialog('wares/set', 'parts');

        $this->assertInstanceOf(StatusPagePickerDialogController::class, $dialog);
        $this->assertSame(['logo'], $this->ids($dialog));
        $this->assertSame([], $this->ids($this->dialog('wares/set', 'parts', ['search' => 'one'])));
    }

    /**
     * The picker of a field, for one request of the Panel
     *
     * @param array<string, string> $query
     */
    private function dialog(string $page, string $field, array $query = [], string|null $status = 'listed'): PagePickerDialogController
    {
        $options = [
            'query'  => 'kirby.page("wares")',
            'status' => $status,
            'source' => 'ware',
            'fields' => [
                'ware' => ['type' => 'hidden'],
                'name' => ['type' => 'text'],
            ],
        ];

        $ware = static fn (string $slug, int|null $num, array $children = []): array => [
            'slug'     => $slug,
            'num'      => $num,
            'template' => 'ware',
            'content'  => ['title' => ucfirst($slug)],
            'children' => $children,
        ];

        $kirby = $this->bootKirby(
            [
                'blueprints' => [
                    // only holds the wares and cannot be opened itself
                    'pages/wares' => ['title' => 'Wares', 'options' => ['access' => false]],
                    'pages/ware'  => ['title' => 'Ware', 'fields' => ['parts' => ['type' => 'parts', 'pages' => 'page.children', ...$options]]],
                    'pages/quote' => ['title' => 'Quote', 'fields' => ['positions' => ['type' => 'positions', ...$options]]],
                ],
                'site' => [
                    'children' => [
                        ['slug' => 'quote', 'num' => 1, 'template' => 'quote'],
                        ['slug' => 'wares', 'template' => 'wares', 'children' => [
                            $ware('logo', 1),
                            $ware('set', 2, [$ware('one', 1), $ware('old', null)]),
                            $ware('gone', null, [$ware('inner', 1)]),
                        ]],
                    ],
                ],
                'request' => ['query' => $query],
            ],
            ['kirby-pagepicker-status' => dirname(__DIR__, 2) . '/site/plugins/kirby-pagepicker-status']
        );
        $kirby->impersonate('kirby');

        $model = $kirby->page($page);
        $this->assertNotNull($model);

        return Form::for($model)->fields()->get($field)->dialogs()['picker']();
    }

    /**
     * @return list<string>
     */
    private function ids(PagePickerDialogController $dialog): array
    {
        return array_map(basename(...), array_column($dialog->props()['items'], 'id'));
    }
}
