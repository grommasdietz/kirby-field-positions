<?php

use GrommasDietz\Positions\Field\PartsField;
use GrommasDietz\Positions\Field\PositionsField;
use GrommasDietz\Positions\Field\PriceField;
use GrommasDietz\Positions\Field\VatField;
use Kirby\Cms\App;

load([
    'GrommasDietz\\Positions\\Field\\PartsField'     => 'src/Field/PartsField.php',
    'GrommasDietz\\Positions\\Field\\PositionsField' => 'src/Field/PositionsField.php',
    'GrommasDietz\\Positions\\Field\\PriceField'     => 'src/Field/PriceField.php',
    'GrommasDietz\\Positions\\Field\\VatField'       => 'src/Field/VatField.php',
    'GrommasDietz\\Positions\\Line'                  => 'src/Line.php',
    'GrommasDietz\\Positions\\Parts'                 => 'src/Parts.php',
    'GrommasDietz\\Positions\\Positions'             => 'src/Positions.php',
    'GrommasDietz\\Positions\\Rates'                 => 'src/Rates.php',
    'GrommasDietz\\Positions\\Vat'                   => 'src/Vat.php',
], __DIR__);

App::plugin(
    name: 'grommasdietz/positions',
    extends: [
        'fields' => [
            'parts'     => PartsField::class,
            'positions' => PositionsField::class,
            'price'     => PriceField::class,
            'vat'       => VatField::class,
        ],
        'translations' => [
            'de' => require __DIR__ . '/translations/de.php',
            'en' => require __DIR__ . '/translations/en.php',
        ],
    ]
);
