(() => {
    'use strict';

    for (const photo of document.querySelectorAll('.cover-photo')) {
        if (photo.complete && !photo.naturalWidth) photo.classList.add('unavailable');
        photo.addEventListener('error', () => photo.classList.add('unavailable'));
        photo.addEventListener('load', () => photo.classList.remove('unavailable'));
    }

    const darkMode = document.querySelector('.icon-V');
    const setDarkMode = enabled => {
        document.body.classList.toggle('DarkMode', enabled);
        darkMode.setAttribute('aria-pressed', String(enabled));
        darkMode.title = enabled ? '切换到浅色' : '切换到深色';
    };
    setDarkMode(document.body.classList.contains('DarkMode'));
    window.switchNightMode = () => {
        const enabled = !document.body.classList.contains('DarkMode');
        setDarkMode(enabled);
        try { localStorage.setItem('isDark', enabled ? '1' : '0'); } catch {}
    };
    darkMode.addEventListener('click', window.switchNightMode);
    window.addEventListener('storage', event => {
        if (event.key === 'isDark' && event.newValue !== null) setDarkMode(event.newValue === '1');
    });

    const drawer = document.getElementById('mobile-nav');
    const trigger = document.querySelector('.sidenav-trigger');
    const desktop = window.matchMedia('(min-width: 1001px)');
    trigger.addEventListener('click', () => drawer.showModal());
    desktop.addEventListener('change', () => drawer.close());
    drawer.addEventListener('click', event => {
        if (event.target.closest('a')) drawer.close();
    });
    document.addEventListener('click', event => {
        const target = event.target;
        if (target instanceof HTMLDialogElement) {
            const box = target.getBoundingClientRect();
            if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) target.close();
        }
        for (const menu of document.querySelectorAll('.desktop-nav details[open]')) {
            if (!menu.contains(target)) menu.open = false;
        }
    });
    const menus = document.querySelectorAll('.desktop-nav .nav-item:has(details)');
    for (const item of menus) {
        const group = item.querySelector('details');
        let pending;
        let hovered = false;
        item.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'mouse' || group.open) return;
            pending = setTimeout(() => {
                hovered = true;
                group.open = true;
            }, 110);
        });
        group.querySelector('summary').addEventListener('click', event => {
            clearTimeout(pending);
            if (hovered && group.open && event.detail) event.preventDefault();
            hovered = false;
        });
        item.addEventListener('pointerleave', () => {
            clearTimeout(pending);
            hovered = false;
            if (!item.matches(':focus-within') || !item.querySelector(':focus-visible')) group.open = false;
        });
        item.addEventListener('focusout', event => {
            if (!item.contains(event.relatedTarget)) group.open = false;
        });
        item.addEventListener('keydown', event => {
            if (event.key !== 'Escape') return;
            clearTimeout(pending);
            group.open = false;
            group.querySelector('summary').focus();
        });
    }
    const head = document.getElementById('headNav');
    const back = document.getElementById('backTop');
    const progress = head.querySelector('.progress-bar');
    const article = document.getElementById('articleContent');
    const content = article || document.getElementById('main-content');
    const compact = matchMedia('(max-width: 960px)');
    let previousY = 0;
    let hideBack;
    let queued = false;
    function updateScroll() {
        queued = false;
        const scroll = window.scrollY;
        const bounds = (progress || compact.matches) && content?.getBoundingClientRect();
        head.classList.toggle('is-scrolled', scroll > 24);
        clearTimeout(hideBack);
        if (scroll < 350 || !compact.matches || !bounds || bounds.bottom <= innerHeight) {
            back.hidden = scroll < 350;
        } else if (!back.matches(':focus-visible')) {
            back.hidden = scroll >= previousY;
            if (!back.hidden) hideBack = setTimeout(() => {
                if (!back.matches(':focus-visible')) back.hidden = true;
            }, 1800);
        }
        previousY = scroll;
        if (progress && bounds) {
            const { top, bottom, height } = bounds;
            const amount = bottom <= innerHeight ? 1 : Math.max(0, (head.offsetHeight - top) / Math.max(1, height - innerHeight + head.offsetHeight));
            progress.style.transform = 'scaleX(' + Math.min(amount, 1) + ')';
        }
    }
    function scheduleScroll() {
        if (!queued) requestAnimationFrame(updateScroll);
        queued = true;
    }
    window.addEventListener('scroll', scheduleScroll, { passive: true });
    window.addEventListener('resize', scheduleScroll);
    window.addEventListener('pageshow', scheduleScroll);
    updateScroll();

    const elapsed = document.getElementById('sitetime');
    if (elapsed) {
        const [year, month, day] = elapsed.dataset.start.split('-').map(Number);
        const start = Date.UTC(year, month - 1, day);
        const today = new Date();
        const midnight = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        elapsed.textContent = '已运行 ' + Math.floor((midnight - start) / 86400000).toLocaleString('zh-CN') + ' 天';
    }
    const views = document.querySelector('.view-modes');
    if (views) {
        const feed = document.querySelector('.post-list');
        function selectView(view) {
            feed.classList.toggle('grid-view', view === 'grid');
            for (const control of views.querySelectorAll('button')) {
                control.setAttribute('aria-pressed', String(control.dataset.view === view));
            }
        }
        try { selectView(localStorage.getItem('post-view') === 'grid' ? 'grid' : 'list'); } catch {}
        views.hidden = false;
        views.addEventListener('click', event => {
            const view = event.target.closest('button')?.dataset.view;
            if (!view) return;
            selectView(view);
            try { localStorage.setItem('post-view', view); } catch {}
        });
    }
    const covers = document.querySelector('.solar-covers');
    if (covers) {
        const slides = document.querySelectorAll('.solar-copy');
        const cycle = Number(covers.dataset.interval);
        let index = 0;
        let timer;
        function step(delta) {
            slides[index].hidden = true;
            index = (index + delta + slides.length) % slides.length;
            slides[index].hidden = false;
        }
        covers.querySelectorAll('button').forEach((button, position) => {
            button.addEventListener('click', () => {
                clearInterval(timer);
                step(position ? 1 : -1);
            });
        });
        if (cycle && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            timer = setInterval(() => {
                if (!document.hidden && !window.scrollY && !slides[index].contains(document.activeElement) && document.querySelector('.solar-motion').getAttribute('aria-pressed') === 'true') step(1);
            }, cycle);
        }
    }
})();
