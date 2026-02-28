(function($) {
    'use strict';

    function normalizePathFromUrl(url) {
        var raw = (url || '').trim();

        if (raw.indexOf('#/') === 0) {
            raw = raw.substring(1);
        }

        if (raw.charAt(0) === '/' && raw.indexOf('://') === -1) {
            return raw.replace(/\/+$/, '') || '/';
        }

        var parser = document.createElement('a');
        parser.href = raw;

        var hashPath = (parser.hash || '').replace(/^#/, '');
        if (hashPath.indexOf('/') === 0) {
            return hashPath.replace(/\/+$/, '') || '/';
        }

        var path = (parser.pathname || '/').replace(/\/+$/, '');
        return path || '/';
    }

    function getCurrentNavigationPath() {
        var hashPath = (window.location.hash || '').replace(/^#/, '');
        if (hashPath.indexOf('/') === 0) {
            return hashPath.replace(/\/+$/, '') || '/';
        }

        return normalizePathFromUrl(window.location.href);
    }

    function configureToastr() {
        if (typeof toastr === 'undefined') {
            return;
        }

        toastr.options = $.extend({}, toastr.options, {
            closeButton: true,
            newestOnTop: true,
            progressBar: true,
            preventDuplicates: true,
            timeOut: 4500,
            extendedTimeOut: 1200,
            showDuration: 180,
            hideDuration: 180,
            showMethod: 'fadeIn',
            hideMethod: 'fadeOut',
            positionClass: 'toast-top-right'
        });
    }

    function promoteDjangoAlertsAsToasts() {
        if (typeof toastr === 'undefined') {
            return;
        }

        $('.messages .alert').each(function() {
            var $alert = $(this);

            if ($alert.data('toast-promoted')) {
                return;
            }

            $alert.data('toast-promoted', true);
            var text = $.trim($alert.text());

            if (!text) {
                return;
            }

            if ($alert.hasClass('alert-danger')) {
                toastr.error(text);
            } else if ($alert.hasClass('alert-warning')) {
                toastr.warning(text);
            } else if ($alert.hasClass('alert-success')) {
                toastr.success(text);
            } else {
                toastr.info(text);
            }
        });
    }

    function markCurrentSidebarLink() {
        var normalizedPath = getCurrentNavigationPath();

        $('#accordion-sidebar li').removeClass('active');
        $('#accordion-sidebar a').removeClass('active');
        $('#accordion-sidebar .panel').removeClass('theme-section-active');
        $('#accordion-sidebar .panel-collapse').removeClass('in');
        $('#accordion-sidebar .panel-title > a[data-toggle="collapse"]')
            .removeClass('active')
            .addClass('collapsed')
            .attr('aria-expanded', 'false');

        var matches = [];
        $('#accordion-sidebar a[href]').not('[data-toggle="collapse"]').each(function() {
            var $link = $(this);
            var href = normalizePathFromUrl($link.attr('href'));
            var isSubLink = $link.closest('.panel-collapse').length > 0;
            var isExact = normalizedPath === href;
            var isPrefix = href !== '/' && normalizedPath.indexOf(href + '/') === 0;

            // Only sub-links can match by prefix. Standalone links must match exactly.
            if ((isSubLink && (isExact || isPrefix)) || (!isSubLink && isExact)) {
                matches.push({
                    link: $link,
                    href: href,
                    isSubLink: isSubLink,
                    score: href.length + (isSubLink ? 1000 : 0) + (isExact ? 100 : 0)
                });
            }
        });

        matches.sort(function(a, b) {
            return b.score - a.score;
        });

        if (!matches.length) {
            return;
        }

        var bestMatch = matches[0];
        var $bestLink = bestMatch.link;
        $bestLink.addClass('active');
        $bestLink.closest('li').addClass('active');

        var $panel = $bestLink.closest('.panel');
        if ($panel.length && bestMatch.isSubLink) {
            $panel.addClass('theme-section-active');
            $panel.find('.panel-collapse').addClass('in');
            $panel.find('.panel-title > a[data-toggle="collapse"]')
                .removeClass('collapsed')
                .addClass('active')
                .attr('aria-expanded', 'true');
        }
    }

    function setupMicroInteractions() {
        $('body').on('mouseenter', '.panel, .list-group-item, .btn', function() {
            $(this).addClass('theme-hovered');
        });

        $('body').on('mouseleave', '.panel, .list-group-item, .btn', function() {
            $(this).removeClass('theme-hovered');
        });
    }

    function expandRelevantSidebarSection() {
        var $panels = $('#accordion-sidebar .panel');
        if (!$panels.length) {
            return;
        }

        var opened = false;
        $('#accordion-sidebar li.active').each(function() {
            var $collapse = $(this).closest('.panel-collapse');
            if ($collapse.length) {
                $collapse.addClass('in');
                opened = true;
            }
        });

        if (!opened) {
            var $documentsPanel = $('#accordion-sidebar .panel').filter(function() {
                return /document|documents|documentos|documents/i.test($(this).text());
            }).first();

            if ($documentsPanel.length) {
                $documentsPanel.find('.panel-collapse').first().addClass('in');
                opened = true;
            }
        }

        if (!opened) {
            $panels.first().find('.panel-collapse').first().addClass('in');
        }
    }

    // Keep icon rendering untouched to avoid duplications and preserve core hooks.
    function applyContextualIcons() {
        return;
    }

    function filterSystemDropdownItems() {
        var keepPattern = /\/(?:tools|setup)\/?$/;

        $('#menu-topbar .navbar-nav > li.dropdown').each(function() {
            var $dropdown = $(this);
            var $menu = $dropdown.children('.dropdown-menu');

            if (!$menu.length) {
                return;
            }

            // System menu is the one that contains both setup and tools links.
            var $links = $menu.find('a[href]');
            var hasSetup = $links.filter(function() {
                return /\/setup\/?$/.test($(this).attr('href') || '');
            }).length > 0;
            var hasTools = $links.filter(function() {
                return /\/tools\/?$/.test($(this).attr('href') || '');
            }).length > 0;

            if (!(hasSetup && hasTools)) {
                return;
            }

            $menu.children('li').each(function() {
                var $item = $(this);
                var href = $item.find('a[href]').first().attr('href') || '';
                var isDivider = $item.hasClass('divider');

                if (isDivider) {
                    $item.remove();
                    return;
                }

                if (!keepPattern.test(href)) {
                    $item.remove();
                }
            });
        });
    }

    function setupAjaxLifecycle() {
        $(document).ajaxComplete(function() {
            configureToastr();
            promoteDjangoAlertsAsToasts();
            markCurrentSidebarLink();
            expandRelevantSidebarSection();
            applyContextualIcons();
            filterSystemDropdownItems();
            setupSecondarySidebarToggle();
        });
    }

    function setupNavigationStateWatchers() {
        $(window).on('hashchange', function() {
            markCurrentSidebarLink();
            expandRelevantSidebarSection();
        });

        $('body').on('click', '#accordion-sidebar a[href]:not([data-toggle="collapse"])', function() {
            window.setTimeout(function() {
                markCurrentSidebarLink();
                expandRelevantSidebarSection();
            }, 30);
        });
    }

    function applySecondarySidebarState(collapsed) {
        $('body').toggleClass('theme-secondary-collapsed', !!collapsed);
        $('.theme-secondary-toggle')
            .attr('aria-pressed', collapsed ? 'true' : 'false')
            .attr('title', collapsed ? 'Afficher le panneau' : 'Réduire le panneau')
            .find('.theme-secondary-toggle-label')
            .text(collapsed ? 'Afficher' : 'Réduire');
    }

    function setupSecondarySidebarToggle() {
        var $sidebar = $('#appearance-main-viewport > .row.zero-margin > #sidebar');
        if (!$sidebar.length) {
            return;
        }

        if (!$('.theme-secondary-toggle').length) {
            var $toggle = $(
                '<button class="btn btn-default btn-sm theme-secondary-toggle" type="button" aria-pressed="false">' +
                '<i class="fa fa-columns" aria-hidden="true"></i> ' +
                '<span class="theme-secondary-toggle-label">Réduire</span>' +
                '</button>'
            );
            $sidebar.before($toggle);
        }

        var storageKey = 'theme_secondary_sidebar_collapsed';
        var isDesktop = window.matchMedia('(min-width: 992px)').matches;
        var collapsed = isDesktop && localStorage.getItem(storageKey) === '1';
        applySecondarySidebarState(collapsed);

        $('body').off('click.themeSecondaryToggle').on('click.themeSecondaryToggle', '.theme-secondary-toggle', function() {
            var next = !$('body').hasClass('theme-secondary-collapsed');
            applySecondarySidebarState(next);
            localStorage.setItem(storageKey, next ? '1' : '0');
        });

        $(window).off('resize.themeSecondaryToggle').on('resize.themeSecondaryToggle', function() {
            var desktopNow = window.matchMedia('(min-width: 992px)').matches;
            if (!desktopNow) {
                applySecondarySidebarState(false);
                return;
            }

            applySecondarySidebarState(localStorage.getItem(storageKey) === '1');
        });
    }

    $(function() {
        configureToastr();
        promoteDjangoAlertsAsToasts();
        markCurrentSidebarLink();
        expandRelevantSidebarSection();
        applyContextualIcons();
        filterSystemDropdownItems();
        setupMicroInteractions();
        setupAjaxLifecycle();
        setupNavigationStateWatchers();
        setupSecondarySidebarToggle();
    });
})(jQuery);
