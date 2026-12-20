<?php

use GrommasDietz\Positions\Line;
use GrommasDietz\Positions\Parts;
use GrommasDietz\Positions\Positions;
use GrommasDietz\Positions\Vat;
use Kirby\Cms\App;
use Kirby\Cms\Page;
use Kirby\Cms\Pages;
use Kirby\Exception\InvalidArgumentException;
use Kirby\Filesystem\Dir;
use Kirby\Form\Form;

// Runs the field with the plugins it is installed with for development
require dirname(__DIR__) . '/vendor/autoload.php';
$plugins = require __DIR__ . '/Support/plugins.php';
$root = sys_get_temp_dir() . '/positions-' . bin2hex(random_bytes(6));

$check = static function (bool $condition, string $message): void {
    if ($condition === false) {
        throw new RuntimeException($message);
    }
};

class PositionsTestItem extends Page
{
    public function parts(): Pages
    {
        return $this->children()->count() > 0 ? $this->children() : new Pages([$this]);
    }
}

class PositionsTestQuote extends Page
{
    public function isSent(): bool
    {
        return $this->content()->get('sent')->toBool();
    }
}

// a fresh app for each request
$boot = static function (string $user = 'admin', array $query = [], mixed $vat = null) use ($plugins, $root): App {
    $app = new App([
        'roots' => ['index' => $root, 'plugins' => $plugins, 'runtime' => $root . '/runtime'],
        'options' => ['api' => ['allowImpersonation' => true], 'rates' => ['hour' => 80, 'day' => 500], 'vat' => $vat],
        'pageModels' => ['quote' => PositionsTestQuote::class, 'ware' => PositionsTestItem::class],
        'blueprints' => [
            'pages/wares' => ['title' => 'Items'],
            'pages/ware'  => [
                'title'   => 'Item',
                'options' => ['list' => ['*' => true, 'reader' => false]],
                'fields'  => ['vat' => ['type' => 'vat', 'rates' => 'kirby.option("vat")']],
            ],
            'pages/bundle' => [
                'options' => ['list' => ['*' => true, 'reader' => false]],
                'fields'  => [
                    'parts' => [
                        'type'   => 'parts',
                        'query'  => 'kirby.page("items")',
                        'pages'  => 'page.children',
                        'lines'  => 'page.parts',
                        'source' => 'item',
                        'create' => 'ware',
                        'rates'  => 'kirby.option("rates")',
                        'fields' => [
                            'item'     => ['type' => 'hidden'],
                            'name'     => ['type' => 'text'],
                            'quantity' => ['type' => 'number'],
                            'unit'     => ['type' => 'text'],
                            'price'    => ['type' => 'price', 'rates' => 'kirby.option("rates")'],
                        ],
                    ],
                ],
            ],
            'pages/quote' => [
                'fields' => [
                    'sent'      => ['type' => 'toggle'],
                    'taxed'     => ['type' => 'toggle'],
                    'positions' => [
                        'type'     => 'positions',
                        'query'    => 'kirby.page("items")',
                        'lines'    => 'page.parts',
                        'source'   => 'item',
                        'rates'    => 'kirby.option("rates")',
                        'vat'      => 'kirby.option("vat")',
                        'vatField' => 'taxed',
                        'fixed'    => 'page.isSent',
                        'currency' => '{{ "eur".upper }}',
                        'fields'   => [
                            'item'     => ['type' => 'hidden'],
                            'level'    => ['type' => 'hidden'],
                            'group'    => ['type' => 'hidden'],
                            'name'     => ['type' => 'text'],
                            'quantity' => ['type' => 'number'],
                            'unit'     => ['type' => 'text'],
                            'price'    => ['type' => 'price', 'rates' => 'kirby.option("rates")'],
                            'vat'      => ['type' => 'vat', 'rates' => 'kirby.option("vat")'],
                        ],
                    ],
                ],
            ],
        ],
        'roles' => [['name' => 'admin'], ['name' => 'reader']],
        'request' => ['query' => $query],
        'users' => [
            ['id' => 'admin', 'email' => 'admin@example.test', 'role' => 'admin'],
            ['id' => 'reader', 'email' => 'reader@example.test', 'role' => 'reader'],
        ],
    ]);
    $app->impersonate($user);

    return $app;
};

try {
    $app   = $boot();
    $item  = static fn (Page $parent, string $slug, array $content): Page => $parent->createChild([
        'slug' => $slug, 'template' => 'ware', 'isDraft' => false, 'content' => ['title' => ucfirst($slug), 'uuid' => $slug . '-uuid', ...$content],
    ]);
    $items   = $app->site()->createChild(['slug' => 'items', 'template' => 'wares', 'isDraft' => false, 'content' => ['title' => 'Items']]);
    $package = $item($items, 'package', ['name' => 'Package']);
    $item($package, 'design', ['name' => 'Design', 'quantity' => '10', 'price' => '90.5']);
    $item($package, 'launch', ['name' => 'Launch', 'price' => '300']);
    $item($items, 'logo', ['name' => 'Logo', 'price' => '0']);

    $app->site()->createChild(['slug' => 'offer', 'template' => 'quote', 'content' => [
        'title'     => 'Offer',
        'positions' => [
            ['item' => 'page://design-uuid', 'name' => 'Design', 'quantity' => '12', 'price' => '90.5'],
            ['name' => 'Travel', 'price' => '49.99', 'quantity' => '3'],
            ['item' => 'page://launch-uuid', 'name' => 'Note'],
        ],
    ]]);

    // the field
    $field = static fn (App $app, string $id = 'offer'): mixed => Form::for($app->page($id))->fields()->get('positions');
    $props = $field($boot())->props();
    $check($props['type'] === 'positions' && $props['currency'] === 'EUR', 'The options must reach the Panel');
    $check(array_keys($props['columns']) === ['name', 'quantity', 'unit', 'price', 'amount'], 'The table must end with the amount, without the source');
    $check($props['rates'] === ['hour' => 80.0, 'day' => 500.0] && $props['fields']['price']['rates'] === $props['rates'], 'The table and its prices must know the rates');
    $check(array_key_exists('query', $props) === false && array_key_exists('lines', $props) === false, 'The queries must stay on the server');

    $request = static fn (string $route, string $ids, string $user = 'admin'): array =>
        $boot($user, ['items' => $ids])->api()->call('pages/offer/fields/positions/' . $route, 'GET');

    ['rows' => $rows, 'sources' => $sources] = $request('lines', 'page://package-uuid,page://logo-uuid');
    $check($rows === [
        ['item' => 'page://package-uuid'],
        ['item' => 'page://design-uuid', 'level' => 1],
        ['item' => 'page://launch-uuid', 'level' => 1],
        ['item' => 'page://logo-uuid'],
    ], 'A picked page must become a group of its lines, without copies of their values');
    $check($sources['page://package-uuid']['values'] === ['name' => 'Package'], 'A group must only have a name');
    $check($sources['page://design-uuid'] === [
        'path' => 'pages/items+package+design', 'changes' => false, 'values' => ['name' => 'Design', 'quantity' => '10', 'price' => '90.5'],
    ], 'Pages must come with their values and their path');
    $check($sources['page://logo-uuid']['values'] === ['name' => 'Logo', 'price' => '0'], 'A price of zero is a value');
    $check(count($request('lines', 'page://logo-uuid,page://gone-uuid')['rows']) === 1, 'Missing pages must be left out');
    $check(array_keys($request('sources', 'page://logo-uuid,page://gone-uuid')) === ['page://logo-uuid'], 'The table must be able to load the values again');
    $check(array_keys($props['sources']) === ['page://design-uuid', 'page://launch-uuid'], 'The field must bring the pages of its rows along');

    $boot()->page('offer')->version('changes')->save(['positions' => "-\n  item: page://logo-uuid"], 'default');
    $check(isset($field($boot())->props()['sources']['page://logo-uuid']), 'The field must also know the pages of unsaved rows');
    $boot()->page('offer')->version('changes')->delete('default');

    // the rows
    $positions = static fn (): Positions => Positions::of($boot()->page('offer'), 'positions');
    $submitted = static function (array $rows) use ($boot, $field): array {
        $positions = $field($boot());
        $positions->submit($rows);

        return $positions->toStoredValue();
    };
    $check($submitted([
        ['price' => 5, 'name' => 'Turned', '_id' => 'a', 'unit' => '', 'level' => '1', 'group' => false, 'item' => 'page://logo-uuid'],
        ['group' => true, 'level' => 0],
    ]) === [
        ['item' => 'page://logo-uuid', 'level' => 1, 'name' => 'Turned', 'price' => 5.0],
        ['group' => true],
    ], 'A row must only hold fields with a value, in one order');
    $check($positions()->amount() === 1086.0 + 149.97 + 300.0, 'The amount must sum up all positions, with the values of their pages');

    $boot()->page('items/package/design')->update(['price' => '1', 'name' => 'Changed']);
    $boot()->page('items/package/launch')->update(['price' => '100']);
    $check(array_column($positions()->rows(), 'name') === ['Design', 'Travel', 'Note'], 'A value of its own must stay');
    $check($positions()->amount() === 1335.97 && $positions()->rows()[2]['price'] === 100.0, 'Everything else must follow the page');

    $rows = $boot()->page('offer')->content()->get('positions')->yaml();
    $kept = $positions()->detach($rows, $boot()->page('items/package/launch'));
    $check($kept[2] == ['item' => 'page://launch-uuid', 'name' => 'Note', 'price' => '100'] && $kept[0] === $rows[0], 'A row must be able to keep the values of a page');
    $boot()->page('offer')->update(['positions' => $kept]);
    $boot()->page('items/package')->delete(true);
    $check($positions()->amount() === 1335.97, 'Such a row must survive its page');

    // rates, and headings without an amount
    $boot()->page('offer')->update(['positions' => [
        ['name' => 'Workshop', 'price' => '1000', 'quantity' => '9'],
        ['name' => 'Talk', 'level' => '1', 'unit' => 'hour', 'quantity' => '2'],
        ['name' => 'Inside', 'level' => '1', 'price' => '7'],
        ['name' => 'Course', 'level' => '2', 'unit' => 'day'],
        ['name' => 'Free', 'unit' => 'hour', 'price' => '0'],
        ['name' => 'Open', 'unit' => 'flat'],
    ]]);
    $rows = $positions()->rows();
    $check(array_column($rows, 'price') === [1000.0, 80.0, 7.0, 500.0, 0.0] && isset($rows[5]['price']) === false, 'Only an empty price with a known unit must follow the rate');
    $check($positions()->amount() === 660.0, 'A group must count with its lines only');

    $boot()->page('items/logo')->update(['price' => '9']);
    $boot()->page('offer')->update(['positions' => [['item' => 'page://logo-uuid', 'group' => true], ['name' => 'Talk', 'price' => '5']]]);
    $check($positions()->amount() === 5.0 && $positions()->rows()[0]['group'] === true, 'A picked group without lines must stay a group, whatever price its page has');
    $boot()->page('items/logo')->update(['price' => '0']);

    // fixed positions
    $boot()->page('offer')->update(['positions' => [['item' => 'page://logo-uuid'], ['unit' => 'hour']], 'sent' => 'true']);
    $check($positions()->isFixed() === true && $positions()->amount() === null, 'Fixed positions must not follow pages and rates');
    $props = $field($boot())->props();
    $check($props['rates'] === [] && $props['sources'] === [], 'Nor must the table');

    $rows = [['item' => 'page://logo-uuid', 'quantity' => 2], ['unit' => 'hour'], ['name' => 'Talk', 'unit' => 'day', 'price' => 400]];
    $boot()->page('offer')->update(['positions' => $rows]);
    $full = $positions()->rows();
    $check($full == [['item' => 'page://logo-uuid', 'quantity' => 2, 'name' => 'Logo', 'price' => 0], ['unit' => 'hour', 'price' => 80], $rows[2]], 'They must be able to take over all values');
    $boot()->page('offer')->update(['positions' => $full]);
    $check($positions()->amount() === 480.0 && $positions()->following() == $rows, 'They must be able to follow their pages and rates again');

    // VAT
    $taxed = static fn (mixed $vat = null): Page => $boot(vat: $vat)->page('offer');
    $sums  = static fn (mixed $vat = null): array => [
        ($offer = Positions::of($taxed($vat), 'positions'))->amount(), array_column($offer->vat(), 'amount', 'rate'), $offer->total(),
    ];
    $texts = static fn (array $options): array => array_map(
        static fn (array $option): string => $option['value'],
        $options
    );
    $check(Vat::of($taxed(19), 'kirby.option("vat")') === [19.0, 0.0] && Vat::of($taxed([19, 7]), 'kirby.option("vat")') === [19.0, 7.0, 0.0], 'Editors must always be able to choose 0');
    $check(Vat::of($taxed([0, 19]), 'kirby.option("vat")') === [0.0, 19.0], 'A list must be able to start with 0');
    $check(array_filter(array_map(static fn (mixed $vat): array => Vat::of($taxed($vat), 'kirby.option("vat")'), [null, 0, [], [0], false, 'none'])) === [], 'Without a rate above 0 there must be no VAT');

    $rows = [
        ['name' => 'Work', 'vat' => '7'],
        ['name' => 'Hours', 'level' => 1, 'unit' => 'hour', 'quantity' => '1.5'],
        ['name' => 'Book', 'level' => 1, 'price' => '10.5', 'vat' => '7'],
        ['name' => 'Postage', 'price' => '3', 'vat' => '0'],
        ['name' => 'Small', 'price' => '0.02', 'quantity' => '1'],
        ['name' => 'Open'],
    ];
    $boot()->page('offer')->update(['sent' => 'false', 'taxed' => 'true', 'positions' => $rows]);
    $check($sums() === [133.52, [], 133.52], 'By default, the total must be the plain sum, whatever the rows say');
    $check($sums([19, 7]) === [133.52, [19 => 22.8, 7 => 0.74], 157.06], 'The VAT must come from the sum of each rate, without headings');
    $check($sums([7, 19])[1] === [7 => 9.14], 'The first rate must apply to rows without one');

    $boot()->page('offer')->update(['taxed' => 'false']);
    $check($sums([19, 7]) === [133.52, [], 133.52] && array_column(Positions::of($taxed([19, 7]), 'positions')->rows(), 'vat') === [], 'A field must be able to turn the VAT off, also for rows with a rate of their own');
    $boot()->page('offer')->update(['taxed' => 'true']);

    $vat = static fn (mixed $vat = null): mixed => Form::for($taxed($vat))->fields()->get('positions');
    $check($vat()->fields()['vat']['hidden'] === true && isset($vat()->columns()['vat']) === false, 'Without VAT, the table must have no column for it');
    $check($vat(19)->fields()['vat']['hidden'] === false && $vat(19)->props()['vat'] === [19.0, 0.0] && $vat(19)->props()['vatField'] === 'taxed', 'The table must know the rates and the field that turns them on');
    $check($texts($vat([19, 16])->fields()['vat']['options']) === ['19', '16', '0', '7'], 'A stored rate must stay an option when the config no longer has it');

    $boot()->page('offer')->update(['positions' => Positions::of($taxed([19, 7]), 'positions')->rows()]);
    $check(array_column($boot()->page('offer')->content()->get('positions')->yaml(), 'vat', 'name') == ['Hours' => 19, 'Book' => 7, 'Postage' => 0, 'Small' => 19, 'Open' => 19], 'Positions must be able to take over their VAT, except for headings');
    $check(Positions::of($taxed([19, 7]), 'positions')->following() == [['name' => 'Work'], ...array_slice($rows, 1)], 'They must be able to follow the first rate again');
    $boot()->page('offer')->update(['sent' => 'true']);
    $check($sums()[1] === [19 => 22.8, 7 => 0.74] && $sums(16)[2] === 157.06, 'Fixed positions must keep their VAT, also without one in the config');
    $check($vat()->fields()['vat']['hidden'] === false && $vat()->props()['vat'] === [], 'Their table must still show it');

    $check($sums()[0] === 133.52 && Line::total('1.15', '1.5') === 1.73 && Line::round(-0.475) === -0.48, 'Half a cent must be rounded up, in every version of PHP');

    $rate = static fn (string $value, mixed $vat): mixed => Form::for($boot(vat: $vat)->page('items/logo'))->fill(['vat' => $value])->fields()->get('vat');
    $check($rate('', null)->isHidden() === true, 'Without VAT, its field must be hidden');
    $check($texts($rate('', [19, 7])->options()) === ['19', '7', '0'] && str_starts_with((string)$rate('', [19, 7])->placeholder(), '19'), 'An empty field must stand for the first rate');
    $check($rate('16', [19, 7])->isValid() === true && $rate('0', 19)->isValid() === true && $rate('-1', 19)->isValid() === false && $rate('high', 19)->isValid() === false, 'A rate must lie between 0 and 100, also one from before');

    try {
        Positions::of($boot()->page('items'), 'positions');
        $check(false, 'A blueprint without the field must fail');
    } catch (InvalidArgumentException) {
    }

    // parts of a group
    $app    = $boot();
    $items  = $app->page('items');
    $bundle = $items->createChild(['slug' => 'bundle', 'template' => 'bundle', 'isDraft' => false, 'content' => ['title' => 'Bundle', 'uuid' => 'bundle-uuid']]);
    $item($bundle, 'own', ['name' => 'Own', 'price' => '10', 'quantity' => '2'])->changeStatus('listed');
    $app->page('items/logo')->changeStatus('listed');
    $set = $item($items, 'set', [])->changeStatus('listed');
    $item($set, 'one', ['name' => 'One', 'unit' => 'hour']);
    $item($set, 'two', ['name' => 'Two', 'price' => '2'])->version('changes')->save(['name' => 'Second'], 'default');

    $names = static fn (): array => array_map(static fn (Line $line): string|null => $line->value('name'), Parts::of($boot()->page('items/bundle'), 'parts'));
    $check($names() === ['Own'], 'The pages of the query must always be parts');

    $submit = static function (array $rows) use ($boot): void {
        $page = $boot()->page('items/bundle');
        $form = Form::for($page);
        $form->submit(['parts' => $rows]);
        $page->update($form->toStoredValues());
    };
    $stored = static fn (): array => $boot()->page('items/bundle')->content()->get('parts')->yaml();
    $submit([
        ['item' => 'page://logo-uuid', 'quantity' => 3, 'price' => 5],
        ['item' => 'page://own-uuid', 'name' => '', '_id' => 'page://own-uuid'],
        ['item' => 'page://gone-uuid', 'quantity' => 1],
    ]);
    $check($stored() == [['item' => 'page://logo-uuid', 'quantity' => 3, 'price' => 5]], 'Deleted pages and what the table shows anyway must not be stored');
    $bundle->createChild(['slug' => 'late', 'template' => 'ware', 'isDraft' => false, 'content' => ['uuid' => 'late-uuid']])->changeStatus('listed');
    $submit([['item' => 'page://own-uuid']]);
    $check($stored() === [], 'A later page must not turn the usual order into one of the editors');
    $boot()->page('items/bundle/late')->delete();
    $submit([['item' => 'page://own-uuid'], ['item' => 'page://logo-uuid', 'quantity' => 3, 'price' => 5]]);
    $check($names() === ['Own', 'Logo'], 'The order of the editors must stay');
    $submit([['item' => 'page://logo-uuid', 'quantity' => 3, 'price' => 5]]);

    $lines = Parts::of($boot()->page('items/bundle'), 'parts');
    $check(array_map(static fn (Line $line): float|null => $line->amount(), $lines) === [15.0, 20.0], 'A value of the row must replace the one of its page');
    $check(Line::sum($lines) === 35.0, 'The sum must use the values of the rows');

    $lines = Line::group(new Line($bundle), [$lines[0], ...Line::of($boot()->page('items/set'), 'page.parts')]);
    $check(array_map(static fn (Line $line): int => $line->level(), $lines) === [0, 1, 1, 2, 2], 'A group inside a group must lie one level deeper');
    $check(Line::sum($lines) === 17.0 && Line::sum($lines, ['hour' => 80.0]) === 97.0, 'A line without a price must use the rate for its unit');
    $check(Line::group(new Line($bundle), []) === [], 'A group without lines must be left out');

    $parts = static fn (string $ids = '', string $user = 'admin'): array =>
        $boot($user, ['items' => $ids])->api()->call('pages/items+bundle/fields/parts/sources', 'GET');
    $sources = $parts('page://set-uuid,page://logo-uuid,page://gone-uuid');
    $check(array_keys($sources) === ['page://own-uuid', 'page://set-uuid', 'page://logo-uuid'], 'The pages of the query must come first');
    ['page://own-uuid' => $own, 'page://set-uuid' => $set, 'page://logo-uuid' => $logo] = $sources;
    $check($own['own'] === true && $own['values'] === ['name' => 'Own', 'quantity' => '2', 'price' => '10'], 'A page must come with its values');
    $check($set['group'] === true && $set['own'] === false, 'A page with other lines must be a group');
    $check($set['lines'][1] === [
        'path' => 'pages/items+set+two', 'changes' => true, 'values' => ['name' => 'Two', 'price' => '2'], 'level' => 1,
    ], 'A group must come with what it contains, and whether it has unsaved changes');
    $check($logo['group'] === false && $logo['lines'] === [] && $logo['path'] === 'pages/items+logo' && $logo['changes'] === false, 'A picked page must come with its path');

    $group = static fn (): mixed => Form::for($boot()->page('items/bundle'))->fields()->get('parts');
    $check($group()->props()['create'] === true && $group()->hasPageBlueprint('ware') === true && $group()->hasPageBlueprint('wares') === false, 'Editors must be able to add subpages with the given blueprints');
    $check(array_column($group()->dialogs()['create']()->blueprints(), 'name') === ['ware'], 'The dialog must create subpages');

    $dialog = $group()->dialogs()['picker']()->props();
    $check(array_map(basename(...), array_column($dialog['items'], 'id')) === ['logo', 'set'], 'A group must not offer itself');

    $boot()->page('items/logo')->changeStatus('unlisted');
    $check($names() === ['Own'] && array_keys($parts('page://logo-uuid')) === ['page://own-uuid'], 'An unlisted page must not be a part');
    $submit([['item' => 'page://logo-uuid', 'quantity' => 3, 'price' => 5]]);
    $check($stored() == [['item' => 'page://logo-uuid', 'quantity' => 3, 'price' => 5]], 'Its row must stay for when it comes back');

    // permissions
    $boot()->page('items/logo')->changeStatus('listed');
    $check($request('lines', 'page://logo-uuid', 'reader') === ['rows' => [], 'sources' => []], 'Pages the user must not list must stay hidden');
} finally {
    Dir::remove($root);
}

echo "Positions: picked lines, values of pages, groups, amounts, rates, fixed positions, VAT, parts and permissions passed.\n";
