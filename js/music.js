(() => {
    const room = document.querySelector('.listening-room');
    const player = room.querySelector('.music-player');
    const status = room.querySelector('.player-state');
    const toggle = document.getElementById('load-music');
    const open = document.getElementById('open-music');
    const notes = room.querySelectorAll('.record-note span');
    const choices = document.querySelectorAll('.record-rack a');
    let current = choices[0];
    let frame = document.getElementById('music-frame');
    let timer;

    function setPlayer(visible) {
        clearTimeout(timer);
        const next = frame.cloneNode(false);
        next.removeAttribute('src');
        next.removeAttribute('sandbox');
        next.removeAttribute('allow');
        next.title = current.querySelector('.track-platform').textContent + ' · ' + current.querySelector('strong').textContent;
        status.textContent = '';
        if (visible) {
            if (current.dataset.provider === 'apple') {
                next.allow = 'autoplay *; encrypted-media *;';
                next.setAttribute('sandbox', 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation');
            } else if (current.dataset.provider === 'spotify') {
                next.allow = 'encrypted-media; fullscreen; picture-in-picture';
            }
            status.textContent = '正在加载播放器…';
            const unavailable = () => {
                if (next === frame) status.textContent = '加载较慢，可以在原平台打开歌单。';
            };
            timer = setTimeout(unavailable, 12000);
            next.addEventListener('error', unavailable, { once: true });
            next.addEventListener('load', () => {
                if (next !== frame) return;
                clearTimeout(timer);
                status.textContent = '';
            }, { once: true });
            next.src = current.dataset.embed;
        }
        frame.replaceWith(next);
        frame = next;
        player.hidden = !visible;
        room.querySelector('.record-art').hidden = visible;
        notes[0].hidden = visible;
        notes[1].hidden = !visible;
        room.classList.toggle('player-open', visible);
        toggle.setAttribute('aria-expanded', String(visible));
        toggle.querySelector('span').textContent = visible ? '关闭播放器' : '打开播放器';
    }

    function reveal(event) {
        if (event.detail === 0) frame.focus({ preventScroll: true });
        player.scrollIntoView({ block: 'nearest' });
    }

    toggle.hidden = false;
    toggle.addEventListener('click', event => {
        setPlayer(player.hidden);
        if (!player.hidden) reveal(event);
    });
    document.getElementById('retry-music').addEventListener('click', event => {
        setPlayer(true);
        reveal(event);
    });
    for (const choice of choices) {
        choice.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
            event.preventDefault();
            if (choice !== current) {
                current.removeAttribute('aria-current');
                current = choice;
                choice.setAttribute('aria-current', 'true');
                room.dataset.current = choice.dataset.provider;
                room.querySelector('.jacket-code').textContent = 'SIDE A  /  ' + choice.querySelector('.track-index').textContent;
                const label = choice.querySelector('.track-platform').textContent;
                document.getElementById('playlist-platform').textContent = label;
                document.getElementById('playlist-title').textContent = choice.querySelector('strong').textContent;
                open.href = choice.href;
                open.querySelector('span').textContent = '在 ' + label + ' 打开';
                setPlayer(true);
            } else if (player.hidden) {
                setPlayer(true);
            }
            reveal(event);
        });
    }
})();
