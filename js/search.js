(() => {
    'use strict';

    function initSearch() {
        const modal = document.getElementById('searchModal');
        if (!modal || modal.dataset.searchReady) return;

        const input = modal.querySelector('#searchInput');
        const results = modal.querySelector('#searchResult');
        const status = modal.querySelector('#searchStatus');
        const retry = modal.querySelector('#searchRetry');
        const root = new URL(modal.dataset.root || '/', location.origin);
        if (!root.pathname.endsWith('/')) root.pathname += '/';
        const pageSize = 20;
        let articles;
        let loading = false;
        let timer;
        const trigger = document.querySelector('a[href="#searchModal"]');

        function parseIndex(xml) {
            const entries = new DOMParser().parseFromString(xml, 'application/xml');
            if (entries.querySelector('parsererror') || entries.documentElement.localName !== 'search') {
                throw new Error('Invalid search index');
            }
            const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
            const index = [];
            for (const entry of entries.querySelectorAll('entry')) {
                const field = name => (entry.querySelector(name)?.textContent || '').trim();
                const title = field('title');
                const path = field('url');
                if (!title || !path) continue;
                let url;
                try {
                    url = new URL(path, root);
                } catch {
                    continue;
                }
                if (!/^https?:$/.test(url.protocol)) continue;
                if (!url.pathname.startsWith(root.pathname)) {
                    url.pathname = root.pathname + url.pathname.slice(1);
                }
                const content = field('content')
                    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
                    .replace(/<[^>]+>/g, ' ')
                    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (match, name) => entities[name])
                    .replace(/\s+/g, ' ').trim();
                index.push({ title, content, href: url.pathname + url.search + url.hash, titleKey: title.toLowerCase(), bodyKey: content.toLowerCase() });
            }
            return index;
        }

        function highlight(element, text, pattern) {
            for (const [position, part] of text.split(pattern).entries()) {
                if (position % 2) {
                    const mark = document.createElement('mark');
                    mark.textContent = part;
                    element.append(mark);
                } else {
                    element.append(part);
                }
            }
        }

        function render() {
            clearTimeout(timer);
            timer = null;
            if (!articles || !modal.open) return;
            results.replaceChildren();
            results.scrollTop = 0;
            const query = input.value.trim().toLowerCase();
            if (!articles.length || !query) {
                status.textContent = articles.length ? '多个关键词用空格分隔' : '暂无可搜索的文章';
                return;
            }

            const terms = [...new Set(query.split(/\s+/))].sort((left, right) => right.length - left.length);
            const matches = [];
            for (const article of articles) {
                let score = article.titleKey === query ? terms.length + 1 : 0;
                let first = Infinity;
                const matched = terms.every(term => {
                    if (article.titleKey.includes(term)) {
                        score++;
                        return true;
                    }
                    const position = article.bodyKey.indexOf(term);
                    if (position < 0) return false;
                    first = Math.min(first, position);
                    return true;
                });
                if (matched) matches.push({ article, score, first });
            }
            status.textContent = matches.length ? '找到 ' + matches.length + ' 篇文章' : '未找到相关文章，请换个关键词';
            if (!matches.length) return;
            matches.sort((left, right) => right.score - left.score);
            const escaped = terms.map(term => term.replace(/[.*+?^$()|[\]\\]/g, '\\$&'));
            const pattern = new RegExp('(' + escaped.join('|') + ')', 'i');
            const list = document.createElement('ul');
            const more = document.createElement('button');
            more.type = 'button';
            more.textContent = '显示更多';
            results.append(list, more);

            function appendPage() {
                const offset = list.childElementCount;
                for (const { article, first } of matches.slice(offset, offset + pageSize)) {
                    const item = document.createElement('li');
                    const link = document.createElement('a');
                    link.href = article.href;
                    highlight(link, article.title, pattern);
                    item.append(link);
                    if (article.content) {
                        const start = Number.isFinite(first) ? Math.max(0, first - 24) : 0;
                        const end = start + 120;
                        const excerpt = (start ? '…' : '') + article.content.slice(start, end) +
                            (end < article.content.length ? '…' : '');
                        const summary = document.createElement('p');
                        highlight(summary, excerpt, pattern);
                        item.append(summary);
                    }
                    list.append(item);
                }
                if (offset) list.children[offset].firstElementChild.focus();
                if (list.childElementCount === matches.length) more.remove();
            }
            more.addEventListener('click', appendPage);
            appendPage();
        }

        async function loadIndex() {
            if (loading) return;
            if (articles) return render();
            loading = true;
            retry.hidden = true;
            status.textContent = '正在加载文章索引…';
            try {
                const response = await fetch(new URL('search.xml', root));
                if (!response.ok) throw new Error('Search index unavailable');
                articles = parseIndex(await response.text());
            } catch {
                status.textContent = '文章索引加载失败';
                retry.hidden = false;
            } finally {
                loading = false;
            }
            render();
        }

        function fitViewport() {
            if (window.visualViewport) {
                modal.style.setProperty('--search-height', window.visualViewport.height * 0.88 + 'px');
            }
        }

        function openSearch(event) {
            event.preventDefault();
            if (modal.open) return;
            modal.showModal();
            fitViewport();
            window.visualViewport?.addEventListener('resize', fitViewport);
            input.focus({ preventScroll: true });
            input.select();
            loadIndex();
        }
        trigger.addEventListener('click', openSearch);
        modal.querySelector('.modal-close').addEventListener('click', () => modal.close());
        modal.addEventListener('close', () => {
            clearTimeout(timer);
            window.visualViewport?.removeEventListener('resize', fitViewport);
        });
        document.addEventListener('keydown', event => {
            if (event.key !== '/' || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
            if (event.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
            openSearch(event);
        });
        modal.dataset.searchReady = 'true';
        retry.addEventListener('click', () => {
            input.focus();
            loadIndex();
        });
        function scheduleSearch(event) {
            clearTimeout(timer);
            if (!event.isComposing) timer = setTimeout(render, 100);
        }
        input.addEventListener('input', scheduleSearch);
        input.addEventListener('compositionend', scheduleSearch);
        modal.addEventListener('keydown', event => {
            if (event.isComposing || event.keyCode === 229) {
                event.stopPropagation();
                return;
            }
            if (timer && event.target === input && ['ArrowDown', 'Enter', 'Tab'].includes(event.key)) render();
            if (event.key === 'Escape') {
                event.preventDefault();
                modal.close();
            } else if (event.key === 'Tab') {
                const controls = modal.querySelectorAll('button:not([hidden]), input, a');
                const first = controls[0];
                const last = controls[controls.length - 1];
                if (event.target === (event.shiftKey ? first : last)) {
                    event.preventDefault();
                    (event.shiftKey ? last : first).focus();
                }
            } else if (event.key === 'Enter' && event.target === input) {
                event.preventDefault();
                results.querySelector('a')?.click();
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                if (event.target !== input && !event.target.matches('a')) return;
                const links = [...results.querySelectorAll('a')];
                if (!links.length) return;
                event.preventDefault();
                const position = links.indexOf(event.target);
                const next = event.key === 'ArrowDown' ? position + 1 : position - 1;
                (links[next] || input).focus();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSearch, { once: true });
    } else {
        initSearch();
    }
})();
