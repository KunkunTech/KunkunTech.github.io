// NASA/VTAD meshes and textures; provenance in medias/solar/nasa/sources.json.
// Distances/sizes/time are art-directed, not a real-time ephemeris.
export const sunRadius = 151;
export const planets = [
    {
        name: 'mercury',
        label: '水星',
        radius: 6.6,
        orbit: 216,
        phase: 2.42,
        tilt: 0.034,
        day: 1407.6,
        year: 88
    },
    {
        name: 'venus',
        label: '金星',
        radius: 11.5,
        orbit: 253,
        phase: 3.86,
        tilt: 177.4,
        day: 5832.5,
        year: 224.7
    },
    {
        name: 'earth',
        label: '地球',
        radius: 22,
        orbit: 304,
        phase: 2.9,
        tilt: 23.4,
        day: 23.9,
        year: 365.3
    },
    {
        name: 'mars',
        label: '火星',
        radius: 10,
        orbit: 356,
        phase: 2.17,
        tilt: 25.2,
        day: 24.6,
        year: 687
    },
    {
        name: 'jupiter',
        label: '木星',
        radius: 51,
        orbit: 424,
        phase: 3.58,
        tilt: 3.1,
        day: 9.9,
        year: 4331
    },
    {
        name: 'saturn',
        label: '土星',
        radius: 43,
        orbit: 557,
        phase: 2.985,
        tilt: 26.7,
        day: 10.7,
        year: 10747
    },
    {
        name: 'uranus',
        label: '天王星',
        radius: 17,
        orbit: 648,
        phase: 2.32,
        tilt: 97.8,
        day: 17.2,
        year: 30589
    },
    {
        name: 'neptune',
        label: '海王星',
        radius: 15,
        orbit: 779,
        phase: 4.037,
        tilt: 28.3,
        day: 16.1,
        year: 59800
    }
];

const tilt = 0.38;
const squash = 0.5;
const inclination = Math.sqrt(1 - squash * squash);
const cosine = Math.cos(tilt);
const sine = Math.sin(tilt);

export function orbitPoint(radius, phase) {
    const across = radius * Math.cos(phase);
    const along = radius * Math.sin(phase);
    return {
        east: across * cosine + along * sine * squash,
        north: across * sine - along * cosine * squash,
        depth: along * inclination
    };
}

export function frameSystem(width, height) {
    const portrait = width / height < 1.08;
    const span = portrait ? Math.min(width * 1.38, height * 1.16) : width;
    const rise = portrait
        ? Math.min(span, height * 0.78, (height - 128) * 0.9)
        : Math.min(span, height * 1.55, (height - 125) * 1.72);
    const scale = Math.min(span, rise * (portrait ? 1.3 : 1.16)) / 1000;
    return {
        width, height, portrait,
        east: width * (portrait ? 0.898 : 0.96),
        south: portrait ? Math.max(height * 0.205, 66 + sunRadius * scale) : height * (height < 500 ? 0.38 : 0.34),
        horizontal: span / 1000,
        vertical: rise / 1000,
        scale
    };
}

function drawStars(context, width, height, random) {
    const palette = ['#a3cbff', '#c5daff', '#ffdab1', '#fbfcff'];
    const density = Math.max(220, width * height / 820);
    for (let index = 0; index < density; index++) {
        const east = random() * width;
        const south = random() * height;
        const intensity = random();
        const tint = palette[index % palette.length];
        context.fillStyle = tint;
        context.globalAlpha = 0.18 + 0.73 * intensity;
        context.beginPath();
        context.arc(east, south, 0.38 + 0.65 * intensity ** 6, 0, Math.PI * 2);
        context.fill();
        if (intensity < 0.962) continue;
        const size = intensity > 0.996 ? 12 : 5;
        const haze = context.createRadialGradient(east, south, 0, east, south, size);
        haze.addColorStop(0, tint);
        haze.addColorStop(0.14, tint + '36');
        haze.addColorStop(0.43, tint + '0d');
        haze.addColorStop(1, tint + '00');
        context.fillStyle = haze;
        context.fillRect(east - size, south - size, size * 2, size * 2);
        if (size === 12) {
            context.fillRect(east - 0.35, south - 8, 0.7, 16);
            context.fillRect(east - 6, south - 0.35, 12, 0.7);
        }
    }
    context.globalAlpha = 1;
}

export function pixelDensity(width, height) {
    return Math.min(window.devicePixelRatio || 1, width < 700 ? 1.65 : 1.45, Math.sqrt(3200000 / (width * height)));
}

export function paintSky(canvas, image, view, density) {
    const { width, height, east, south, horizontal, vertical, scale } = view;
    let seed = 617;
    function random() {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const context = canvas.getContext('2d', { alpha: false });
    context.scale(canvas.width / width, canvas.height / height);
    context.fillStyle = '#060d1c';
    context.fillRect(0, 0, width, height);
    if (image.naturalWidth) {
        const backdropHeight = Math.max(height, width / 1.6);
        const backdropWidth = backdropHeight * 1.6;
        context.drawImage(image, (width - backdropWidth) * 0.5, (height - backdropHeight) * 0.5, backdropWidth, backdropHeight);
    }
    drawStars(context, width, height, random);
    const sunlight = sunRadius * scale;
    const halo = context.createRadialGradient(east, south, sunlight, east, south, sunlight * 3.1);
    halo.addColorStop(0, '#ffb653cf');
    halo.addColorStop(0.045, '#ff843691');
    halo.addColorStop(0.14, '#ff702446');
    halo.addColorStop(0.31, '#e06d3728');
    halo.addColorStop(0.65, '#9e53510a');
    halo.addColorStop(1, '#782e4a00');
    context.globalCompositeOperation = 'lighter';
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);
    const arc = context.createLinearGradient(0, 0, width, 0);
    arc.addColorStop(0, '#c2d9ff00');
    arc.addColorStop(0.3, '#c2d9ff0f');
    arc.addColorStop(0.6, '#d6e7ff45');
    arc.addColorStop(0.88, '#ffe0b666');
    arc.addColorStop(1, '#ffdcab32');
    context.strokeStyle = arc;
    context.lineWidth = 0.85;
    for (const planet of planets) {
        context.beginPath();
        for (let segment = 0; segment <= 384; segment++) {
            const point = orbitPoint(planet.orbit, Math.PI * 2 * segment / 384);
            context.lineTo(east + point.east * horizontal, south - point.north * vertical);
        }
        context.stroke();
    }
    context.fillStyle = '#e3c3a4';
    for (let index = 0; index < 2600; index++) {
        const radius = 382 + 15 * (random() + random() + random() - 1.5);
        const point = orbitPoint(radius, random() * Math.PI * 2);
        const size = (random() ** 4 + 0.48) * Math.min(1, 0.55 + scale * 0.38);
        context.globalAlpha = 0.08 + random() ** 3 * 0.55;
        context.fillRect(east + point.east * horizontal, south - point.north * vertical, size, size);
    }
}

export const tiles = [
    { name: 'corona', left: 512, top: 0, size: 320, half: sunRadius * 1.65 },
    { name: 'sun', left: 0, top: 0, size: 512, half: sunRadius * 1.01 },
    ...planets.map((body, index) => {
        if (body.name === 'saturn') return { ...body, left: 832, top: 0, size: 192, half: body.radius * 2.5 };
        if (body.name === 'jupiter') return { ...body, left: 512, top: 320, size: 160, half: body.radius * 1.05 };
        return { ...body, left: 672 + (index % 4) * 80, top: 320 + Math.floor(index / 4) * 80, size: 80, half: body.radius * 1.1 };
    })
];

export async function showStill(canvas, atlas, sky) {
    await Promise.all([atlas.decode(), sky.decode().catch(() => {})]);
    let lastWidth = 0;
    let lastHeight = 0;
    function draw() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (width === lastWidth && height === lastHeight) return;
        lastWidth = width;
        lastHeight = height;
        if (!width || !height) {
            canvas.width = canvas.height = 1;
            return;
        }
        const view = frameSystem(width, height);
        paintSky(canvas, sky, view, pixelDensity(width, height));
        const context = canvas.getContext('2d');
        context.globalAlpha = 1;
        context.imageSmoothingQuality = 'high';
        for (const tile of tiles) {
            const point = orbitPoint(tile.orbit || 0, tile.phase || 0);
            const half = tile.half * view.scale;
            const left = view.east + point.east * view.horizontal - half;
            const top = view.south - point.north * view.vertical - half;
            context.globalCompositeOperation = tile.name === 'corona' ? 'lighter' : 'source-over';
            context.drawImage(atlas, tile.left, tile.top, tile.size, tile.size, left, top, half * 2, half * 2);
        }
        canvas.dataset.painted = 'true';
    }
    draw();
    new ResizeObserver(draw).observe(canvas);
}
