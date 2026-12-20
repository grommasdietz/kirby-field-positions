<?php

namespace GrommasDietz\Positions\Dialog;

use Kirby\Cms\Files;
use Kirby\Cms\Page;
use Kirby\Cms\Pages;
use Kirby\Cms\Site;
use Kirby\Cms\Users;
use Kirby\Panel\Collector\PagesCollector;
use Kirby\Panel\Controller\Dialog\PagePickerDialogController as KirbyPagePickerDialogController;

/**
 * Kirby's page picker without one page and the pages below it, so that
 * a group cannot become a part of itself
 */
class PagePickerDialogController extends KirbyPagePickerDialogController
{
    public function __construct(
        public Page|null $except = null,
        mixed ...$args
    ) {
        parent::__construct(...$args);
    }

    /**
     * Kirby's collector, with the page left out of every level and search
     */
    public function collector(): PagesCollector
    {
        if ($this->except === null) {
            return parent::collector();
        }

        $parent   = $this->parent();
        $navigate = $parent !== null && $parent->id() !== $this->root()->id();

        return $this->collector ??= new class (
            except: $this->except,
            limit:  $this->limit,
            page:   $this->page,
            parent: $navigate ? $parent : $this->model,
            query:  $navigate ? null : ($this->query ?? 'site.children'),
            search: $this->search,
        ) extends PagesCollector {
            public function __construct(private Page $except, mixed ...$args)
            {
                parent::__construct(...$args);
            }

            protected function collect(): Pages
            {
                return $this->parent()->children();
            }

            protected function collectByQuery(): Pages
            {
                $pages = $this->parent()->query($this->query);

                if ($pages instanceof Site || $pages instanceof Page) {
                    return $pages->children();
                }

                return $pages instanceof Pages ? $pages : new Pages([]);
            }

            protected function filter(Files|Pages|Users $models): Pages
            {
                return parent::filter($models)->filter(
                    fn (Page $page): bool => $page->is($this->except) === false && $page->isDescendantOf($this->except) === false
                );
            }
        };
    }
}
