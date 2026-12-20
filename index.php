<?php

use GrommasDietz\Positions\Field\PartsField;
use GrommasDietz\Positions\Field\PositionsField;
use GrommasDietz\Positions\Field\PriceField;
use GrommasDietz\Positions\Field\VatField;
use Kirby\Cms\App;

// Composer installations and the development playground already autoload the plugin and
// its dependencies. Only a manual installation loads the plugin's own vendor folder, so the development
// packages of a checkout never replace the site's.
if (!class_exists(\GrommasDietz\Positions\Field\PartsField::class)) {
    $autoload = __DIR__ . '/vendor/autoload.php';

    if (is_file($autoload)) {
        require_once $autoload;
    } else {
        spl_autoload_register(static function (string $class): void {
            $prefix = 'GrommasDietz\\Positions\\';

            if (!str_starts_with($class, $prefix)) {
                return;
            }

            $relative = substr($class, strlen($prefix));
            $file = __DIR__ . '/lib/' . str_replace('\\', '/', $relative) . '.php';

            if (is_file($file)) {
                require_once $file;
            }
        });
    }
}

App::plugin(
    name: 'grommasdietz/field-positions',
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
