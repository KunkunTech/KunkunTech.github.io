(() => {
    const systemTheme = matchMedia('(prefers-color-scheme: dark)');
    const compact = matchMedia('(max-width: 56rem)');

    function applyTheme(preference) {
        const hour = new Date().getHours();
        const dark = preference === '1' || (preference !== '0' && (hour >= 20 || hour < 7 || systemTheme.matches));
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
        document.getElementById('theme')?.setAttribute('aria-pressed', String(dark));
    }

    function readTheme() {
        try {
            applyTheme(localStorage.getItem('isDark'));
        } catch {
            applyTheme(null);
        }
    }

    readTheme();
    systemTheme.addEventListener('change', readTheme);
    window.addEventListener('storage', event => {
        if (!event.key || event.key === 'isDark') readTheme();
    });

    document.addEventListener('DOMContentLoaded', () => {
        const theme = document.getElementById('theme');
        theme.hidden = false;
        theme.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
        theme.addEventListener('click', () => {
            const preference = document.documentElement.dataset.theme === 'dark' ? '0' : '1';
            applyTheme(preference);
            try {
                localStorage.setItem('isDark', preference);
            } catch {
                return;
            }
        });

        const form = document.querySelector('form');
        if (form) initDirectory(form);
    });

    function initDirectory(form) {
        const menu = document.querySelector('details');
        const links = [...menu.querySelectorAll('a')];
        const input = form.querySelector('input');
        const engine = form.querySelector('select');
        const catalog = document.querySelector('.catalog');
        const feedback = document.querySelector('.feedback');
        const output = feedback.querySelector('output');
        const groups = links.map(link => {
            const section = document.getElementById(link.getAttribute('href').slice(1));
            const parent = link.parentElement.querySelector(':scope > strong')?.textContent || '';
            const sites = [...section.querySelectorAll('a')].map(site => {
                const title = site.querySelector('strong');
                title.dataset.mark = title.textContent.charAt(0).toUpperCase();
                const text = [parent, section.id, title.textContent, site.lastElementChild.textContent,
                    site.title, site.getAttribute('href')].join(' ').toLowerCase();
                return { site, text };
            });
            return { section, sites, count: section.querySelector('h2 span') };
        });

        function filter() {
            const query = engine.value ? '' : input.value.trim().toLowerCase();
            const terms = query.split(/\s+/);
            let total = 0;
            for (const { section, sites, count } of groups) {
                let matches = 0;
                for (const { site, text } of sites) {
                    site.hidden = !terms.every(term => text.includes(term));
                    if (!site.hidden) matches++;
                }
                section.hidden = !matches;
                count.textContent = matches;
                total += matches;
            }
            feedback.hidden = !query;
            output.textContent = total ? '找到 ' + total + ' 个站点' : '没有匹配的站点';
        }

        function reset() {
            input.value = '';
            filter();
        }

        function changeEngine() {
            const option = engine.selectedOptions[0];
            input.placeholder = engine.value ? '搜索网页' : compact.matches ? '筛选站点' : '筛选站点、描述或网址';
            if (engine.value) {
                form.action = engine.value;
                input.name = option.dataset.key;
            }
            filter();
        }

        engine.options[0].hidden = false;
        engine.value = '';
        engine.addEventListener('change', changeEngine);
        input.addEventListener('input', () => {
            if (engine.value) return;
            if (catalog.getBoundingClientRect().top < 0) catalog.scrollIntoView();
            filter();
        });
        form.addEventListener('submit', event => {
            if (engine.value && input.value.trim()) return;
            event.preventDefault();
            filter();
            catalog.scrollIntoView();
        });
        feedback.querySelector('button').addEventListener('click', () => {
            reset();
            input.focus();
        });

        function resizeMenu() {
            menu.open = !compact.matches;
            changeEngine();
        }
        compact.addEventListener('change', resizeMenu);
        resizeMenu();
        menu.addEventListener('click', event => {
            if (!event.target.closest('a')) return;
            if (!feedback.hidden) reset();
            if (compact.matches) menu.open = false;
        });
        document.addEventListener('click', event => {
            if (compact.matches && !menu.contains(event.target)) menu.open = false;
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && menu.open && compact.matches) {
                menu.open = false;
                menu.querySelector('summary').focus();
            }
        });

        function markSection() {
            const target = document.querySelector('section:target');
            if (target?.hidden) reset();
            for (const link of links) {
                if (target && link.getAttribute('href') === '#' + target.id) {
                    link.setAttribute('aria-current', 'location');
                } else {
                    link.removeAttribute('aria-current');
                }
            }
        }
        window.addEventListener('hashchange', markSection);
        markSection();
    }
})();
