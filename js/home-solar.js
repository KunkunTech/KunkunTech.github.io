import * as THREE from '../libs/three/three.module.js';
import { GLTFLoader } from '../libs/three/GLTFLoader.js';

import { frameSystem, orbitPoint, paintSky } from './solar-sky.js';

// NASA/VTAD meshes and textures; provenance in medias/solar/nasa/sources.json.
// Distances/sizes/time are art-directed, not a real-time ephemeris.
const planets = [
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
const canvas = document.getElementById('homeHero3dCanvas');
const holder = document.querySelector('.home-hero-3d-scene');
const button = document.querySelector('.solar-motion');
const root = document.documentElement;
const labelsButton = document.querySelector('.solar-labels-toggle');
const labels = document.querySelector('.solar-labels');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const assetURL = (name) =>
    new URL(`../medias/solar/nasa/${name}.glb`, import.meta.url).href;

function init() {
    if (!canvas || !holder || navigator.connection?.saveData) return;
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: 'default'
        });
    } catch (_) {
        root.classList.add('home-hero-3d-fallback');
        return;
    }
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x020407, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, 1, 1, 0, 1, 10000);
    camera.position.set(0, 0, 5000);
    const sky = document.createElement('canvas');
    const nebula = new Image();
    const texture = new THREE.CanvasTexture(sky);
    texture.encoding = THREE.sRGBEncoding;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    scene.background = texture;
    const system = new THREE.Group();
    scene.add(system);
    const sunRadius = 151;
    const sunAnchor = new THREE.Group();
    system.add(sunAnchor);
    const light = new THREE.PointLight(0xffecd1, 2.85, 0, 0);
    light.position.set(0, 0, 50);
    system.add(light, new THREE.AmbientLight(0xb5caff, 0.14));
    const fill = new THREE.DirectionalLight(0xa2c7ff, 0.20);
    fill.position.set(-1, 0.6, 0.75);
    scene.add(fill);
    const time = { value: 0 },
        bodies = [],
        loader = new GLTFLoader();
    let sunModel,
        elapsed = 0,
        last = 0,
        frame = 0,
        visible = true;
    let paused = motion.matches,
        lost = false,
        disposed = false,
        view;
    let loaded = 0,
        failureCount = 0,
        ready = false;
    const orbitalPlane = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0.33, 0, -0.03, 'ZXY')
    );
    const vertex = `varying vec2 vUv; varying vec3 vNormal; varying vec3 vView; varying vec3 vLocal;
        void main(){vUv=uv; vLocal=normalize(position); vec4 p=modelViewMatrix*vec4(position,1.);
        vNormal=normalize(normalMatrix*normal); vView=vec3(0.,0.,1.); gl_Position=projectionMatrix*p;}`;
    const noise = `
        float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float noise3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
    function sunMaterial(map) {
        return new THREE.ShaderMaterial({
            uniforms: { surface: { value: map }, time },
            vertexShader: vertex,
            fragmentShader: `uniform sampler2D surface;uniform float time;
            varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;varying vec3 vLocal;
            ${noise}
            void main(){
                float flow=noise3(vLocal*18.+vec3(0.,time*.12,time*.08));
                vec2 warp=vec2(sin(flow*6.28+time*.12),cos(flow*6.28-time*.1))*.0012;
                vec3 tex=texture2D(surface,vUv+warp).rgb;
                float heat=clamp(tex.g*.68+tex.r*.25+flow*.14,0.,1.);
                vec3 color=mix(vec3(.68,.038,.006),vec3(1.85,.32,.016),smoothstep(.22,.76,heat));
                color=mix(color,vec3(3.4,1.08,.12),smoothstep(.64,.97,heat));
                color=mix(color,vec3(4.,2.22,.59),smoothstep(.915,1.,heat));
                float normal=max(dot(normalize(vNormal),vView),0.);
                color*=.58+.42*normal;
                color+=vec3(2.1,.72,.15)*pow(1.-normal,5.);
                gl_FragColor=vec4(color,1.);
                #include <tonemapping_fragment>
                #include <encodings_fragment>
            }`
        });
    }
    const corona = new THREE.Mesh(
        new THREE.PlaneGeometry(sunRadius * 3.3, sunRadius * 3.3),
        new THREE.ShaderMaterial({
            uniforms: { time },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexShader:
                'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
            fragmentShader: `uniform float time;varying vec2 vUv;
                ${noise}
                void main(){
                    vec2 offset=(vUv-.5)*3.3;
                    float distanceToSun=length(offset)-1.;
                    if(distanceToSun<0. || distanceToSun>.65) discard;
                    vec2 radial=normalize(offset);
                    float flare=noise3(vec3(radial*12.,time*.09));
                    float strands=noise3(vec3(radial*60.,distanceToSun*19.-time*.38));
                    float ripples=noise3(vec3(radial*138.,distanceToSun*43.-time*.76));
                    float plume=pow(flare,4.)*.2+strands*.034+ripples*.018;
                    float tongues=1.-smoothstep(plume*.05,plume,distanceToSun);
                    float glow=exp(-distanceToSun*38.)*.62+exp(-distanceToSun*8.)*.14;
                    vec3 radiance=vec3(1.,.56,.17)*glow+vec3(.85,.38,.13)*tongues*(.18+ripples*.75);
                    gl_FragColor=vec4(radiance,1.);
                }`
        })
    );
    sunAnchor.add(corona);
    function atmosphere(radius) {
        return new THREE.Mesh(
            new THREE.SphereGeometry(radius * 1.025, 48, 24),
            new THREE.ShaderMaterial({
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                vertexShader: vertex,
                fragmentShader: `varying vec3 vNormal;varying vec3 vView;
            void main(){float f=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),4.);gl_FragColor=vec4(vec3(.16,.6,1.),f*.9);}`
            })
        );
    }
    const ringLight = new THREE.Vector3();
    const ringCenter = new THREE.Vector3();
    const ringRadius = { value: 1 };
    function shadeRings(shader) {
        shader.uniforms.ringLight = { value: ringLight };
        shader.uniforms.ringCenter = { value: ringCenter };
        shader.uniforms.ringRadius = ringRadius;
        shader.vertexShader = 'uniform vec3 ringCenter; varying vec3 toPlanet;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n toPlanet = ringCenter - (modelMatrix * vec4(position, 1.)).xyz;'
        );
        shader.fragmentShader = 'uniform vec3 ringLight; uniform float ringRadius; varying vec3 toPlanet;\n' + shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float distanceToAxis = length(cross(toPlanet, ringLight)) / ringRadius;
            float shade = step(0., dot(toPlanet, ringLight)) * (1. - smoothstep(.83, 1.09, distanceToAxis));
            diffuseColor.rgb *= 1. - .67 * shade;`
        );
    }
    async function loadBody(name, spec) {
        try {
            const gltf = await loader.loadAsync(
                assetURL(name === 'sun' ? 'sun-preview' : name)
            );
            if (disposed) return;
            const model = gltf.scene;
            const globe =
                model.children.find(
                    (child) => child.isMesh && !/ring/i.test(child.name)
                ) || model;
            const box = new THREE.Box3().setFromObject(globe),
                size = box.getSize(new THREE.Vector3());
            const wrapper = new THREE.Group();
            wrapper.scale.setScalar(
                ((spec ? spec.radius : sunRadius) * 2) /
                    Math.max(size.x, size.y, size.z)
            );
            wrapper.add(model);
            model.position.sub(box.getCenter(new THREE.Vector3()));
            model.traverse((mesh) => {
                if (!mesh.isMesh) return;
                const materials = Array.isArray(mesh.material)
                    ? mesh.material
                    : [mesh.material];
                materials.forEach((material) => {
                    for (const map of [material.map, material.emissiveMap])
                        if (map)
                            map.anisotropy = Math.min(
                                4,
                                renderer.capabilities.getMaxAnisotropy()
                            );
                    if (name !== 'sun') {
                        material.metalness = 0;
                        material.roughness = 0.88;
                        material.emissive?.set(0);
                        if (name === 'saturn' && /ring/i.test(mesh.name)) material.onBeforeCompile = shadeRings;
                    }
                });
                if (name === 'sun')
                    mesh.material = sunMaterial(
                        materials[0].emissiveMap || materials[0].map
                    );
            });
            if (!spec) {
                sunModel = wrapper;
                sunAnchor.add(wrapper);
            } else {
                const anchor = new THREE.Group(),
                    axis = new THREE.Group();
                axis.quaternion.copy(orbitalPlane);
                // >90 degree obliquity already encodes retrograde spin. Do not reverse twice.
                axis.rotateZ(THREE.MathUtils.degToRad(spec.tilt));
                axis.add(wrapper);
                anchor.add(axis);
                if (name === 'earth') anchor.add(atmosphere(spec.radius));
                system.add(anchor);
                const label = document.createElement('span');
                label.textContent = spec.label;
                labels.append(label);
                bodies.push({ ...spec, anchor, wrapper, label });
            }
            loaded++;
            holder.dataset.models = String(loaded);
        } catch (error) {
            failureCount++;
            holder.dataset.failures = String(failureCount);
            console.warn(`Solar model unavailable: ${name}`, error);
            if (name === 'sun' || name === 'earth')
                root.classList.add('home-hero-3d-fallback');
        }
    }
    function positionLabels() {
        const { width, height, scale, east, south, titleZone, navHeight } = view;
        const slots = [titleZone];
        const planetsOnScreen = bodies.map(body => ({
            left: east + body.anchor.position.x * scale,
            top: south - body.anchor.position.y * scale,
            radius: body.radius * scale,
            depth: body.anchor.position.z,
            label: body.label
        }));
        for (const planet of planetsOnScreen) {
            const { left, top, radius, label, depth } = planet;
            const hiddenBySun = depth < 0 && Math.hypot(left - east, top - south) < sunRadius * scale;
            if (hiddenBySun || top < navHeight || top > height - 45 || left < 8 || left > width - 8) {
                label.hidden = true;
                continue;
            }
            const center = Math.round(Math.max(32, Math.min(left, width - 32)));
            const line = [top - radius - 23, top + radius + 23].find(position => {
                if (position < navHeight + 15 || position > height - 68) return false;
                if (slots.some(box => center + 28 > box.left && center - 28 < box.right && position + 14 > box.top && position - 14 < box.bottom)) return false;
                return !planetsOnScreen.some(other => other !== planet && Math.abs(other.left - center) < other.radius + 25 && Math.abs(other.top - position) < other.radius + 12);
            });
            label.hidden = line === undefined;
            if (label.hidden) continue;
            slots.push({ left: center - 28, right: center + 28, top: line - 14, bottom: line + 14 });
            const transform = 'translate3d(' + center + 'px,' + Math.round(line) + 'px,0) translate(-50%,-50%)';
            if (label.style.transform !== transform) label.style.transform = transform;
        }
    }
    function update() {
        time.value = elapsed;
        const { scale, horizontal, vertical, titleZone } = view;
        let shielded = false;
        for (const body of bodies) {
            const phase = body.phase + elapsed * 0.033 * Math.pow(88 / body.year, 0.45);
            const point = orbitPoint(body.orbit, phase);
            body.anchor.position.set(point.east * horizontal / scale, point.north * vertical / scale, point.depth);
            const centerX = view.east + point.east * horizontal;
            const centerY = view.south - point.north * vertical;
            const margin = body.radius * scale + 12;
            if (centerX + margin > titleZone.left && centerX - margin < titleZone.right &&
                centerY + margin > titleZone.top && centerY - margin < titleZone.bottom) shielded = true;
            if (body.name === 'saturn') {
                ringCenter.copy(body.anchor.position).multiplyScalar(scale).add(system.position);
                ringLight.subVectors(light.position, body.anchor.position).normalize();
                ringRadius.value = body.radius * scale;
            }
            body.wrapper.rotation.y = elapsed * 0.15 * Math.pow(24 / body.day, 0.35);
        }
        if (view.shielded !== shielded) {
            view.title.classList.toggle('shielded', shielded);
            view.shielded = shielded;
        }
        if (!labels.hidden) positionLabels();
        if (sunModel) sunModel.rotation.y = elapsed * 0.011;
    }
    function renderStill() {
        if (!ready || disposed || lost || !visible || document.hidden) return;
        update();
        renderer.render(scene, camera);
    }
    function tick(now) {
        frame = 0;
        if (disposed || lost || !visible || document.hidden || paused) return;
        const interval = view.width < 700 ? 1000 / 30 : 1000 / 60;
        if (last && now - last < interval - 1) return schedule();
        elapsed += last ? Math.min((now - last) / 1000, 0.08) : 0;
        last = now;
        renderStill();
        schedule();
    }
    function schedule() {
        if (
            ready &&
            !frame &&
            !paused &&
            visible &&
            !document.hidden &&
            !lost &&
            !disposed
        )
            frame = requestAnimationFrame(tick);
    }
    function stop() {
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
    }
    function resize() {
        const width = holder.clientWidth;
        const height = holder.clientHeight;
        if (!width || !height || disposed) return;
        const density = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.65 : 1.45, Math.sqrt(3200000 / (width * height)));
        view = frameSystem(width, height);
        view.navHeight = document.getElementById('headNav').offsetHeight;
        const title = document.querySelector('.solar-copy:not([hidden])');
        view.title = title;
        view.titleZone = { left: title.offsetLeft, right: title.offsetLeft + title.offsetWidth, top: title.offsetTop, bottom: title.offsetTop + title.offsetHeight };
        renderer.setPixelRatio(density);
        renderer.setSize(width, height, false);
        camera.right = width;
        camera.top = height;
        camera.updateProjectionMatrix();
        system.position.set(view.east, height - view.south, 0);
        system.scale.setScalar(view.scale);
        paintSky(sky, nebula, view, planets, sunRadius, density);
        texture.needsUpdate = true;
        renderStill();
    }
    function setPaused(value) {
        paused = value;
        button?.setAttribute('aria-pressed', String(!paused));
        button?.setAttribute(
            'aria-label',
            paused ? '播放太阳系动画' : '暂停太阳系动画'
        );
        if (button) {
            button.title = paused ? '播放动画' : '暂停动画';
        }
        stop();
        renderStill();
        schedule();
    }
    button?.addEventListener('click', () => setPaused(!paused));
    labelsButton?.addEventListener('click', () => {
        labels.hidden = !labels.hidden;
        labelsButton.setAttribute('aria-pressed', String(!labels.hidden));
        renderStill();
    });
    motion.addEventListener('change', (e) => setPaused(e.matches));
    const observer = new IntersectionObserver(
        (entries) => {
            visible = entries[0].isIntersecting;
            stop();
            if (visible) {
                renderStill();
                schedule();
            }
        },
        { threshold: 0 }
    );
    observer.observe(holder);
    document.addEventListener('visibilitychange', () => {
        stop();
        if (!document.hidden) {
            renderStill();
            schedule();
        }
    });
    const sizeObserver = new ResizeObserver(() => {
        if (view && (view.width !== holder.clientWidth || view.height !== holder.clientHeight)) resize();
    });
    sizeObserver.observe(holder);
    canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        lost = true;
        stop();
        root.classList.remove('home-hero-3d-ready');
        root.classList.add('home-hero-3d-fallback');
    });
    canvas.addEventListener('webglcontextrestored', () => {
        lost = false;
        root.classList.remove('home-hero-3d-fallback');
        if (ready) root.classList.add('home-hero-3d-ready');
        renderStill();
        schedule();
    });
    window.addEventListener('pagehide', (e) => {
        stop();
        if (!e.persisted) {
            disposed = true;
            observer.disconnect();
            sizeObserver.disconnect();
            texture.dispose();
            scene.traverse((obj) => {
                obj.geometry?.dispose();
                for (const m of obj.material
                    ? Array.isArray(obj.material)
                        ? obj.material
                        : [obj.material]
                    : []) {
                    for (const value of Object.values(m))
                        if (value?.isTexture) value.dispose();
                    m.dispose();
                }
            });
            renderer.dispose();
        }
    });
    window.addEventListener('pageshow', () => {
        last = 0;
        schedule();
    });
    nebula.src = new URL('../medias/solar/sky.webp', import.meta.url).href;
    setPaused(paused);
    // The first solar texture is small. Upgrade its map without rebuilding the scene.
    async function upgradeSun() {
        try {
            const detail = await loader.loadAsync(assetURL('sun'));
            let map;
            detail.scene.traverse((mesh) => {
                if (!mesh.isMesh) return;
                map = mesh.material.emissiveMap || mesh.material.map || map;
                mesh.geometry.dispose();
                mesh.material.dispose();
            });
            if (!map) return;
            if (disposed) {
                map.dispose();
                return;
            }
            map.anisotropy = Math.min(
                4,
                renderer.capabilities.getMaxAnisotropy()
            );
            sunModel.traverse((mesh) => {
                if (!mesh.isMesh) return;
                mesh.material.uniforms.surface.value.dispose();
                mesh.material.uniforms.surface.value = map;
            });
            holder.dataset.detail = 'ready';
            renderStill();
        } catch (_) {
            // The low-bandwidth solar model remains fully usable if detail fails.
            holder.dataset.detail = 'fallback';
        }
    }
    async function bootstrap() {
        await Promise.all([
            nebula.decode().catch(() => {}),
            loadBody('sun'),
            ...planets.map(planet => loadBody(planet.name, planet))
        ]);
        if (disposed || !sunModel || !bodies.some(body => body.name === 'earth')) return;
        bodies.sort((first, second) => second.radius - first.radius);
        ready = true;
        resize();
        root.classList.add('home-hero-3d-ready');
        performance.mark('solar-ready');
        schedule();
        upgradeSun();
    }
    bootstrap();
    window.__solarHero = {
        capture: () => {
            renderer.render(scene, camera);
            return canvas.toDataURL('image/png');
        },
        snapshot: () => ({
            ready,
            loaded,
            failureCount,
            paused,
            elapsed,
            visible,
            frames: renderer.info.render.frame,
            sun: sunAnchor.getWorldPosition(new THREE.Vector3()).toArray(),
            planets: bodies.map((b) => ({
                name: b.name,
                position: b.anchor.position.toArray(),
                spin: b.wrapper.rotation.y
            }))
        })
    };
}
init();
