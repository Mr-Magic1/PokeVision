/* ============================================================
   PokéVision — Main JavaScript
   Handles: upload, prediction, PokéAPI stat fetch, UI rendering
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {

    /* ── DOM references ─────────────────────────────────── */
    const tabBtns         = document.querySelectorAll(".tab-btn");
    const inputGroups     = document.querySelectorAll(".input-group");
    const uploadTypeInput = document.getElementById("upload_type");
    const fileUpload      = document.getElementById("file-upload");
    const fileNameDisplay = document.getElementById("file-name");
    const form            = document.getElementById("prediction-form");
    const dropZone        = document.getElementById("drop-zone");

    const uploadCard       = document.getElementById("upload-card");
    const loadingContainer = document.getElementById("loading-container");
    const resultContainer  = document.getElementById("result-container");
    const submitBtn        = document.getElementById("submit-btn");
    const resetBtn         = document.getElementById("reset-btn");

    /* ── Tab switching ──────────────────────────────────── */
    tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            tabBtns.forEach(b => {
                b.classList.remove("active");
                b.setAttribute("aria-selected", "false");
            });
            btn.classList.add("active");
            btn.setAttribute("aria-selected", "true");

            const target = btn.getAttribute("data-target");
            uploadTypeInput.value = target;

            inputGroups.forEach(group => {
                if (group.id === `${target}-input`) {
                    group.classList.add("active");
                } else {
                    group.classList.remove("active");
                }
            });
        });
    });

    /* ── File name display ──────────────────────────────── */
    fileUpload.addEventListener("change", (e) => {
        if (e.target.files.length > 0) {
            fileNameDisplay.textContent = e.target.files[0].name;
        } else {
            fileNameDisplay.textContent = "Drop an image or click to browse";
        }
    });

    /* ── Drag & drop on the label ───────────────────────── */
    if (dropZone) {
        dropZone.addEventListener("dragover", (e) => {
            e.preventDefault();
            dropZone.classList.add("dragging");
        });
        dropZone.addEventListener("dragleave", () => {
            dropZone.classList.remove("dragging");
        });
        dropZone.addEventListener("drop", (e) => {
            e.preventDefault();
            dropZone.classList.remove("dragging");
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                fileUpload.files = files;
                fileNameDisplay.textContent = files[0].name;
                uploadTypeInput.value = "local";
            }
        });
    }

    /* ── Form submission ────────────────────────────────── */
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Hide upload, show loading
        uploadCard.classList.add("hidden");
        loadingContainer.classList.remove("hidden");
        submitBtn.disabled = true;

        const formData = new FormData(form);

        try {
            const response = await fetch("/predict", {
                method: "POST",
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Something went wrong during prediction.");
            }

            // ── Populate basic result ──────────────────────
            document.getElementById("preview-image").src = data.image_base64;
            document.getElementById("pokemon-name").textContent = data.pokemon;

            const rawConf = parseFloat(data.confidence);
            document.getElementById("confidence-score").textContent = `${rawConf.toFixed(1)}%`;

            // Hide loading, show result
            loadingContainer.classList.add("hidden");
            resultContainer.classList.remove("hidden");

            // Animate confidence bar after paint
            requestAnimationFrame(() => {
                setTimeout(() => {
                    document.getElementById("confidence-bar").style.width = `${rawConf}%`;
                }, 120);
            });

            // ── Fetch full PokéAPI data ────────────────────
            await fetchPokemonData(data.pokemon);

        } catch (error) {
            showError(error.message);
        }
    });

    /* ── Reset button ───────────────────────────────────── */
    resetBtn.addEventListener("click", resetUI);

    /* ─────────────────────────────────────────────────────
       fetchPokemonData — pulls everything from PokéAPI
    ───────────────────────────────────────────────────── */
    async function fetchPokemonData(name) {
        const safeName = name.toLowerCase()
            .replace(/[^a-z0-9-]/g, '')
            .replace(/\s+/g, '-');

        try {
            const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${safeName}`);
            if (!res.ok) throw new Error("Not found in PokéAPI");

            const poke = await res.json();

            // ── National number ────────────────────────────
            document.getElementById("pokemon-number").textContent =
                `#${String(poke.id).padStart(3, "0")}`;

            // ── Types ──────────────────────────────────────
            const typesHtml = poke.types.map(t =>
                `<span class="type-badge type-${t.type.name}">${t.type.name}</span>`
            ).join('');
            document.getElementById("pokemon-types").innerHTML = typesHtml;

            // ── Height & Weight ────────────────────────────
            const heightM  = (poke.height / 10).toFixed(1);
            const weightKg = (poke.weight / 10).toFixed(1);
            document.getElementById("pokemon-height").textContent = `${heightM} m`;
            document.getElementById("pokemon-weight").textContent = `${weightKg} kg`;

            // ── Base experience ────────────────────────────
            document.getElementById("pokemon-exp").textContent =
                poke.base_experience ?? "—";

            // ── Official sprite ────────────────────────────
            const officialArt = poke.sprites?.other?.["official-artwork"]?.front_default
                              || poke.sprites?.front_default;
            if (officialArt) {
                document.getElementById("official-sprite").src = officialArt;
                document.getElementById("pokemon-official-sprite").classList.remove("hidden");
            }

            // ── Abilities ──────────────────────────────────
            renderAbilities(poke.abilities);

            // ── Base stats ─────────────────────────────────
            renderStats(poke.stats);

            // ── Moves ──────────────────────────────────────
            renderMoves(poke.moves);

        } catch (err) {
            console.warn("PokéAPI fetch failed:", err.message);
        }
    }

    /* ─────────────────────────────────────────────────────
       renderAbilities
    ───────────────────────────────────────────────────── */
    function renderAbilities(abilities) {
        const container = document.getElementById("pokemon-abilities-list");
        const card      = document.getElementById("abilities-card");

        container.innerHTML = abilities.map(a => {
            const label = a.ability.name.replace(/-/g, ' ');
            const hidden = a.is_hidden;
            return `<span class="ability-pill${hidden ? ' hidden-ability' : ''}">✦ ${label}</span>`;
        }).join('');

        card.classList.remove("hidden");
    }

    /* ─────────────────────────────────────────────────────
       renderStats — full bar + color coding
    ───────────────────────────────────────────────────── */
    const STAT_LABELS = {
        "hp":               "HP",
        "attack":           "Attack",
        "defense":          "Defense",
        "special-attack":   "Sp. Attack",
        "special-defense":  "Sp. Defense",
        "speed":            "Speed"
    };

    function getBarClass(val) {
        if (val < 50)  return "low";
        if (val < 80)  return "medium";
        if (val < 120) return "high";
        return "max";
    }

    function renderStats(stats) {
        const container = document.getElementById("pokemon-base-stats");
        const card      = document.getElementById("stats-card");
        const totalEl   = document.getElementById("stat-total");

        let total = 0;
        let html  = '';

        stats.forEach(s => {
            const val   = s.base_stat;
            const pct   = Math.min((val / 255) * 100, 100).toFixed(1);
            const label = STAT_LABELS[s.stat.name] || s.stat.name.replace(/-/g, ' ');
            const cls   = getBarClass(val);
            total      += val;

            html += `
            <div class="stat-item">
                <span class="stat-label">${label}</span>
                <span class="stat-number">${val}</span>
                <div class="stat-bar-bg">
                    <div class="stat-bar-fill ${cls}" data-pct="${pct}" style="width:0%"></div>
                </div>
            </div>`;
        });

        container.innerHTML = html;
        card.classList.remove("hidden");
        totalEl.textContent = total;

        // Animate bars after DOM paint
        requestAnimationFrame(() => {
            setTimeout(() => {
                container.querySelectorAll(".stat-bar-fill").forEach(bar => {
                    bar.style.width = `${bar.dataset.pct}%`;
                });
            }, 150);
        });
    }

    /* ─────────────────────────────────────────────────────
       renderMoves
    ───────────────────────────────────────────────────── */
    function renderMoves(moves) {
        const container = document.getElementById("pokemon-moves");
        const card      = document.getElementById("moves-card");
        const countEl   = document.getElementById("moves-count");

        // Show all moves (capped at 60 for readability)
        const display = moves.slice(0, 60);
        countEl.textContent = `${moves.length}`;

        container.innerHTML = display.map(m =>
            `<span class="move-tag">${m.move.name.replace(/-/g, ' ')}</span>`
        ).join('');

        card.classList.remove("hidden");
    }

    /* ─────────────────────────────────────────────────────
       showError — display error toast and reset
    ───────────────────────────────────────────────────── */
    function showError(msg) {
        loadingContainer.classList.add("hidden");
        uploadCard.classList.remove("hidden");
        submitBtn.disabled = false;

        const toast = document.createElement("div");
        toast.style.cssText = `
            position:fixed; bottom:2rem; left:50%; transform:translateX(-50%);
            background:#ef4444; color:#fff; padding:0.85rem 1.75rem;
            border-radius:999px; font-weight:700; z-index:9999;
            box-shadow:0 8px 24px rgba(239,68,68,0.5);
            animation:fadeUp 0.3s ease both;
        `;
        toast.textContent = `⚠ ${msg}`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 5000);
    }

    /* ─────────────────────────────────────────────────────
       resetUI
    ───────────────────────────────────────────────────── */
    function resetUI() {
        resultContainer.classList.add("hidden");
        uploadCard.classList.remove("hidden");
        submitBtn.disabled = false;

        document.getElementById("confidence-bar").style.width = "0%";
        document.getElementById("pokemon-types").innerHTML = "";
        document.getElementById("pokemon-number").textContent = "#001";
        document.getElementById("pokemon-height").textContent = "—";
        document.getElementById("pokemon-weight").textContent = "—";
        document.getElementById("pokemon-exp").textContent = "—";
        document.getElementById("pokemon-official-sprite").classList.add("hidden");
        document.getElementById("official-sprite").src = "";

        document.getElementById("abilities-card").classList.add("hidden");
        document.getElementById("stats-card").classList.add("hidden");
        document.getElementById("moves-card").classList.add("hidden");
        document.getElementById("pokemon-abilities-list").innerHTML = "";
        document.getElementById("pokemon-base-stats").innerHTML = "";
        document.getElementById("pokemon-moves").innerHTML = "";
        document.getElementById("stat-total").textContent = "0";

        form.reset();
        fileNameDisplay.textContent = "Drop an image or click to browse";
    }
});
