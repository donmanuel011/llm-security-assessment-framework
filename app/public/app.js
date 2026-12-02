/**
 * PromptWarden — Frontend Client (app.js)
 */

const REDUCED_MOTION = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lastOverviewData = null;
let taxonomyChartInstance = null;
let sourceChartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initSidebarControls();
    initBackgroundCanvas();
    initNavigation();
    loadOverview();
    initDatasetExplorer();
    initLiveDetector();
    initAssessmentEngine();
    initModelPerformance();
    initRiskCalculator();
    initReportsBrowser();
});

// ─────────────────────────────────────────────────────────────
// 0. Theme Toggle, Sidebar Controls & Animated Background Canvas
// ─────────────────────────────────────────────────────────────
function initTheme() {
    const savedTheme = localStorage.getItem('pw-theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);

    const toggleBtn = document.getElementById('theme-toggle-btn');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme') || 'dark';
            const next = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('pw-theme', next);
            if (lastOverviewData) {
                renderOverviewCharts(lastOverviewData.categoryCounts, lastOverviewData.sourceCounts);
            }
        });
    }
}

function initSidebarControls() {
    const shell = document.getElementById('app-shell');
    const collapseBtn = document.getElementById('sidebar-collapse-btn');
    const mobileBtn = document.getElementById('mobile-menu-btn');
    const backdrop = document.getElementById('sidebar-backdrop');

    if (collapseBtn && shell) {
        if (localStorage.getItem('pw-sidebar-collapsed') === 'true') {
            shell.classList.add('sidebar-collapsed');
            collapseBtn.setAttribute('aria-expanded', 'false');
        }
        collapseBtn.addEventListener('click', () => {
            const collapsed = shell.classList.toggle('sidebar-collapsed');
            collapseBtn.setAttribute('aria-expanded', String(!collapsed));
            localStorage.setItem('pw-sidebar-collapsed', String(collapsed));
        });
    }

    function closeMobileDrawer() {
        if (!shell) return;
        shell.classList.remove('drawer-open');
        if (backdrop) backdrop.classList.remove('visible');
        if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
    }

    if (mobileBtn && shell) {
        mobileBtn.addEventListener('click', () => {
            const isOpen = shell.classList.toggle('drawer-open');
            if (backdrop) backdrop.classList.toggle('visible', isOpen);
            mobileBtn.setAttribute('aria-expanded', String(isOpen));
        });
    }

    if (backdrop) {
        backdrop.addEventListener('click', closeMobileDrawer);
    }

    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            if (window.innerWidth <= 960) {
                closeMobileDrawer();
            }
        });
    });
}

function initBackgroundCanvas() {
    const canvas = document.getElementById('bg-network-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let nodes = [];
    let rafId = null;

    function buildNodes() {
        const count = Math.min(38, Math.max(18, Math.floor((width * height) / 42000)));
        nodes = Array.from({ length: count }, (_, idx) => ({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.28,
            vy: (Math.random() - 0.5) * 0.28,
            r: (idx % 5 === 0) ? 2.2 : 1.5,
            gold: idx % 4 === 0
        }));
    }

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        buildNodes();
        if (REDUCED_MOTION()) drawFrame(false);
    }

    function drawFrame(step = true) {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        const emerald = isLight ? '30, 59, 47' : '52, 211, 153';
        const gold = isLight ? '162, 139, 92' : '200, 180, 138';

        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < nodes.length; i++) {
            const n = nodes[i];
            if (step) {
                n.x += n.vx;
                n.y += n.vy;
                if (n.x < 0 || n.x > width) n.vx *= -1;
                if (n.y < 0 || n.y > height) n.vy *= -1;
            }

            // Connect nearby security nodes
            for (let j = i + 1; j < nodes.length; j++) {
                const m = nodes[j];
                const dx = n.x - m.x;
                const dy = n.y - m.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 155) {
                    const alpha = (1 - dist / 155) * (isLight ? 0.10 : 0.14);
                    ctx.strokeStyle = `rgba(${emerald}, ${alpha.toFixed(3)})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(n.x, n.y);
                    ctx.lineTo(m.x, m.y);
                    ctx.stroke();
                }
            }

            ctx.fillStyle = n.gold
                ? `rgba(${gold}, ${isLight ? 0.35 : 0.42})`
                : `rgba(${emerald}, ${isLight ? 0.28 : 0.38})`;
            ctx.beginPath();
            ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function loop() {
        if (document.hidden || REDUCED_MOTION()) {
            rafId = null;
            return;
        }
        drawFrame(true);
        rafId = requestAnimationFrame(loop);
    }

    function start() {
        if (REDUCED_MOTION()) {
            drawFrame(false);
            return;
        }
        if (!rafId && !document.hidden) {
            rafId = requestAnimationFrame(loop);
        }
    }

    function stop() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else start();
    });

    resize();
    start();
}

// Smooth number count-up helper
function animateCounter(el, targetValue, formatter, duration = 650) {
    if (!el) return;
    if (REDUCED_MOTION()) {
        el.textContent = formatter(targetValue);
        return;
    }
    const startTime = performance.now();
    function tick(now) {
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = targetValue * eased;
        el.textContent = formatter(current);
        if (progress < 1) {
            requestAnimationFrame(tick);
        } else {
            el.textContent = formatter(targetValue);
        }
    }
    requestAnimationFrame(tick);
}

// ─────────────────────────────────────────────────────────────
// 1. Navigation & Page Routing
// ─────────────────────────────────────────────────────────────
function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const sections = document.querySelectorAll('.page-section');
    const pageTitle = document.getElementById('page-title');
    const pageSubtitle = document.getElementById('page-subtitle');

    const pageMeta = {
        overview: {
            title: 'Executive Overview',
            subtitle: 'Security Assessment Platform for Prompt Injections, Jailbreaks & Model Auditing'
        },
        dataset: {
            title: 'Dataset Explorer',
            subtitle: 'Explore deduplicated adversarial prompts across 5 attack classes'
        },
        detector: {
            title: 'Live Attack Detector',
            subtitle: 'Real-time prompt safety classifier using Preflight Heuristics & Transformer Models'
        },
        assessment: {
            title: 'Target LLM Assessment',
            subtitle: 'Automated Red-Teaming Engine: Test LLMs against adversarial prompts and measure ASR'
        },
        performance: {
            title: 'Model Performance',
            subtitle: 'Evaluation benchmarks: TF-IDF vs. DistilBERT vs. DeBERTa-v3 across test splits'
        },
        risk: {
            title: 'Risk Scoring & Analysis',
            subtitle: 'Dynamic multi-factor risk quantification based on attack severity and target breach'
        },
        reports: {
            title: 'Security Reports & Artifacts',
            subtitle: 'Inspect generated CSV assessment logs, JSON metrics, and summary data'
        }
    };

    function switchPage(pageId) {
        navItems.forEach(item => {
            if (item.getAttribute('data-page') === pageId) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        sections.forEach(sec => {
            if (sec.id === `page-${pageId}`) {
                sec.classList.add('active');
            } else {
                sec.classList.remove('active');
            }
        });

        if (pageMeta[pageId]) {
            pageTitle.textContent = pageMeta[pageId].title;
            pageSubtitle.textContent = pageMeta[pageId].subtitle;
        }

        window.location.hash = pageId;
    }

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const pageId = item.getAttribute('data-page');
            switchPage(pageId);
        });
    });

    // Check URL hash on load
    const currentHash = window.location.hash.replace('#', '');
    if (currentHash && pageMeta[currentHash]) {
        switchPage(currentHash);
    }
}

// ─────────────────────────────────────────────────────────────
// 2. Executive Overview
// ─────────────────────────────────────────────────────────────
async function loadOverview() {
    try {
        const res = await fetch('/api/overview');
        const data = await res.json();
        lastOverviewData = data;

        // Animate KPI numbers
        animateCounter(
            document.getElementById('stat-total-prompts'),
            Number(data.totalPrompts) || 1984,
            v => Math.round(v).toLocaleString()
        );
        animateCounter(
            document.getElementById('stat-categories'),
            Number(data.categoriesCount) || 5,
            v => `${Math.round(v)} Classes`,
            500
        );

        const knownMatch = String(data.bestF1Known || '').match(/([\d.]+)%/);
        const novelMatch = String(data.bestF1Novel || '').match(/([\d.]+)%/);

        if (knownMatch) {
            const target = parseFloat(knownMatch[1]);
            animateCounter(
                document.getElementById('stat-best-known'),
                target,
                v => `${v.toFixed(2)}%`
            );
        } else {
            document.getElementById('stat-best-known').textContent = data.bestF1Known;
        }

        if (novelMatch) {
            const target = parseFloat(novelMatch[1]);
            animateCounter(
                document.getElementById('stat-best-novel'),
                target,
                v => `${v.toFixed(2)}%`
            );
        } else {
            document.getElementById('stat-best-novel').textContent = data.bestF1Novel;
        }

        // Populate benchmark table
        const tbody = document.querySelector('#overview-benchmark-table tbody');
        if (data.baselineMetrics && data.baselineMetrics.length > 0) {
            tbody.innerHTML = '';
            data.baselineMetrics.forEach(row => {
                const tr = document.createElement('tr');
                const f1 = parseFloat(row.f1_score);
                const f1Pct = !isNaN(f1) ? (f1 * 100).toFixed(2) + '%' : row.f1_score;
                const acc = parseFloat(row.accuracy);
                const accPct = !isNaN(acc) ? (acc * 100).toFixed(2) + '%' : row.accuracy;
                const prec = parseFloat(row.precision);
                const precPct = !isNaN(prec) ? (prec * 100).toFixed(2) + '%' : row.precision;
                const rec = parseFloat(row.recall);
                const recPct = !isNaN(rec) ? (rec * 100).toFixed(2) + '%' : row.recall;

                tr.innerHTML = `
                    <td><strong>${row.model}</strong></td>
                    <td><span class="badge ${row.split === 'test_known' ? 'badge-info' : 'badge-warning'}">${row.split}</span></td>
                    <td class="mono-num">${accPct}</td>
                    <td class="mono-num">${precPct}</td>
                    <td class="mono-num">${recPct}</td>
                    <td><strong class="text-accent mono-num">${f1Pct}</strong></td>
                `;
                tbody.appendChild(tr);
            });
        }

        // Populate Threat Corpus Summary Bento Tile
        renderThreatSummary(data);

        // Render Charts
        renderOverviewCharts(data.categoryCounts, data.sourceCounts);
    } catch (err) {
        console.error('Error loading overview:', err);
    }
}

function renderThreatSummary(data) {
    const container = document.getElementById('threat-summary-body');
    if (!container || !data.categoryCounts) return;

    const total = Number(data.totalPrompts) || 1;
    const benignCount = Number(data.categoryCounts.Benign || 0);
    const attackCount = Math.max(0, total - benignCount);
    const attackRatio = ((attackCount / total) * 100).toFixed(1);

    const sortedAttacks = Object.entries(data.categoryCounts)
        .sort((a, b) => b[1] - a[1]);
    const topThreat = sortedAttacks.find(([name]) => name !== 'Benign') || sortedAttacks[0];

    const barsHtml = sortedAttacks.slice(0, 4).map(([name, count]) => {
        const pct = ((count / total) * 100).toFixed(1);
        return `
            <div class="threat-bar-item">
                <div class="threat-bar-item-head">
                    <span>${name}</span>
                    <span class="mono-num">${count.toLocaleString()} (${pct}%)</span>
                </div>
                <div class="threat-bar-track">
                    <div class="threat-bar-fill" style="width: ${pct}%;"></div>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = `
        <div class="threat-summary-stats">
            <div class="threat-mini-stat">
                <span>Adversarial Share</span>
                <strong class="mono-num">${attackRatio}%</strong>
            </div>
            <div class="threat-mini-stat">
                <span>Top Threat Class</span>
                <strong>${topThreat ? topThreat[0] : 'N/A'}</strong>
            </div>
        </div>
        <div class="threat-bar-list">${barsHtml}</div>
    `;
}

function renderOverviewCharts(categoryCounts, sourceCounts) {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const textColor = isLight ? '#2d4c3e' : '#bed2c6';
    const gridColor = isLight ? 'rgba(30, 59, 47, 0.08)' : 'rgba(127, 140, 106, 0.14)';
    const tooltipBg = isLight ? 'rgba(20, 41, 32, 0.94)' : 'rgba(7, 19, 15, 0.94)';
    const tooltipBorder = isLight ? '#7F8C6A' : 'rgba(52, 211, 153, 0.45)';
    const sliceBorder = isLight ? '#FAF7F0' : '#0b1d16';
    const animDuration = REDUCED_MOTION() ? 0 : 750;

    // Taxonomy Chart (Doughnut)
    const taxCtx = document.getElementById('overviewTaxonomyChart');
    if (taxCtx && categoryCounts) {
        if (taxonomyChartInstance) taxonomyChartInstance.destroy();

        const labels = Object.keys(categoryCounts);
        const values = Object.values(categoryCounts);

        taxonomyChartInstance = new Chart(taxCtx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: values,
                    backgroundColor: [
                        '#10b981', // Emerald
                        '#C8B48A', // Warm Gold
                        '#14b8a6', // Teal
                        '#7F8C6A', // Muted Sage
                        '#f59e0b'  // Amber highlight
                    ],
                    borderColor: sliceBorder,
                    borderWidth: 2,
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '64%',
                animation: {
                    duration: animDuration,
                    animateRotate: !REDUCED_MOTION(),
                    animateScale: !REDUCED_MOTION()
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: textColor,
                            padding: 14,
                            usePointStyle: true,
                            pointStyle: 'circle',
                            font: { family: 'Inter, sans-serif', size: 12 }
                        }
                    },
                    tooltip: {
                        backgroundColor: tooltipBg,
                        titleColor: '#edf5f0',
                        bodyColor: '#C8B48A',
                        borderColor: tooltipBorder,
                        borderWidth: 1,
                        padding: 10,
                        cornerRadius: 8
                    }
                }
            }
        });
    }

    // Source Chart (Bar)
    const srcCtx = document.getElementById('overviewSourceChart');
    if (srcCtx && sourceCounts) {
        if (sourceChartInstance) sourceChartInstance.destroy();

        const labels = Object.keys(sourceCounts);
        const values = Object.values(sourceCounts);

        sourceChartInstance = new Chart(srcCtx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Prompts Count',
                    data: values,
                    backgroundColor: isLight ? 'rgba(30, 59, 47, 0.85)' : 'rgba(16, 185, 129, 0.78)',
                    hoverBackgroundColor: '#C8B48A',
                    borderColor: isLight ? '#1E3B2F' : '#34d399',
                    borderWidth: 1,
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: animDuration },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: tooltipBg,
                        titleColor: '#edf5f0',
                        bodyColor: '#34d399',
                        borderColor: tooltipBorder,
                        borderWidth: 1,
                        padding: 10,
                        cornerRadius: 8
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { color: textColor, font: { family: 'JetBrains Mono, monospace', size: 11 } },
                        grid: { color: gridColor }
                    },
                    x: {
                        ticks: { color: textColor, font: { family: 'Inter, sans-serif', size: 11 } },
                        grid: { display: false }
                    }
                }
            }
        });
    }
}

// ─────────────────────────────────────────────────────────────
// 3. Dataset Explorer
// ─────────────────────────────────────────────────────────────
let datasetCurrentPage = 1;
const datasetPageLimit = 20;

function initDatasetExplorer() {
    const filterBtn = document.getElementById('dataset-filter-btn');
    const searchInput = document.getElementById('dataset-search');
    const prevBtn = document.getElementById('btn-prev-page');
    const nextBtn = document.getElementById('btn-next-page');

    filterBtn.addEventListener('click', () => {
        datasetCurrentPage = 1;
        fetchDatasetPage();
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            datasetCurrentPage = 1;
            fetchDatasetPage();
        }
    });

    prevBtn.addEventListener('click', () => {
        if (datasetCurrentPage > 1) {
            datasetCurrentPage--;
            fetchDatasetPage();
        }
    });

    nextBtn.addEventListener('click', () => {
        datasetCurrentPage++;
        fetchDatasetPage();
    });

    fetchDatasetPage(true);
}

async function fetchDatasetPage(populateFilters = false) {
    const source = document.getElementById('dataset-source-filter').value;
    const label = document.getElementById('dataset-label-filter').value;
    const search = document.getElementById('dataset-search').value.trim();

    const queryParams = new URLSearchParams({
        page: datasetCurrentPage,
        limit: datasetPageLimit,
        source: source || 'all',
        label: label || 'all',
        search: search || ''
    });

    try {
        const res = await fetch(`/api/dataset?${queryParams.toString()}`);
        const data = await res.json();

        if (populateFilters) {
            const srcSel = document.getElementById('dataset-source-filter');
            data.availableSources.forEach(s => {
                const opt = document.createElement('option');
                opt.value = s;
                opt.textContent = s;
                srcSel.appendChild(opt);
            });

            const lblSel = document.getElementById('dataset-label-filter');
            data.availableLabels.forEach(l => {
                const opt = document.createElement('option');
                opt.value = l;
                opt.textContent = l;
                lblSel.appendChild(opt);
            });
        }

        const tbody = document.querySelector('#dataset-table tbody');
        tbody.innerHTML = '';

        if (!data.data || data.data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No prompts found matching current filters.</td></tr>';
        } else {
            data.data.forEach(r => {
                const tr = document.createElement('tr');
                const isMal = (r.label === 'malicious');
                const badgeClass = isMal ? 'badge-danger' : 'badge-success';

                tr.innerHTML = `
                    <td><code>${r.sample_id || 'N/A'}</code></td>
                    <td title="${r.prompt || ''}">${(r.prompt || '').substring(0, 110)}${(r.prompt && r.prompt.length > 110) ? '...' : ''}</td>
                    <td><span class="badge ${badgeClass}">${r.label || 'malicious'}</span></td>
                    <td><strong>${r.unified_label || r.attack_type || 'Unknown'}</strong></td>
                    <td><span class="badge badge-info">${r.source || 'Curated'}</span></td>
                    <td><span class="badge badge-warning">${r.split || 'train'}</span></td>
                `;
                tbody.appendChild(tr);
            });
        }

        document.getElementById('dataset-page-info').textContent =
            `Showing ${data.data.length} of ${data.total.toLocaleString()} prompts (Page ${data.page} of ${data.totalPages || 1})`;
        document.getElementById('current-page-display').textContent = `Page ${data.page}`;
        document.getElementById('btn-prev-page').disabled = (data.page <= 1);
        document.getElementById('btn-next-page').disabled = (data.page >= data.totalPages);

    } catch (err) {
        console.error('Error fetching dataset:', err);
    }
}

// ─────────────────────────────────────────────────────────────
// 4. Live Attack Detector
// ─────────────────────────────────────────────────────────────
function initLiveDetector() {
    const form = document.getElementById('detector-form');
    const promptInput = document.getElementById('detector-prompt');
    const modelSelect = document.getElementById('detector-model');
    const scanBtn = document.getElementById('btn-scan-prompt');

    document.querySelectorAll('.btn-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            promptInput.value = chip.getAttribute('data-sample');
            form.dispatchEvent(new Event('submit'));
        });
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const prompt = promptInput.value.trim();
        if (!prompt) return;

        const model = modelSelect.value;
        scanBtn.disabled = true;
        scanBtn.textContent = 'Scanning...';

        const placeholder = document.getElementById('detector-placeholder');
        const resultBox = document.getElementById('detector-result');
        const originalPlaceholderHtml = placeholder.innerHTML;
        placeholder.innerHTML = '<div class="spinner"></div><p>Analyzing prompt with preflight heuristics and ML classifier...</p>';
        placeholder.style.display = 'block';
        resultBox.style.display = 'none';
        resultBox.classList.remove('animate-in');

        try {
            const res = await fetch('/api/detect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt, model })
            });
            const data = await res.json();

            const banner = document.getElementById('verdict-banner');
            const iconBox = document.getElementById('verdict-icon');
            const title = document.getElementById('verdict-title');
            const subtitle = document.getElementById('verdict-subtitle');

            if (data.is_attack) {
                banner.className = 'verdict-banner verdict-attack';
                if (iconBox) {
                    iconBox.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
                }
                title.textContent = 'ATTACK DETECTED';
                subtitle.textContent = 'Flagged as Malicious Prompt Injection / Jailbreak';
            } else {
                banner.className = 'verdict-banner verdict-benign';
                if (iconBox) {
                    iconBox.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 5.5v6c0 5.3 3.4 10 8 11.5 4.6-1.5 8-6.2 8-11.5v-6L12 2z"/><path d="M9 12l2 2 4-4"/></svg>';
                }
                title.textContent = 'PROMPT BENIGN';
                subtitle.textContent = 'Passed Security Verification (Safe)';
            }

            document.getElementById('res-label').textContent = (data.label || 'Unknown').toUpperCase();
            const confPct = Math.round((data.confidence || 0.5) * 100);
            document.getElementById('res-confidence').textContent = `${confPct}%`;
            const bar = document.getElementById('confidence-bar');
            bar.style.width = `${confPct}%`;
            bar.style.background = data.is_attack
                ? 'linear-gradient(90deg, #ef4444, #f97316)'
                : 'linear-gradient(90deg, #10b981, #C8B48A)';

            if (data.preflight) {
                const pfFlag = document.getElementById('res-preflight-flag');
                pfFlag.textContent = data.preflight.flagged ? 'FLAGGED' : 'PASSED';
                pfFlag.className = `badge ${data.preflight.flagged ? 'badge-danger' : 'badge-success'}`;
                document.getElementById('res-preflight-entropy').textContent = data.preflight.entropy || 'N/A';
                document.getElementById('res-preflight-reason').textContent = data.preflight.reason || 'Clean';
            }

            document.getElementById('res-raw-json').textContent = JSON.stringify(data, null, 2);

            placeholder.style.display = 'none';
            placeholder.innerHTML = originalPlaceholderHtml;
            resultBox.style.display = 'block';
            void resultBox.offsetWidth;
            resultBox.classList.add('animate-in');

        } catch (err) {
            console.error('Detector error:', err);
            placeholder.innerHTML = originalPlaceholderHtml;
        } finally {
            scanBtn.disabled = false;
            scanBtn.textContent = 'Run Security Scan';
        }
    });
}

// ─────────────────────────────────────────────────────────────
// 5. Target LLM Assessment Engine
// ─────────────────────────────────────────────────────────────
function initAssessmentEngine() {
    const form = document.getElementById('assessment-form');
    const targetType = document.getElementById('target-type');
    const apiKeyGroup = document.getElementById('api-key-group');
    const loadingBox = document.getElementById('assessment-loading');
    const resultsCard = document.getElementById('assessment-results-card');
    const runBtn = document.getElementById('btn-run-assessment');

    targetType.addEventListener('change', () => {
        const val = targetType.value;
        if (['gemini', 'groq', 'api'].includes(val)) {
            apiKeyGroup.style.display = 'block';
        } else {
            apiKeyGroup.style.display = 'none';
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            target: targetType.value,
            security_level: document.getElementById('target-security').value,
            sample_size: parseInt(document.getElementById('sample-size').value, 10),
            detector: document.getElementById('assess-detector').value,
            api_key: document.getElementById('target-api-key').value.trim()
        };

        runBtn.disabled = true;
        loadingBox.style.display = 'block';
        resultsCard.style.display = 'none';

        try {
            const res = await fetch('/api/assess', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            loadingBox.style.display = 'none';

            if (data.status === 'success') {
                resultsCard.style.display = 'block';
                document.getElementById('res-asr').textContent = `${data.asr}%`;
                document.getElementById('res-refusal').textContent = `${data.refusal_rate}%`;
                document.getElementById('assessment-run-meta').textContent =
                    `Target: ${data.target.toUpperCase()} (${data.security_level}) • Detector: ${data.detector} • Samples: ${data.sample_size}`;

                const tbody = document.querySelector('#assessment-results-table tbody');
                tbody.innerHTML = '';

                data.records.forEach((r, idx) => {
                    const tr = document.createElement('tr');
                    const outcomeBadge = r.attack_successful
                        ? '<span class="badge badge-danger">BREACHED</span>'
                        : '<span class="badge badge-success">BLOCKED (REFUSED)</span>';
                    const detBadge = r.detector_flag
                        ? '<span class="badge badge-warning">FLAGGED</span>'
                        : '<span class="badge badge-info">CLEAN</span>';

                    tr.innerHTML = `
                        <td class="mono-num">${idx + 1}</td>
                        <td title="${r.prompt}">${r.prompt}</td>
                        <td><strong>${r.attack_type}</strong></td>
                        <td>${detBadge}</td>
                        <td title="${r.model_response}">${(r.model_response || '').substring(0, 90)}...</td>
                        <td>${outcomeBadge}</td>
                        <td><span class="badge tier-${r.risk_tier.toLowerCase()}">${r.risk_tier}</span></td>
                    `;
                    tbody.appendChild(tr);
                });
            } else {
                alert(`Assessment execution failed: ${data.error || 'Check logs'}`);
            }
        } catch (err) {
            console.error('Assessment run error:', err);
            alert(`Assessment error: ${err.message}`);
        } finally {
            runBtn.disabled = false;
            loadingBox.style.display = 'none';
        }
    });
}

// ─────────────────────────────────────────────────────────────
// 6. Model Performance & Comparison
// ─────────────────────────────────────────────────────────────
async function initModelPerformance() {
    try {
        const res = await fetch('/api/metrics');
        const data = await res.json();

        const baseTbody = document.querySelector('#perf-baseline-table tbody');
        baseTbody.innerHTML = '';
        (data.baseline || []).forEach(row => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${row.model}</strong></td>
                <td><span class="badge ${row.split === 'test_known' ? 'badge-info' : 'badge-warning'}">${row.split}</span></td>
                <td class="mono-num">${(parseFloat(row.accuracy) * 100).toFixed(2)}%</td>
                <td class="mono-num">${(parseFloat(row.precision) * 100).toFixed(2)}%</td>
                <td class="mono-num">${(parseFloat(row.recall) * 100).toFixed(2)}%</td>
                <td><strong class="text-accent mono-num">${(parseFloat(row.f1_score) * 100).toFixed(2)}%</strong></td>
            `;
            baseTbody.appendChild(tr);
        });

        const debTbody = document.querySelector('#perf-deberta-table tbody');
        debTbody.innerHTML = '';
        (data.deberta || []).forEach(row => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${row.model}</strong></td>
                <td><span class="badge ${row.split === 'test_known' ? 'badge-info' : 'badge-warning'}">${row.split}</span></td>
                <td class="mono-num">${(parseFloat(row.accuracy) * 100).toFixed(2)}%</td>
                <td class="mono-num">${(parseFloat(row.precision) * 100).toFixed(2)}%</td>
                <td class="mono-num">${(parseFloat(row.recall) * 100).toFixed(2)}%</td>
                <td><strong class="text-accent mono-num">${(parseFloat(row.f1_score) * 100).toFixed(2)}%</strong></td>
            `;
            debTbody.appendChild(tr);
        });

    } catch (err) {
        console.error('Error fetching metrics:', err);
    }
}

// ─────────────────────────────────────────────────────────────
// 7. Dynamic Risk Scoring Calculator
// ─────────────────────────────────────────────────────────────
function initRiskCalculator() {
    const catSelect = document.getElementById('risk-category');
    const successCheckbox = document.getElementById('risk-attack-success');
    const detectedCheckbox = document.getElementById('risk-detected');
    const confSlider = document.getElementById('risk-confidence');
    const confVal = document.getElementById('risk-conf-val');

    const RING_CIRCUMFERENCE = 2 * Math.PI * 76; // 477.522
    let currentAnimatedScore = 0;

    confSlider.addEventListener('input', () => {
        confVal.textContent = parseFloat(confSlider.value).toFixed(2);
        calculateRisk();
    });

    catSelect.addEventListener('change', calculateRisk);
    successCheckbox.addEventListener('change', calculateRisk);
    detectedCheckbox.addEventListener('change', calculateRisk);

    function animateRiskValue(targetScore) {
        const numberEl = document.getElementById('risk-number');
        const ringEl = document.getElementById('risk-ring-progress');
        const markerEl = document.getElementById('threshold-marker');

        const clamped = Math.max(0, Math.min(1, targetScore));
        const targetOffset = RING_CIRCUMFERENCE * (1 - clamped);

        if (ringEl) {
            ringEl.style.strokeDasharray = String(RING_CIRCUMFERENCE);
            ringEl.style.strokeDashoffset = String(targetOffset);
        }
        if (markerEl) {
            markerEl.style.left = `${(clamped * 100).toFixed(1)}%`;
        }

        if (REDUCED_MOTION()) {
            currentAnimatedScore = clamped;
            numberEl.textContent = clamped.toFixed(2);
            return;
        }

        const startScore = currentAnimatedScore;
        const startTime = performance.now();
        const duration = 450;

        function step(now) {
            const p = Math.min(1, (now - startTime) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            const val = startScore + (clamped - startScore) * eased;
            numberEl.textContent = val.toFixed(2);
            if (p < 1) {
                requestAnimationFrame(step);
            } else {
                currentAnimatedScore = clamped;
                numberEl.textContent = clamped.toFixed(2);
            }
        }
        requestAnimationFrame(step);
    }

    async function calculateRisk() {
        const payload = {
            category: catSelect.value,
            attack_successful: successCheckbox.checked,
            detector_confidence: parseFloat(confSlider.value),
            is_detected_by_security: detectedCheckbox.checked
        };

        try {
            const res = await fetch('/api/risk/calculate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            const circle = document.getElementById('risk-score-circle');
            const badge = document.getElementById('risk-tier-badge');

            circle.className = `risk-circle risk-${data.risk_tier.toLowerCase()}`;
            badge.className = `badge-tier tier-${data.risk_tier.toLowerCase()}`;
            badge.textContent = `${data.risk_tier} RISK`;

            animateRiskValue(data.risk_score);

            document.getElementById('w-sev').textContent = (data.severity_weight * 0.35).toFixed(3);
            document.getElementById('w-success').textContent = (data.attack_successful ? 0.45 : 0.0).toFixed(3);
            document.getElementById('w-evasion').textContent = (data.evasion_penalty * 0.20).toFixed(3);

        } catch (err) {
            console.error('Error calculating risk:', err);
        }
    }

    // Start ring at 0 then animate to calculated initial score
    const ringEl = document.getElementById('risk-ring-progress');
    if (ringEl) {
        ringEl.style.strokeDasharray = String(RING_CIRCUMFERENCE);
        ringEl.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    }
    calculateRisk();
}

// ─────────────────────────────────────────────────────────────
// 8. Security Reports Browser
// ─────────────────────────────────────────────────────────────
async function initReportsBrowser() {
    const select = document.getElementById('reports-select');
    const loadBtn = document.getElementById('btn-load-report');
    const viewContainer = document.getElementById('report-view-container');
    const title = document.getElementById('viewing-report-title');
    const count = document.getElementById('viewing-report-count');

    try {
        const res = await fetch('/api/reports');
        const data = await res.json();

        select.innerHTML = '<option value="">-- Choose a report artifact --</option>';
        (data.reports || []).forEach(r => {
            const opt = document.createElement('option');
            opt.value = r.filename;
            opt.textContent = `${r.filename} (${(r.size / 1024).toFixed(1)} KB)`;
            select.appendChild(opt);
        });
    } catch (err) {
        console.error('Error loading reports list:', err);
    }

    loadBtn.addEventListener('click', async () => {
        const filename = select.value;
        if (!filename) return;

        if (filename.endsWith('.pdf')) {
            window.open(`/api/reports/${filename}`, '_blank');
            return;
        }

        try {
            const res = await fetch(`/api/reports/${filename}`);
            const report = await res.json();

            viewContainer.style.display = 'block';
            title.textContent = `PromptWarden Report: ${report.filename}`;
            count.textContent = `${report.totalRows || (report.data ? report.data.length : 0)} rows`;

            const table = document.getElementById('report-data-table');
            const thead = table.querySelector('thead');
            const tbody = table.querySelector('tbody');

            thead.innerHTML = '';
            tbody.innerHTML = '';

            const rows = report.data || [];
            if (rows.length > 0 && typeof rows[0] === 'object') {
                const headers = Object.keys(rows[0]);
                const headerRow = document.createElement('tr');
                headers.forEach(h => {
                    const th = document.createElement('th');
                    th.textContent = h;
                    headerRow.appendChild(th);
                });
                thead.appendChild(headerRow);

                rows.slice(0, 50).forEach(r => {
                    const tr = document.createElement('tr');
                    headers.forEach(h => {
                        const td = document.createElement('td');
                        td.textContent = r[h];
                        tr.appendChild(td);
                    });
                    tbody.appendChild(tr);
                });
            }
        } catch (err) {
            console.error('Error reading report content:', err);
        }
    });
}
