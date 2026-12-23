// =========================
// FESTIVE SEASON DECORATIONS
// =========================
// Santa hat on the logo, gentle snow, and a greeting banner — shown
// only from 15 December to 7 January (Nigeria time), then it all
// switches itself off. On 31 Dec and 1 Jan the banner becomes a
// Happy New Year message with a short confetti burst.
//
// To remove it for good: delete festive.js and festive.css, and the
// <script src="festive.js"> line from each page.
//
// Preview any time: add ?festive=season or ?festive=newyear to a page link.

(function () {
    // ---- Is it the season? ----
    function lagosDate() {
        const parts = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Africa/Lagos", year: "numeric", month: "numeric", day: "numeric"
        }).formatToParts(new Date());
        const get = (type) => Number(parts.find((p) => p.type === type).value);
        return { year: get("year"), month: get("month"), day: get("day") };
    }

    const today = lagosDate();
    const preview = new URLSearchParams(location.search).get("festive");

    const inSeason = (today.month === 12 && today.day >= 15) || (today.month === 1 && today.day <= 7);
    const isNewYear = (today.month === 12 && today.day === 31) || (today.month === 1 && today.day === 1);

    const mode = preview === "newyear" ? "newyear"
        : preview === "season" ? "season"
        : !inSeason ? null
        : isNewYear ? "newyear" : "season";

    if (!mode) return;

    // The year being welcomed: next year in December, this year in January
    const newYear = today.month === 12 ? today.year + 1 : today.year;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isSmallScreen = window.matchMedia("(max-width: 768px)").matches;

    // ---- Styles (loaded only when the season is on) ----
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "festive.css";
    document.head.appendChild(css);

    // Safe storage: private browsing can block it
    const store = {
        get(key) { try { return localStorage.getItem(key); } catch { return null; } },
        set(key, value) { try { localStorage.setItem(key, value); } catch { /* ignore */ } },
        getSession(key) { try { return sessionStorage.getItem(key); } catch { return null; } },
        setSession(key, value) { try { sessionStorage.setItem(key, value); } catch { /* ignore */ } }
    };

    function start() {
        addSantaHat();
        addBanner();
        if (!reduceMotion) startSnow();
        if (mode === "newyear" && !reduceMotion && !store.getSession(`fss-confetti-${newYear}`)) {
            store.setSession(`fss-confetti-${newYear}`, "1"); // once per visit, not on every page
            setTimeout(confettiBurst, 500);
        }
    }

    // =========================
    // SANTA HAT ON THE LOGO
    // =========================
    function addSantaHat() {
        const logo = document.querySelector(".navbar .logo");
        if (!logo || logo.querySelector(".festive-hat")) return;

        logo.classList.add("festive-logo");
        logo.insertAdjacentHTML("beforeend", `
<svg class="festive-hat" viewBox="0 0 64 56" aria-hidden="true">
    <path d="M8 40 C14 18 30 4 50 8 C56 9 60 14 58 20 C52 16 44 16 40 22 C36 28 38 36 40 40 Z" fill="#d62828"/>
    <path d="M40 22 C44 16 52 16 58 20" fill="none" stroke="#a4161a" stroke-width="2"/>
    <rect x="4" y="36" width="42" height="12" rx="6" fill="#ffffff" stroke="#e5e7eb" stroke-width="1"/>
    <circle cx="57" cy="22" r="6" fill="#ffffff" stroke="#e5e7eb" stroke-width="1"/>
</svg>`);
    }

    // =========================
    // GREETING BANNER
    // =========================
    function addBanner() {
        const dismissKey = `fss-festive-banner-${mode}-${newYear}`;
        if (store.get(dismissKey)) return;

        const message = mode === "newyear"
            ? `🎆 Happy New Year ${newYear}! Thank you for travelling with FSS Transport.`
            : `🎄 Season's Greetings and Happy New Year from FSS Transport!`;

        const banner = document.createElement("div");
        banner.className = "festive-banner";
        banner.setAttribute("role", "status");
        banner.innerHTML = `
            <span class="festive-banner-text"></span>
            <button type="button" class="festive-banner-close" aria-label="Close greeting">✕</button>`;
        banner.querySelector(".festive-banner-text").textContent = message;

        banner.querySelector(".festive-banner-close").addEventListener("click", () => {
            store.set(dismissKey, "1");
            banner.classList.add("closing");
            setTimeout(() => banner.remove(), 300);
        });

        document.body.appendChild(banner);
        requestAnimationFrame(() => banner.classList.add("shown"));
    }

    // =========================
    // SNOW
    // =========================
    function startSnow() {
        const canvas = document.createElement("canvas");
        canvas.className = "festive-snow";
        canvas.setAttribute("aria-hidden", "true");
        document.body.appendChild(canvas);

        const ctx = canvas.getContext("2d");
        const count = isSmallScreen ? 22 : 45;
        let width = 0, height = 0, ratio = 1;
        let flakes = [];
        let running = true;
        let last = 0;

        function resize() {
            ratio = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = width * ratio;
            canvas.height = height * ratio;
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        }

        function makeFlake(startAnywhere) {
            return {
                x: Math.random() * width,
                y: startAnywhere ? Math.random() * height : -10,
                r: 1.5 + Math.random() * 2.5,              // size
                speed: 18 + Math.random() * 30,            // pixels per second
                drift: 10 + Math.random() * 20,            // side-to-side sway
                phase: Math.random() * Math.PI * 2,
                alpha: 0.5 + Math.random() * 0.4
            };
        }

        resize();
        flakes = Array.from({ length: count }, () => makeFlake(true));
        window.addEventListener("resize", resize);

        // Stop drawing when the tab is hidden (saves battery)
        document.addEventListener("visibilitychange", () => {
            running = !document.hidden;
            if (running) { last = 0; requestAnimationFrame(draw); }
        });

        function draw(time) {
            if (!running) return;
            const seconds = last ? Math.min((time - last) / 1000, 0.05) : 0;
            last = time;

            ctx.clearRect(0, 0, width, height);
            for (const f of flakes) {
                f.y += f.speed * seconds;
                f.phase += seconds;
                const x = f.x + Math.sin(f.phase) * f.drift;

                if (f.y > height + 10) Object.assign(f, makeFlake(false));

                ctx.beginPath();
                ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(160, 205, 235, ${f.alpha})`;
                ctx.fill();
            }
            requestAnimationFrame(draw);
        }
        requestAnimationFrame(draw);
    }

    // =========================
    // NEW YEAR CONFETTI (a short burst, then gone)
    // =========================
    function confettiBurst() {
        const canvas = document.createElement("canvas");
        canvas.className = "festive-confetti";
        canvas.setAttribute("aria-hidden", "true");
        document.body.appendChild(canvas);

        const ctx = canvas.getContext("2d");
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const width = window.innerWidth, height = window.innerHeight;
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

        const colours = ["#08b6d6", "#081f5c", "#f5b700", "#d62828", "#16a34a", "#ffffff"];
        const pieces = Array.from({ length: isSmallScreen ? 70 : 140 }, () => ({
            x: width / 2 + (Math.random() - 0.5) * width * 0.3,
            y: height * 0.35,
            vx: (Math.random() - 0.5) * 900,
            vy: -300 - Math.random() * 600,
            size: 5 + Math.random() * 6,
            spin: Math.random() * Math.PI,
            spinSpeed: (Math.random() - 0.5) * 12,
            colour: colours[Math.floor(Math.random() * colours.length)]
        }));

        const duration = 3200;
        let startTime = 0, last = 0;

        function draw(time) {
            if (!startTime) { startTime = time; last = time; }
            const seconds = Math.min((time - last) / 1000, 0.05);
            last = time;
            const elapsed = time - startTime;

            ctx.clearRect(0, 0, width, height);
            ctx.globalAlpha = Math.max(0, 1 - Math.max(0, elapsed - duration + 800) / 800);

            for (const p of pieces) {
                p.vy += 900 * seconds;          // gravity
                p.vx *= 0.99;
                p.x += p.vx * seconds;
                p.y += p.vy * seconds;
                p.spin += p.spinSpeed * seconds;

                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.spin);
                ctx.fillStyle = p.colour;
                ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
                ctx.restore();
            }

            if (elapsed < duration) requestAnimationFrame(draw);
            else canvas.remove();
        }
        requestAnimationFrame(draw);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start);
    } else {
        start();
    }
})();