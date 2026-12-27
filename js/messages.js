(() => {
    const composer = document.querySelector('.message-composer');
    if (!composer) return;
    const sky = composer.querySelector('.message-sky');
    const line = composer.querySelector('#preview-line');
    const message = line.parentElement;
    const original = line.textContent;
    const input = composer.querySelector('#preview-input');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let animation;
    function stop() {
        animation?.cancel();
        message.classList.remove('moving');
    }
    composer.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text) {
            input.focus();
            return;
        }
        stop();
        line.textContent = text;
        if (motion.matches || !message.animate) return;
        message.classList.add('moving');
        const travel = (sky.clientWidth + message.offsetWidth) / 2;
        animation = message.animate([
            { transform: 'translateX(' + travel + 'px)' },
            { transform: 'translateX(-' + travel + 'px)' }
        ], Math.max(4000, travel * 24));
        animation.onfinish = () => {
            message.classList.remove('moving');
            line.textContent = original;
        };
    });
    motion.addEventListener('change', stop);
    window.addEventListener('pagehide', () => {
        stop();
        line.textContent = original;
        input.value = '';
    });
    input.disabled = false;
    composer.querySelector('button').disabled = false;
})();
