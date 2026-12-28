(() => {
    const shelf = document.querySelector('.shelf');
    const filters = shelf.querySelectorAll('[data-filter]');
    const input = shelf.querySelector('input');
    const status = shelf.querySelector('[role="status"]');
    const empty = shelf.querySelector('.shelf-empty');
    const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    const entries = Array.from(shelf.querySelectorAll('[data-status]'), item => ({
        item,
        title: normalize(item.querySelector('.film-title, strong').textContent)
    }));
    let selected = 'all';

    function update() {
        const query = normalize(input.value);
        let count = 0;
        for (const { item, title } of entries) {
            item.hidden = (selected !== 'all' && item.dataset.status !== selected) || !title.includes(query);
            if (!item.hidden) count++;
        }
        status.textContent = '共 ' + count + ' ' + status.dataset.unit;
        empty.hidden = count !== 0;
    }

    function select(key) {
        selected = key;
        for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.filter === key));
        update();
    }

    for (const filter of filters) filter.addEventListener('click', () => select(filter.dataset.filter));
    input.addEventListener('input', update);
    empty.querySelector('button').addEventListener('click', () => {
        input.value = '';
        select('all');
        input.focus();
    });
    shelf.querySelector('.shelf-toolbar').hidden = false;
    update();
})();
