/**
 * Ambient weather effects across the top of the page, driven by the active
 * theme (body[data-theme]). One canvas, one rAF loop; the particle set is
 * rebuilt whenever the theme changes. Respects prefers-reduced-motion (draws a
 * single static frame) and pauses when the tab is hidden.
 *
 *   sunny  -> warm sun glow + slow rising light motes
 *   rainy  -> falling rain streaks
 *   cloudy -> drifting cloud wisps
 *   snowy  -> falling snowflakes
 *   night  -> twinkling stars + wandering fireflies
 */


const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)");
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

function initThemeEffects() {
    const canvas = document.getElementById("theme-fx");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    // Sprites pre-rendered once so the per-frame loop does no shadow-blur or
    // gradient allocation -- it only drawImage()s these.
    const makeSprite = (size, paint) => {
        const c = document.createElement("canvas");
        c.width = c.height = size;
        paint(c.getContext("2d"), size);
        return c;
    };
    const SNOW_R = 4, SNOW_PAD = 8; // flake radius + blur padding in the sprite
    const snowSprite = makeSprite(SNOW_PAD * 2, (x) => {
        x.fillStyle = "rgba(255,255,255,0.95)";
        x.shadowColor = "rgba(60,80,110,0.55)";
        x.shadowBlur = 3;
        x.beginPath(); x.arc(SNOW_PAD, SNOW_PAD, SNOW_R, 0, TAU); x.fill();
    });
    const radialSprite = (size, rgbPrefix) => makeSprite(size, (x) => {
        const r = size / 2;
        const g = x.createRadialGradient(r, r, 0, r, r, r);
        g.addColorStop(0, rgbPrefix + "1)");
        g.addColorStop(1, rgbPrefix + "0)");
        x.fillStyle = g; x.fillRect(0, 0, size, size);
    });
    const FLY_G = 10;
    const flySprite = radialSprite(FLY_G * 2, "rgba(199,240,106,");
    const CLOUD_R = 128;
    const cloudSprite = radialSprite(CLOUD_R * 2, "rgba(90,110,145,");

    let w = 0, h = 0, dpr = 1;
    let sunGradient = null; // cached per resize/mode, not rebuilt each frame
    let mode = null;
    let particles = [];
    let rafId = null;
    let last = 0;
    let t = 0;

    const readTheme = () => document.body.getAttribute("data-theme") || "cloudy";

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        build();
    }

    // Build the particle set for the current mode, scaled to the canvas area.
    function build() {
        particles = [];
        if (!w || !h) return;
        const area = w * h;
        if (mode === "snowy") {
            const n = Math.round(area / 9000);
            for (let i = 0; i < n; i++) particles.push({
                x: rand(0, w), y: rand(0, h), r: rand(1.2, 3.6),
                vy: rand(25, 70), sway: rand(0.4, 1.2), amp: rand(6, 16), phase: rand(0, TAU),
            });
        } else if (mode === "rainy") {
            const n = Math.round(area / 7000);
            for (let i = 0; i < n; i++) particles.push({
                x: rand(0, w), y: rand(0, h), len: rand(9, 22), vy: rand(420, 680),
            });
        } else if (mode === "sunny") {
            const n = Math.round(area / 16000);
            for (let i = 0; i < n; i++) particles.push({
                x: rand(0, w), y: rand(0, h), r: rand(1.5, 4),
                vx: rand(-8, 10), vy: rand(-16, -5), a: rand(0.3, 0.7), phase: rand(0, TAU),
            });
            sunGradient = ctx.createRadialGradient(
                w * 0.85, -40, 20, w * 0.85, -40, Math.max(w, h) * 0.5);
            sunGradient.addColorStop(0, "rgba(255,196,80,0.38)");
            sunGradient.addColorStop(0.45, "rgba(255,200,90,0.13)");
            sunGradient.addColorStop(1, "rgba(255,200,90,0)");
        } else if (mode === "night") {
            const stars = Math.round(area / 6500);
            for (let i = 0; i < stars; i++) particles.push({
                kind: "star", x: rand(0, w), y: rand(0, h * 0.85),
                r: rand(0.5, 1.6), tw: rand(1.4, 4), phase: rand(0, TAU),
            });
            const flies = Math.max(6, Math.round(area / 85000));
            for (let i = 0; i < flies; i++) particles.push({
                kind: "fly", x: rand(0, w), y: rand(0, h),
                vx: rand(-18, 18), vy: rand(-12, 12), r: rand(1.4, 2.6), phase: rand(0, TAU),
            });
        } else if (mode === "cloudy") {
            const n = Math.max(4, Math.round(w / 260));
            for (let i = 0; i < n; i++) particles.push({
                x: rand(0, w), y: rand(h * 0.08, h * 0.7), r: rand(80, 170),
                vx: rand(4, 13), a: rand(0.14, 0.26),
            });
        }
    }

    function step(dt) {
        t += dt;
        ctx.clearRect(0, 0, w, h);

        if (mode === "snowy") {
            // White flake sprite (soft shadow baked in once); scale to p.r.
            for (const p of particles) {
                p.y += p.vy * dt;
                p.x += Math.sin(t * p.sway + p.phase) * p.amp * dt;
                if (p.y - p.r > h) { p.y = -p.r; p.x = rand(0, w); }
                const s = (p.r / SNOW_R) * snowSprite.width;
                ctx.drawImage(snowSprite, p.x - s / 2, p.y - s / 2, s, s);
            }
        } else if (mode === "rainy") {
            ctx.strokeStyle = "rgba(80,115,160,0.5)";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            for (const p of particles) {
                p.y += p.vy * dt;
                if (p.y - p.len > h) { p.y = -p.len; p.x = rand(0, w); }
                ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + p.len);
            }
            ctx.stroke();
        } else if (mode === "sunny") {
            if (sunGradient) { ctx.fillStyle = sunGradient; ctx.fillRect(0, 0, w, h); }
            for (const p of particles) {
                p.x += p.vx * dt; p.y += p.vy * dt;
                if (p.y < -5) { p.y = h + 5; p.x = rand(0, w); }
                if (p.x < -5) p.x = w + 5; else if (p.x > w + 5) p.x = -5;
                const a = p.a * (0.6 + 0.4 * Math.sin(t * 1.5 + p.phase));
                ctx.fillStyle = `rgba(245,165,40,${Math.max(0, a)})`;
                ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
            }
        } else if (mode === "night") {
            for (const p of particles) {
                if (p.kind === "star") {
                    const a = 0.3 + 0.7 * Math.abs(Math.sin(t / p.tw + p.phase));
                    ctx.fillStyle = `rgba(255,255,255,${a})`;
                    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
                } else {
                    p.vx = Math.max(-26, Math.min(26, p.vx + rand(-24, 24) * dt));
                    p.vy = Math.max(-18, Math.min(18, p.vy + rand(-24, 24) * dt));
                    p.x += p.vx * dt; p.y += p.vy * dt;
                    if (p.x < 0 || p.x > w) p.vx *= -1;
                    if (p.y < 0 || p.y > h) p.vy *= -1;
                    p.x = Math.max(0, Math.min(w, p.x));
                    p.y = Math.max(0, Math.min(h, p.y));
                    const a = Math.max(0, 0.35 + 0.45 * Math.sin(t * 3 + p.phase));
                    const gr = p.r * 4, d = gr * 2;
                    ctx.globalAlpha = a;
                    ctx.drawImage(flySprite, p.x - gr, p.y - gr, d, d);
                    ctx.globalAlpha = 1;
                }
            }
        } else if (mode === "cloudy") {
            for (const p of particles) {
                p.x += p.vx * dt;
                if (p.x - p.r > w) { p.x = -p.r; p.y = rand(h * 0.08, h * 0.7); }
                ctx.globalAlpha = p.a;
                ctx.drawImage(cloudSprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
                ctx.globalAlpha = 1;
            }
        }
    }

    function frame(ts) {
        const now = ts / 1000;
        let dt = last ? now - last : 0.016;
        last = now;
        if (dt > 0.05) dt = 0.05; // clamp after a tab switch / long pause
        step(dt);
        rafId = requestAnimationFrame(frame);
    }

    function start() {
        if (rafId == null && !REDUCED.matches && !document.hidden) {
            last = 0;
            rafId = requestAnimationFrame(frame);
        }
    }

    function stop() {
        if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
    }

    function applyMode() {
        mode = readTheme();
        build();
        stop();
        if (REDUCED.matches) step(0); // single calm frame, no loop
        else start();
    }

    new MutationObserver(applyMode).observe(document.body, {
        attributes: true, attributeFilter: ["data-theme"],
    });
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    if (REDUCED.addEventListener) REDUCED.addEventListener("change", applyMode);

    resize();
    applyMode();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initThemeEffects);
} else {
    initThemeEffects();
}
