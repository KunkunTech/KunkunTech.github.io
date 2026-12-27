(() => {
    'use strict';

    const article = document.getElementById('articleContent');
    if (!article) return;
    const toc = document.getElementById('toc-content');
    const toggle = document.getElementById('toc-toggle');
    const aside = document.getElementById('toc-aside');
    const sheet = document.getElementById('toc-sheet');
    const smallScreen = window.matchMedia('(max-width: 960px)');
    const layout = document.querySelector('.reading-layout');
    const widget = toc?.parentElement;
    const header = document.getElementById('headNav');

    function headingFor(link) {
        let anchor = link.hash.slice(1);
        try { anchor = decodeURIComponent(anchor); } catch {}
        return document.getElementById(anchor);
    }
    function observeChapters() {
        const chapters = Array.from(toc.querySelectorAll('.toc-link[href]'), link => ({
            link, heading: headingFor(link)
        })).filter(chapter => chapter.heading && article.contains(chapter.heading));
        if (!chapters.length) {
            layout.classList.remove('with-toc');
            aside.hidden = true;
            return;
        }
        const followOldLink = () => {
            const legacy = location.hash.match(/^#toc-heading-(\d+)$/);
            if (!legacy || document.getElementById(location.hash.slice(1))) return;
            chapters[Number(legacy[1]) - 1]?.heading.scrollIntoView({ behavior: 'instant' });
        };
        let selected;
        let queued = false;
        let positions = [];
        function highlight() {
            queued = false;
            const edge = scrollY + header.offsetHeight + 36;
            const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
            let index = 0;
            while (index + 1 < positions.length && (bottom || positions[index + 1] <= edge)) index++;
            const next = chapters[index].link;
            if (next === selected) return;
            selected?.classList.remove('is-active-link');
            selected?.removeAttribute('aria-current');
            selected = next;
            selected.classList.add('is-active-link');
            selected.setAttribute('aria-current', 'location');
            if (toc.offsetHeight) {
                const offset = selected.getBoundingClientRect().top - toc.getBoundingClientRect().top;
                if (offset < 0 || offset + selected.offsetHeight > toc.clientHeight) {
                    toc.scrollTop += offset - toc.clientHeight * 0.38;
                }
            }
        }
        function measure() {
            positions = chapters.map(({ heading }) => scrollY + heading.getBoundingClientRect().top);
            highlight();
        }
        const observer = new ResizeObserver(measure);
        observer.observe(article);
        observer.observe(header);
        observer.observe(document.querySelector('.post-cover'));
        window.addEventListener('scroll', () => {
            if (!queued) requestAnimationFrame(highlight);
            queued = true;
        }, { passive: true });
        window.addEventListener('hashchange', followOldLink);
        window.addEventListener('pageshow', measure);
        if (sheet && toggle) {
            function alignToc() {
                sheet.close();
                layout.classList.remove('hide-toc');
                if (smallScreen.matches) {
                    header.querySelector('.head-actions').prepend(toggle);
                    toggle.classList.remove('float-action');
                    sheet.append(widget);
                    toggle.title = '打开目录';
                    toggle.setAttribute('aria-controls', sheet.id);
                    toggle.setAttribute('aria-expanded', 'false');
                    toggle.setAttribute('aria-haspopup', 'dialog');
                } else {
                    layout.insertBefore(toggle, sheet);
                    toggle.classList.add('float-action');
                    aside.append(widget);
                    toggle.title = '收起目录';
                    toggle.setAttribute('aria-controls', aside.id);
                    toggle.setAttribute('aria-expanded', 'true');
                    toggle.removeAttribute('aria-haspopup');
                }
            }
            smallScreen.addEventListener('change', alignToc);
            toggle.hidden = false;
            toggle.addEventListener('click', () => {
                if (smallScreen.matches) {
                    sheet.showModal();
                    toggle.setAttribute('aria-expanded', 'true');
                    selected?.focus({ preventScroll: true });
                    selected?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
                } else {
                    const hidden = layout.classList.toggle('hide-toc');
                    toggle.setAttribute('aria-expanded', String(!hidden));
                    toggle.title = hidden ? '显示目录' : '收起目录';
                }
            });
            sheet.addEventListener('close', () => {
                if (smallScreen.matches) toggle.setAttribute('aria-expanded', 'false');
            });
            toc.addEventListener('click', event => {
                const link = event.target.closest('a');
                if (!link || !sheet.open) return;
                sheet.close();
                const heading = headingFor(link);
                if (heading) {
                    heading.tabIndex = -1;
                    heading.focus({ preventScroll: true });
                }
            });
            alignToc();
        }
        measure();
        followOldLink();
    }

    function button(label) {
        const control = document.createElement('button');
        control.type = 'button';
        control.textContent = label;
        return control;
    }
    async function copyText(control, text) {
        if (control.hasAttribute('aria-busy')) return;
        control.setAttribute('aria-busy', 'true');
        const label = control.textContent;
        try {
            await navigator.clipboard.writeText(text);
            control.textContent = '已复制';
        } catch {
            control.textContent = '请手动复制';
            window.prompt('请复制以下内容', text);
        }
        setTimeout(() => {
            control.textContent = label;
            control.removeAttribute('aria-busy');
        }, 1800);
    }
    function prepareCode() {
        const options = article.dataset.code?.split(' ') || [];
        if (!options.some(Boolean)) return;
        for (const block of article.querySelectorAll('figure.highlight, pre:not(figure.highlight pre)')) {
            const code = block.querySelector('.code pre, code') || block;
            const shell = document.createElement('div');
            const bar = document.createElement('div');
            shell.className = 'code-block';
            bar.className = 'code-tools';
            block.before(shell);
            shell.append(bar, block);
            if (options.includes('lang')) {
                const language = document.createElement('span');
                const name = block.classList[1] || code.classList[0] || 'text';
                language.textContent = name.replace(/^language-/, '').replace(/^plaintext$/, 'text');
                bar.append(language);
            }
            if (options.includes('copy')) {
                const copy = button('复制');
                copy.setAttribute('aria-live', 'polite');
                copy.addEventListener('click', () => {
                    const lines = [...code.querySelectorAll(':scope > .line')];
                    copyText(copy, lines.length ? lines.map(line => line.textContent).join('\n') : code.textContent);
                });
                bar.append(copy);
            }
            if (options.includes('shrink')) {
                const fold = button('折叠');
                fold.setAttribute('aria-expanded', 'true');
                fold.addEventListener('click', () => {
                    block.hidden = !block.hidden;
                    fold.textContent = block.hidden ? '展开' : '折叠';
                    fold.setAttribute('aria-expanded', String(!block.hidden));
                });
                bar.append(fold);
            }
        }
    }
    function prepareMap() {
        for (const map of article.querySelectorAll('.mindmap')) {
            for (const branch of map.querySelectorAll('li:has(> ul)')) {
                const nested = branch.querySelector(':scope > ul');
                const detail = document.createElement('details');
                const summary = document.createElement('summary');
                while (branch.firstChild !== nested) summary.append(branch.firstChild);
                detail.open = branch.parentElement.parentElement === map;
                detail.append(summary, nested);
                branch.prepend(detail);
            }
            const expand = button('全部展开');
            expand.className = 'map-toggle';
            expand.addEventListener('click', () => {
                const opening = Boolean(map.querySelector('details:not([open])'));
                for (const branch of map.querySelectorAll('details')) branch.open = opening;
                expand.textContent = opening ? '全部折叠' : '全部展开';
            });
            map.prepend(expand);
        }
    }
    function prepareTables() {
        for (const table of article.querySelectorAll('table:not(.highlight table)')) {
            const wrap = document.createElement('div');
            wrap.className = 'wide-table';
            table.before(wrap);
            wrap.append(table);
        }
    }
    function prepareMedia() {
        for (const item of article.querySelectorAll('iframe[data-embed], meting-js[server="netease"][type="song"]')) {
            let frame = item;
            if (item.localName === 'meting-js') {
                if (!/^\d+$/.test(item.id)) continue;
                frame = document.createElement('iframe');
                frame.title = '网易云音乐';
                frame.width = '100%';
                frame.height = '86';
                frame.hidden = true;
                frame.dataset.embed = 'https://music.163.com/outchain/player?type=2&id=' + item.id + '&auto=0&height=66';
                item.replaceWith(frame);
            }
            const address = new URL(frame.dataset.embed);
            const song = address.hostname === 'music.163.com';
            const source = song ? address.searchParams.get('id') : address.searchParams.get('bvid');
            const toolbar = document.createElement('div');
            toolbar.className = 'embed-controls';
            const load = button(song ? '加载音乐播放器' : '加载视频');
            load.addEventListener('click', () => {
                frame.src = address.href;
                frame.hidden = false;
                frame.focus();
                load.remove();
            }, { once: true });
            toolbar.append(load);
            if (source) {
                const link = document.createElement('a');
                link.href = (song ? 'https://music.163.com/#/song?id=' : 'https://www.bilibili.com/video/') + encodeURIComponent(source);
                link.textContent = '在' + (song ? '网易云音乐' : '哔哩哔哩') + '打开';
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                toolbar.append(link);
            }
            frame.before(toolbar);
        }
    }
    function prepareSharing() {
        const copy = document.querySelector('.copy-link');
        if (copy) {
            copy.hidden = false;
            copy.addEventListener('click', () => copyText(copy.querySelector('span'), document.querySelector('link[rel="canonical"]').href));
        }
        const share = document.querySelector('.share-sites');
        if (share) {
            share.hidden = false;
            share.addEventListener('toggle', () => {
                if (!share.open || share.dataset.loaded) return;
                share.dataset.loaded = 'true';
                const style = document.createElement('link');
                style.rel = 'stylesheet';
                style.href = share.dataset.style;
                const script = document.createElement('script');
                script.src = share.dataset.script;
                script.onerror = () => {
                    share.querySelector('.social-share').textContent = '分享菜单暂不可用，请复制链接。';
                    delete share.dataset.loaded;
                };
                document.head.append(style, script);
            });
        }
        const notice = document.querySelector('.copy-notice');
        if (notice) {
            let timer;
            article.addEventListener('copy', () => {
                clearTimeout(timer);
                notice.hidden = false;
                timer = setTimeout(() => { notice.hidden = true; }, 3200);
            });
        }
    }
    for (const anchor of article.querySelectorAll('.header-anchor')) {
        anchor.setAttribute('aria-label', '链接到 ' + anchor.parentElement.textContent.trim());
    }
    prepareTables();
    prepareCode();
    prepareMap();
    prepareMedia();
    prepareSharing();
    if (toc) observeChapters();
})();
