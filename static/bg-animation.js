/* ============================================================
   PokéVision — Background Canvas Animation
   Draws: twinkling star particles + floating mini Pokéballs
          + shooting stars + sparkle bursts
   ============================================================ */

(function () {
    'use strict';

    const canvas = document.getElementById('bg-canvas');
    const ctx    = canvas.getContext('2d');

    /* ── Resize handling ────────────────────────────────── */
    function resize() {
        canvas.width  = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', () => {
        resize();
        initParticles();
    });

    /* ── Helpers ────────────────────────────────────────── */
    function rand(min, max) { return Math.random() * (max - min) + min; }
    function randInt(min, max) { return Math.floor(rand(min, max)); }

    /* ════════════════════════════════════════════════════
       STAR PARTICLES
    ════════════════════════════════════════════════════ */
    const STAR_COUNT = 140;
    let stars = [];

    class Star {
        constructor() { this.reset(true); }

        reset(initial = false) {
            this.x     = rand(0, canvas.width);
            this.y     = initial ? rand(0, canvas.height) : rand(-10, canvas.height);
            this.r     = rand(0.4, 2.2);
            this.alpha = rand(0.15, 0.85);
            this.speed = rand(0.06, 0.22);
            this.dx    = rand(-0.08, 0.08);
            this.twinkleSpeed = rand(0.005, 0.025);
            this.twinkleDir   = 1;
            const tints = ['255,255,255', '200,210,255', '255,245,180', '180,230,255'];
            this.color  = tints[randInt(0, tints.length)];
        }

        update() {
            this.y     += this.speed;
            this.x     += this.dx;
            this.alpha += this.twinkleSpeed * this.twinkleDir;

            if (this.alpha >= 0.85 || this.alpha <= 0.08) {
                this.twinkleDir *= -1;
            }

            if (this.y > canvas.height + 10 || this.x < -10 || this.x > canvas.width + 10) {
                this.reset();
                this.y = -5;
            }
        }

        draw() {
            ctx.save();
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${this.color}, ${this.alpha.toFixed(2)})`;
            ctx.shadowBlur  = this.r * 3;
            ctx.shadowColor = `rgba(${this.color}, 0.6)`;
            ctx.fill();
            ctx.restore();
        }
    }

    /* ════════════════════════════════════════════════════
       SHOOTING STARS (occasional)
    ════════════════════════════════════════════════════ */
    let shootingStars = [];

    class ShootingStar {
        constructor() { this.reset(); }

        reset() {
            this.x     = rand(canvas.width * 0.1, canvas.width * 0.9);
            this.y     = rand(0, canvas.height * 0.4);
            this.len   = rand(80, 200);
            this.speed = rand(8, 18);
            this.angle = rand(20, 45) * (Math.PI / 180);
            this.alpha = 1;
            this.active= true;
        }

        update() {
            this.x    += Math.cos(this.angle) * this.speed;
            this.y    += Math.sin(this.angle) * this.speed;
            this.alpha -= 0.025;
            if (this.alpha <= 0 || this.x > canvas.width + 50 || this.y > canvas.height + 50) {
                this.active = false;
            }
        }

        draw() {
            const tailX = this.x - Math.cos(this.angle) * this.len;
            const tailY = this.y - Math.sin(this.angle) * this.len;
            const grad  = ctx.createLinearGradient(tailX, tailY, this.x, this.y);
            grad.addColorStop(0, `rgba(255,255,255,0)`);
            grad.addColorStop(1, `rgba(255,255,255,${this.alpha.toFixed(2)})`);

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(this.x, this.y);
            ctx.strokeStyle = grad;
            ctx.lineWidth   = 1.5;
            ctx.shadowBlur  = 6;
            ctx.shadowColor = `rgba(200,220,255, 0.8)`;
            ctx.stroke();
            ctx.restore();
        }
    }

    /* ════════════════════════════════════════════════════
       MINI POKÉBALL PARTICLES
    ════════════════════════════════════════════════════ */
    const POKEBALL_COUNT = 8;
    let pokeballs = [];

    class MiniPokeball {
        constructor() { this.reset(true); }

        reset(initial = false) {
            this.r      = rand(10, 26);
            this.x      = rand(this.r, canvas.width - this.r);
            this.y      = initial
                        ? rand(0, canvas.height)
                        : canvas.height + this.r + 10;
            this.vy     = -rand(0.4, 1.1);
            this.vx     = rand(-0.25, 0.25);
            this.rot    = rand(0, Math.PI * 2);
            this.rotSpeed = rand(-0.012, 0.012);
            this.alpha  = rand(0.06, 0.18);
        }

        update() {
            this.y   += this.vy;
            this.x   += this.vx;
            this.rot += this.rotSpeed;

            if (this.y < -this.r * 2) {
                this.reset();
            }
            if (this.x < -this.r || this.x > canvas.width + this.r) {
                this.vx *= -1;
            }
        }

        draw() {
            ctx.save();
            ctx.globalAlpha = this.alpha;
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rot);

            const r = this.r;

            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.clip();

            // Top half — red
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(-r, -r, r * 2, r);

            // Bottom half — white
            ctx.fillStyle = '#e5e7eb';
            ctx.fillRect(-r, 0, r * 2, r);

            // Middle band
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(-r, -2, r * 2, 4);

            // Center button
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
            ctx.strokeStyle = '#1a1a1a';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Outer circle border
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.15)';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.restore();
        }
    }

    /* ════════════════════════════════════════════════════
       SPARKLE BURST (random rare flares)
    ════════════════════════════════════════════════════ */
    let sparkles = [];

    class Sparkle {
        constructor(x, y) {
            this.x     = x;
            this.y     = y;
            this.alpha = rand(0.5, 1);
            this.size  = rand(1, 4);
            const angle = rand(0, Math.PI * 2);
            const speed = rand(0.5, 2);
            this.vx    = Math.cos(angle) * speed;
            this.vy    = Math.sin(angle) * speed;
            this.life  = 1;
            this.decay = rand(0.015, 0.04);
        }

        update() {
            this.x    += this.vx;
            this.y    += this.vy;
            this.life -= this.decay;
            this.vx   *= 0.97;
            this.vy   *= 0.97;
        }

        draw() {
            ctx.save();
            ctx.globalAlpha = Math.max(0, this.life * this.alpha);
            ctx.beginPath();
            const s = this.size;
            ctx.moveTo(this.x, this.y - s * 2);
            ctx.lineTo(this.x + s * 0.4, this.y - s * 0.4);
            ctx.lineTo(this.x + s * 2, this.y);
            ctx.lineTo(this.x + s * 0.4, this.y + s * 0.4);
            ctx.lineTo(this.x, this.y + s * 2);
            ctx.lineTo(this.x - s * 0.4, this.y + s * 0.4);
            ctx.lineTo(this.x - s * 2, this.y);
            ctx.lineTo(this.x - s * 0.4, this.y - s * 0.4);
            ctx.closePath();
            ctx.fillStyle = `hsl(${rand(40, 60)}, 100%, 80%)`;
            ctx.fill();
            ctx.restore();
        }

        get dead() { return this.life <= 0; }
    }

    /* ── Init all particles ────────────────────────────── */
    function initParticles() {
        stars     = Array.from({ length: STAR_COUNT }, () => new Star());
        pokeballs = Array.from({ length: POKEBALL_COUNT }, () => new MiniPokeball());
    }

    initParticles();

    /* ── Shooting star timer ───────────────────────────── */
    let lastShoot = 0;
    const SHOOT_INTERVAL_MIN = 4000;
    const SHOOT_INTERVAL_MAX = 12000;
    let nextShoot = rand(SHOOT_INTERVAL_MIN, SHOOT_INTERVAL_MAX);

    /* ── Sparkle burst timer ───────────────────────────── */
    let lastSparkle = 0;
    const SPARKLE_INTERVAL = 3500;

    /* ── Main animation loop ───────────────────────────── */
    let lastTime = 0;

    function animate(time) {
        requestAnimationFrame(animate);

        lastTime = time;

        // Clear with a slight trail effect for comet glow
        ctx.fillStyle = 'rgba(13,15,26, 0.18)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        /* Stars */
        for (const s of stars) {
            s.update();
            s.draw();
        }

        /* Pokéballs */
        for (const p of pokeballs) {
            p.update();
            p.draw();
        }

        /* Shooting stars */
        if (time - lastShoot > nextShoot) {
            shootingStars.push(new ShootingStar());
            lastShoot  = time;
            nextShoot  = rand(SHOOT_INTERVAL_MIN, SHOOT_INTERVAL_MAX);
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
            shootingStars[i].update();
            shootingStars[i].draw();
            if (!shootingStars[i].active) shootingStars.splice(i, 1);
        }

        /* Sparkle bursts */
        if (time - lastSparkle > SPARKLE_INTERVAL) {
            const sx = rand(0, canvas.width);
            const sy = rand(0, canvas.height * 0.7);
            for (let i = 0; i < 12; i++) {
                sparkles.push(new Sparkle(sx, sy));
            }
            lastSparkle = time;
        }

        for (let i = sparkles.length - 1; i >= 0; i--) {
            sparkles[i].update();
            sparkles[i].draw();
            if (sparkles[i].dead) sparkles.splice(i, 1);
        }
    }

    requestAnimationFrame(animate);

})();
