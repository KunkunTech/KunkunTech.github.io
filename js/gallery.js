(() => {
    const pictures = [...document.querySelectorAll('#myGallery img, #articleContent img:not(.github-emoji)')];
    if (!pictures.length) return;
    const dialog = document.getElementById('picture-viewer');
    if (!dialog) return;
    const preview = dialog.querySelector('img');
    const caption = dialog.querySelector('figcaption');
    const previous = dialog.querySelector('.previous-picture');
    const next = dialog.querySelector('.next-picture');
    const description = image => (image.alt || image.title).replace(/<\/?su[bp]>/gi, '');
    let current = 0;
    function show(index) {
        current = (index + pictures.length) % pictures.length;
        const image = pictures[current];
        preview.hidden = false;
        preview.alt = description(image);
        preview.src = image.currentSrc || image.src;
        caption.textContent = preview.alt;
        caption.hidden = !caption.textContent;
        if (!dialog.open) dialog.showModal();
    }
    preview.addEventListener('error', () => {
        preview.hidden = true;
        caption.hidden = false;
        caption.textContent = '未能打开这张图片';
    });
    dialog.addEventListener('click', event => {
        if (event.target === dialog || event.target === preview) dialog.close();
    });
    previous.hidden = next.hidden = pictures.length < 2;
    previous.addEventListener('click', () => show(current - 1));
    next.addEventListener('click', () => show(current + 1));
    dialog.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') show(current - 1);
        if (event.key === 'ArrowRight') show(current + 1);
    });
    pictures.forEach((image, index) => {
        const link = image.closest('a');
        if (link && !image.closest('#myGallery') && link.href !== image.src) return;
        const control = link || document.createElement('button');
        if (!link) {
            control.type = 'button';
            image.before(control);
            control.append(image);
        }
        control.classList.add('view-image');
        control.setAttribute('aria-label', '放大图片：' + (description(image) || index + 1));
        control.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || control.classList.contains('image-unavailable')) return;
            event.preventDefault();
            show(index);
        });
        function unavailable() {
            if (control.classList.contains('image-unavailable')) return;
            control.classList.add('image-unavailable');
            control.setAttribute('aria-label', '重新加载图片');
            const hint = document.createElement('span');
            const name = description(image).trim();
            hint.textContent = (name && name.length < 50 ? name + ' · ' : '') + '图片未加载，点击重试';
            control.append(hint);
            control.addEventListener('click', event => {
                event.preventDefault();
                hint.remove();
                control.classList.remove('image-unavailable');
                control.setAttribute('aria-label', '放大图片：' + (description(image) || index + 1));
                image.src = image.src;
            }, { once: true });
        }
        image.addEventListener('error', unavailable);
        if (image.complete && !image.naturalWidth) unavailable();
    });
})();
