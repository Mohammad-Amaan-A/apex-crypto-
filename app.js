/**
 * ApexCrypto - Premium Real-Time Analytics & Portfolio Hub
 * Core Engine & Interactive Database Dispatcher
 */

document.addEventListener('DOMContentLoaded', () => {
    // -------------------------------------------------------------------------
    // 1. APPLICATION CONSTANTS & PERSISTENCE STATE
    // -------------------------------------------------------------------------
    const STATE = {
        coins: [],              // Top 100 Cryptocurrencies
        coinMap: {},            // O(1) Quick Lookup Map
        watchlist: new Set(),   // User Saved Favorites
        activePanel: 'panel-dashboard', // Active Tab Section
        activeChartCoinId: 'bitcoin',   // Deep dive chart asset
        chartInterval: 'h1',    // Chart history interval
        chartDays: 30,          // Chart history duration
        sorting: { key: 'rank', direction: 'asc' }, // Sorting preferences
        searchQuery: '',        // Search queries

        // Modal detail active state
        activeModalCoinId: 'bitcoin',
        modalChart: null,
        modalChartInterval: 'h1',
        modalChartDays: 30,

        // Portfolio simulation ledger
        portfolio: {
            cash: 10000.00,
            holdings: {},       // { coinId: { qty: 0, avgPrice: 0 } }
            ledger: []          // Transaction history list
        },

        // Price alarms registry
        alerts: [],             // [ { id, coinId, condition: 'above'|'below', target: 0, active: true } ]

        // Chart.js references
        mainChart: null,
        allocationChart: null,
        sparklines: {},

        // Comparison suite active status
        comparisonActive: false,
        compareCoinId1: 'bitcoin',
        compareCoinId2: 'ethereum',

        // Learn & Earn Quiz state machine
        quiz: {
            activeQuestionIdx: 0,
            score: 0,
            answers: [],
            questions: [
                {
                    q: "What makes a blockchain ledger 'immutable'?",
                    opts: [
                        "It is backed by gold reserves.",
                        "Transactions are secured via cryptographic hashing and distributed consensus, making changes virtually impossible to alter retrospectively.",
                        "It can only be modified by the original creator of the blockchain network.",
                        "It is encrypted using government military algorithms."
                    ],
                    correct: 1
                },
                {
                    q: "What is a 'Smart Contract'?",
                    opts: [
                        "A legal paper agreement signed by blockchain miners.",
                        "An artificial intelligence system that trades crypto automatically.",
                        "A self-executing agreement with terms written directly into code lines that runs on decentralized platforms.",
                        "A secure hardware wallet used to store private keys."
                    ],
                    correct: 2
                },
                {
                    q: "What is the primary objective of a 'Consensus Mechanism' like Proof-of-Work?",
                    opts: [
                        "To decide the market exchange rate of a token.",
                        "To synchronize data across nodes and prevent 'double-spend' fraud without relying on a central authority.",
                        "To calculate taxes on cryptocurrency capital gains.",
                        "To distribute marketing newsletters to investors."
                    ],
                    correct: 1
                },
                {
                    q: "What is a major difference between a public key and a private key?",
                    opts: [
                        "The public key is used to receive transactions and can be shared; the private key is used to sign transactions and must be kept strictly secret.",
                        "The public key is stored on the internet; the private key is printed on physical paper.",
                        "A public key is for Bitcoin; a private key is only for Ethereum.",
                        "Public keys have no transaction fees; private keys do."
                    ],
                    correct: 0
                },
                {
                    q: "What does 'Decentralization' refer to in cryptocurrency?",
                    opts: [
                        "Closing down local exchange branches.",
                        "Distributing control and decision-making authority away from a central entity (like a central bank) across a global network of computers.",
                        "Limiting coin supplies to combat fiat inflation.",
                        "Merging different cryptocurrencies into a single global standard."
                    ],
                    correct: 1
                }
            ]
        }
    };

    // Load Local Storage Persistence
    function loadSavedState() {
        // Theme Selection
        const savedTheme = localStorage.getItem('apex_theme');
        if (savedTheme) {
            STATE.activeTheme = savedTheme;
            document.body.className = `theme-${savedTheme}`;
            document.querySelectorAll('.theme-dot').forEach(dot => {
                dot.classList.toggle('active', dot.dataset.theme === savedTheme);
            });
        }

        // Watchlist Pins
        const savedWatchlist = localStorage.getItem('apex_watchlist');
        if (savedWatchlist) {
            STATE.watchlist = new Set(JSON.parse(savedWatchlist));
        }

        // Portfolio Tracker
        const savedPortfolio = localStorage.getItem('apex_portfolio');
        if (savedPortfolio) {
            STATE.portfolio = JSON.parse(savedPortfolio);
        } else {
            // Seed sample transaction history
            STATE.portfolio.ledger = [];
        }

        // Price alerts
        const savedAlerts = localStorage.getItem('apex_alerts');
        if (savedAlerts) {
            STATE.alerts = JSON.parse(savedAlerts);
        }
    }

    function saveStateItem(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    loadSavedState();

    // -------------------------------------------------------------------------
    // 2. CORE REST API CLIENT (COINCAP INTERFACES)
    // -------------------------------------------------------------------------
    const BASE_REST_URL = 'https://api.coincap.io/v2';

    // Fallback Mock Data in case CoinCap API is offline or rate-limited
    const MOCK_COINS = [
        { id: 'bitcoin', rank: '1', symbol: 'BTC', name: 'Bitcoin', priceUsd: '68500.50', changePercent24Hr: '2.45', marketCapUsd: '1340000000000', volumeUsd24Hr: '28500000000', supply: '19700000', vwap24Hr: '67800' },
        { id: 'ethereum', rank: '2', symbol: 'ETH', name: 'Ethereum', priceUsd: '3850.25', changePercent24Hr: '1.85', marketCapUsd: '462000000000', volumeUsd24Hr: '14200000000', supply: '122000000', vwap24Hr: '3790' },
        { id: 'tether', rank: '3', symbol: 'USDT', name: 'Tether', priceUsd: '1.00', changePercent24Hr: '0.01', marketCapUsd: '112000000000', volumeUsd24Hr: '45000000000', supply: '112000000000', vwap24Hr: '1.00' },
        { id: 'binance-coin', rank: '4', symbol: 'BNB', name: 'BNB', priceUsd: '592.40', changePercent24Hr: '-0.95', marketCapUsd: '88000000000', volumeUsd24Hr: '1850000000', supply: '147500000', vwap24Hr: '598' },
        { id: 'solana', rank: '5', symbol: 'SOL', name: 'Solana', priceUsd: '168.75', changePercent24Hr: '5.24', marketCapUsd: '77500000000', volumeUsd24Hr: '3900000000', supply: '458000000', vwap24Hr: '162' },
        { id: 'ripple', rank: '6', symbol: 'XRP', name: 'XRP', priceUsd: '0.528', changePercent24Hr: '-1.12', marketCapUsd: '29000000000', volumeUsd24Hr: '950000000', supply: '55000000000', vwap24Hr: '0.53' },
        { id: 'cardano', rank: '7', symbol: 'ADA', name: 'Cardano', priceUsd: '0.455', changePercent24Hr: '0.85', marketCapUsd: '16200000000', volumeUsd24Hr: '320000000', supply: '35600000000', vwap24Hr: '0.45' },
        { id: 'dogecoin', rank: '8', symbol: 'DOGE', name: 'Dogecoin', priceUsd: '0.152', changePercent24Hr: '-3.45', marketCapUsd: '22000000000', volumeUsd24Hr: '1450000000', supply: '144000000000', vwap24Hr: '0.16' },
        { id: 'shiba-inu', rank: '9', symbol: 'SHIB', name: 'Shiba Inu', priceUsd: '0.0000245', changePercent24Hr: '-2.15', marketCapUsd: '14400000000', volumeUsd24Hr: '580000000', supply: '589000000000000', vwap24Hr: '0.000025' },
        { id: 'avalanche', rank: '10', symbol: 'AVAX', name: 'Avalanche', priceUsd: '36.80', changePercent24Hr: '3.12', marketCapUsd: '14300000000', volumeUsd24Hr: '410000000', supply: '392000000', vwap24Hr: '35.8' }
    ];

    async function fetchGlobalStats() {
        try {
            // CoinCap doesn't provide a direct global endpoint easily, but we can compute approximate stats from top assets!
            const totalCap = STATE.coins.reduce((acc, c) => acc + parseFloat(c.marketCapUsd || 0), 0);
            const totalVol = STATE.coins.reduce((acc, c) => acc + parseFloat(c.volumeUsd24Hr || 0), 0);

            const btc = STATE.coinMap['bitcoin'];
            let btcDom = 54.2; // Standard backup value
            if (btc && totalCap > 0) {
                btcDom = ((parseFloat(btc.marketCapUsd) / totalCap) * 100).toFixed(1);
            }

            document.getElementById('stat-global-cap').textContent = `$${formatNumberAbbr(totalCap || 2.45e12)}`;
            document.getElementById('stat-global-vol').textContent = `$${formatNumberAbbr(totalVol || 9.5e10)}`;
            document.getElementById('stat-global-dom').textContent = `${btcDom}%`;

            // Randomly fluctuate Gwei for premium realism
            const randomGas = Math.floor(Math.random() * 15) + 20;
            document.getElementById('stat-eth-gas').textContent = `${randomGas} Gwei`;
        } catch (e) {
            console.error("Global stats computation failed", e);
        }
    }

    async function loadMarketAssets() {
        try {
            const res = await fetch(`${BASE_REST_URL}/assets?limit=100`);
            if (!res.ok) throw new Error("API Limit reached or network error.");
            const json = await res.json();
            STATE.coins = json.data;
        } catch (e) {
            console.warn("CoinCap API failed, falling back to mock data grid.", e);
            STATE.coins = MOCK_COINS;
        }

        // Map and parse numbers
        STATE.coinMap = {};
        STATE.coins.forEach(c => {
            c.rank = parseInt(c.rank);
            c.priceUsd = parseFloat(c.priceUsd);
            c.changePercent24Hr = parseFloat(c.changePercent24Hr);
            c.marketCapUsd = parseFloat(c.marketCapUsd);
            c.volumeUsd24Hr = parseFloat(c.volumeUsd24Hr);
            c.supply = parseFloat(c.supply);
            c.vwap24Hr = parseFloat(c.vwap24Hr || c.priceUsd);
            STATE.coinMap[c.id] = c;
        });

        // Initialize UI Elements that depend on data
        populateSelectors();
        fetchGlobalStats();
        renderMarketTable();
        renderFeaturedCoins();
        renderTrending();
        updateFearGreedIndex();

        // Bind dynamic converters and portfolio value calculations
        updatePortfolioValue();
        updateConverterQuote();
        renderConverterRatesGrid();

        // Execute initial route handler
        handleRoute();
    }

    // Populate selectors for compare tool, alerts, converter, and trade options
    function populateSelectors() {
        const selects = ['compare-coin-1', 'compare-coin-2', 'convert-from-coin', 'trade-coin', 'alert-coin'];

        selects.forEach(selId => {
            const selectEl = document.getElementById(selId);
            if (!selectEl) return;

            // Retain original options if any (fiat options on receiver selector)
            const defaultOpts = Array.from(selectEl.options).map(o => ({ value: o.value, text: o.textContent }));
            selectEl.innerHTML = '';

            // Add custom options
            if (selId === 'convert-to-coin') {
                defaultOpts.forEach(o => {
                    const opt = document.createElement('option');
                    opt.value = o.value;
                    opt.textContent = o.text;
                    selectEl.appendChild(opt);
                });
            }

            // Add top 15 cryptocurrencies as options
            STATE.coins.slice(0, 15).forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = `${c.name} (${c.symbol})`;

                // Set default selections
                if (selId === 'compare-coin-1' && c.id === 'bitcoin') opt.selected = true;
                if (selId === 'compare-coin-2' && c.id === 'ethereum') opt.selected = true;
                if (selId === 'convert-from-coin' && c.id === 'bitcoin') opt.selected = true;
                if (selId === 'trade-coin' && c.id === 'bitcoin') opt.selected = true;
                if (selId === 'alert-coin' && c.id === 'bitcoin') opt.selected = true;

                selectEl.appendChild(opt);
            });
        });
    }

    // Fetch historic data points
    async function fetchHistoricalData(coinId, interval, historyDays) {
        const now = Date.now();
        try {
            // Calculate start time
            const start = now - (historyDays * 24 * 60 * 60 * 1000);

            const res = await fetch(`${BASE_REST_URL}/assets/${coinId}/history?interval=${interval}&start=${start}&end=${now}`);
            if (!res.ok) throw new Error("History fetch failure");
            const json = await res.json();
            return json.data;
        } catch (e) {
            console.warn(`Failed to retrieve history for ${coinId}, generating simulated curve.`, e);
            // Simulate curve
            const points = [];
            const activeCoin = STATE.coinMap[coinId] || { priceUsd: 100 };
            let basePrice = activeCoin.priceUsd * 0.9;
            for (let i = 0; i < 30; i++) {
                basePrice = basePrice * (1 + (Math.random() * 0.06 - 0.028));
                points.push({
                    time: now - ((30 - i) * 24 * 60 * 60 * 1000),
                    priceUsd: basePrice.toFixed(4)
                });
            }
            return points;
        }
    }

    // -------------------------------------------------------------------------
    // 3. LOW-LATENCY REAL-TIME WEBSOCKET (COINCAP INTERFACE)
    // -------------------------------------------------------------------------
    let ws = null;
    function initWebSocket() {
        try {
            // CoinCap supports streaming prices for all assets or selected list
            // We connect to ALL to stream updates dynamically
            ws = new WebSocket('wss://ws.coincap.io/prices?assets=ALL');

            ws.onopen = () => {
                console.log('Low-latency secure WebSocket linked successfully.');
            };

            ws.onmessage = (event) => {
                const message = JSON.parse(event.data);

                // Track if any changes occurred
                let updated = false;

                for (const [coinId, priceStr] of Object.entries(message)) {
                    const price = parseFloat(priceStr);
                    const coin = STATE.coinMap[coinId];

                    if (coin) {
                        const oldPrice = coin.priceUsd;
                        if (oldPrice === price) continue;

                        coin.priceUsd = price;
                        updated = true;

                        // Handle ticking visual animations if dashboard is visible
                        if (STATE.activePanel === 'panel-dashboard') {
                            triggerPriceFlash(coinId, price > oldPrice);
                        }

                        // Execute active price alarms checks
                        checkPriceAlerts(coinId, price);
                    }
                }

                if (updated) {
                    // Dynamic updates
                    updatePortfolioValue();
                    updateConverterQuote();

                    // If charting panel or converter rates are open, refresh stats
                    if (STATE.activePanel === 'panel-charting' && !STATE.comparisonActive) {
                        const currentCoin = STATE.coinMap[STATE.activeChartCoinId];
                        if (currentCoin) {
                            document.getElementById('metric-price').textContent = formatCurrency(currentCoin.priceUsd);
                        }
                    }
                }
            };

            ws.onerror = (err) => {
                console.warn("WebSocket error occurred, keeping fallback polling active.", err);
            };

            ws.onclose = () => {
                console.log("WebSocket connection disconnected. Reconnecting in 5s...");
                setTimeout(initWebSocket, 5000);
            };

        } catch (e) {
            console.error("Could not initialize WebSocket nodes", e);
        }
    }

    // Trigger green/red glow flash animation on table rows or featured cards
    function triggerPriceFlash(coinId, isUp) {
        const row = document.getElementById(`row-${coinId}`);
        const priceCell = document.getElementById(`price-val-${coinId}`);
        const featPrice = document.getElementById(`feat-price-${coinId}`);
        const featChange = document.getElementById(`feat-change-${coinId}`);

        const flashClass = isUp ? 'tick-up' : 'tick-down';
        const colorClass = isUp ? 'val-up' : 'val-down';
        const textSymbol = isUp ? '▲' : '▼';

        // Update table row
        if (row && priceCell) {
            priceCell.textContent = formatCurrency(STATE.coinMap[coinId].priceUsd);

            // Also update change cell dynamically if changed
            const changeCell = row.querySelector('.change-cell');
            if (changeCell) {
                const changeVal = STATE.coinMap[coinId].changePercent24Hr;
                changeCell.className = `change-cell ${changeVal >= 0 ? 'val-up' : 'val-down'}`;
                changeCell.textContent = `${changeVal >= 0 ? '+' : ''}${changeVal.toFixed(2)}%`;
            }

            row.classList.remove('tick-up', 'tick-down');
            void row.offsetWidth; // Trigger CSS reflow
            row.classList.add(flashClass);

            setTimeout(() => {
                row.classList.remove('tick-up', 'tick-down');
            }, 1000);
        }

        // Update top featured cards
        if (featPrice && STATE.coinMap[coinId]) {
            const coin = STATE.coinMap[coinId];
            featPrice.textContent = formatCurrency(coin.priceUsd);
            if (featChange) {
                featChange.className = colorClass;
                featChange.textContent = `${coin.changePercent24Hr >= 0 ? '+' : ''}${coin.changePercent24Hr.toFixed(2)}%`;
            }
        }
    }

    // -------------------------------------------------------------------------
    // 4. DATA RENDERING & WEB LAYOUT
    // -------------------------------------------------------------------------

    // Format utility helpers
    function formatCurrency(val) {
        if (val === undefined || isNaN(val)) return '$0.00';
        if (val < 0.01) return '$' + parseFloat(val).toFixed(6);
        if (val < 1.0) return '$' + parseFloat(val).toFixed(4);
        return '$' + parseFloat(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatNumberAbbr(num) {
        if (num >= 1e12) return (num / 1e12).toFixed(2) + 'T';
        if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
        if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
        return num.toLocaleString();
    }

    // Hash-based single-page routing table
    const ROUTES = {
        '#/dashboard': 'panel-dashboard',
        '#/charting': 'panel-charting',
        '#/converter': 'panel-converter',
        '#/portfolio': 'panel-portfolio',
        '#/alerts': 'panel-alerts',
        '#/learn': 'panel-learn'
    };

    function handleRoute() {
        let hash = window.location.hash;

        // Default route fallback
        if (!ROUTES[hash]) {
            hash = '#/dashboard';
            window.location.hash = hash;
            return;
        }

        const targetId = ROUTES[hash];

        // Remove active class from all items and toggle on current
        document.querySelectorAll('.nav-item').forEach(nav => {
            const matches = nav.getAttribute('href') === hash;
            nav.classList.toggle('active', matches);
        });

        // Hide all panel sections
        document.querySelectorAll('.panel-section').forEach(pan => pan.classList.add('d-none'));

        // Reveal active panel
        const targetPanel = document.getElementById(targetId);
        if (targetPanel) targetPanel.classList.remove('d-none');

        STATE.activePanel = targetId;

        // Update main header titles
        const titleEl = document.getElementById('current-panel-title');
        const subtitleEl = document.getElementById('current-panel-subtitle');
        if (!titleEl || !subtitleEl) return;

        if (targetId === 'panel-dashboard') {
            titleEl.textContent = 'Market Dashboard';
            subtitleEl.textContent = 'Real-time cryptocurrency statistics and trends';
            renderMarketTable();
        } else if (targetId === 'panel-charting') {
            titleEl.textContent = 'Apex Charts Suite';
            subtitleEl.textContent = 'In-depth historical asset visualization and side-by-side comparison';
            loadDeepDiveChart(STATE.activeChartCoinId);
        } else if (targetId === 'panel-converter') {
            titleEl.textContent = 'Converter Exchange';
            subtitleEl.textContent = 'Cross currency exchange calculator';
        } else if (targetId === 'panel-portfolio') {
            titleEl.textContent = 'Virtual Trading simulator';
            subtitleEl.textContent = 'Test strategies using fake USD capital';
            updatePortfolioValue();
            renderPortfolioHoldings();
        } else if (targetId === 'panel-alerts') {
            titleEl.textContent = 'Smart Price Alarms';
            subtitleEl.textContent = 'Configure real-time automated threshold triggers';
            renderAlertsList();
        } else if (targetId === 'panel-learn') {
            titleEl.textContent = 'Academy & Learn';
            subtitleEl.textContent = 'Master Web3 fundamentals to earn trading credits';
        }
    }

    // Bind hash change listener
    window.addEventListener('hashchange', handleRoute);

    // Theme selector
    document.querySelectorAll('.theme-dot').forEach(dot => {
        dot.addEventListener('click', () => {
            const theme = dot.getAttribute('data-theme');
            document.body.className = `theme-${theme}`;

            document.querySelectorAll('.theme-dot').forEach(d => d.classList.remove('active'));
            dot.classList.add('active');

            STATE.activeTheme = theme;
            localStorage.setItem('apex_theme', theme);

            // Re-render chart since gradient colors changed!
            if (STATE.activePanel === 'panel-charting') {
                loadDeepDiveChart(STATE.activeChartCoinId);
            }
        });
    });

    // Core table renderer
    function renderMarketTable() {
        const tbody = document.getElementById('market-table-body');
        if (!tbody) return;

        // Apply filters
        let filteredCoins = [...STATE.coins];

        // Filter tabs (All vs Watchlist)
        const activeFilter = document.querySelector('#market-filter-tabs .active')?.getAttribute('data-filter') || 'all';
        if (activeFilter === 'watchlist') {
            filteredCoins = filteredCoins.filter(c => STATE.watchlist.has(c.id));
        }

        // Search Query
        if (STATE.searchQuery.trim() !== '') {
            const q = STATE.searchQuery.toLowerCase();
            filteredCoins = filteredCoins.filter(c =>
                c.name.toLowerCase().includes(q) ||
                c.symbol.toLowerCase().includes(q)
            );
        }

        // Sorting Logic
        filteredCoins.sort((a, b) => {
            let valA = a[STATE.sorting.key];
            let valB = b[STATE.sorting.key];

            if (typeof valA === 'string') {
                return STATE.sorting.direction === 'asc'
                    ? valA.localeCompare(valB)
                    : valB.localeCompare(valA);
            } else {
                return STATE.sorting.direction === 'asc' ? valA - valB : valB - valA;
            }
        });

        if (filteredCoins.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="color:var(--text-muted);">No assets found matching filters.</td></tr>`;
            return;
        }

        tbody.innerHTML = '';
        filteredCoins.forEach(coin => {
            const tr = document.createElement('tr');
            tr.id = `row-${coin.id}`;

            // Single click opens up the coin details growth graph modal!
            tr.addEventListener('click', (e) => {
                if (e.target.closest('.btn-star') || e.target.closest('.action-cell')) return;
                openCoinDetailModal(coin.id);
            });

            const isStarred = STATE.watchlist.has(coin.id);
            const profitLossClass = coin.changePercent24Hr >= 0 ? 'val-up' : 'val-down';

            tr.innerHTML = `
                <td class="rank-cell">#${coin.rank}</td>
                <td>
                    <div class="coin-logo-name">
                        <div class="coin-circle" style="background:${getRandomColor(coin.symbol)}; color:#fff">
                            ${coin.symbol.charAt(0)}
                        </div>
                        <div>
                            <span class="coin-full-name">${coin.name}</span>
                            <span class="coin-ticker-symbol">${coin.symbol}</span>
                        </div>
                    </div>
                </td>
                <td id="price-val-${coin.id}" class="coin-val-bold">${formatCurrency(coin.priceUsd)}</td>
                <td class="change-cell ${profitLossClass}">${coin.changePercent24Hr >= 0 ? '+' : ''}${coin.changePercent24Hr.toFixed(2)}%</td>
                <td>$${formatNumberAbbr(coin.marketCapUsd)}</td>
                <td>$${formatNumberAbbr(coin.volumeUsd24Hr)}</td>
                <td class="action-cell">
                    <button class="btn-star ${isStarred ? 'starred' : ''}" data-id="${coin.id}">
                        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9" />
                        </svg>
                    </button>
                </td>
            `;

            tbody.appendChild(tr);
        });

        // Add favorites click list
        tbody.querySelectorAll('.btn-star').forEach(star => {
            star.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = star.getAttribute('data-id');
                if (STATE.watchlist.has(id)) {
                    STATE.watchlist.delete(id);
                    star.classList.remove('starred');
                    showToastAlert("Watchlist Removed", `${STATE.coinMap[id]?.name} removed from your watchlist.`, false);
                } else {
                    STATE.watchlist.add(id);
                    star.classList.add('starred');
                    showToastAlert("Watchlist Added", `${STATE.coinMap[id]?.name} pinned to watchlist!`, true);
                }
                saveStateItem('apex_watchlist', Array.from(STATE.watchlist));

                // If filter tab is watchlist, immediately re-render to reflect removal
                if (activeFilter === 'watchlist') {
                    renderMarketTable();
                }
            });
        });
    }

    // Helper to generate distinct background colors for letters
    function getRandomColor(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        const colors = [
            '#f7931a', '#627eea', '#14f195', '#ff007f', '#26a17b', '#00e676',
            '#00b0ff', '#2979ff', '#651fff', '#d500f9', '#f50057', '#ff3d00'
        ];
        return colors[Math.abs(hash) % colors.length];
    }

    // Search inputs binding
    document.getElementById('global-search').addEventListener('input', (e) => {
        STATE.searchQuery = e.target.value;
        if (STATE.activePanel === 'panel-dashboard') {
            renderMarketTable();
        }
    });

    // Market filter tabs
    document.querySelectorAll('#market-filter-tabs .toggle-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('#market-filter-tabs .toggle-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderMarketTable();
        });
    });

    // Sorting columns binding
    document.querySelectorAll('.crypto-table th.sortable').forEach(th => {
        th.addEventListener('click', () => {
            const key = th.getAttribute('data-sort');

            document.querySelectorAll('.crypto-table th').forEach(h => h.classList.remove('sort-active'));
            th.classList.add('sort-active');

            if (STATE.sorting.key === key) {
                STATE.sorting.direction = STATE.sorting.direction === 'asc' ? 'desc' : 'asc';
            } else {
                STATE.sorting.key = key;
                STATE.sorting.direction = 'asc';
            }
            renderMarketTable();
        });
    });

    // Render static top card sparkline plots
    function renderFeaturedCoins() {
        const top3 = ['bitcoin', 'ethereum', 'solana'];

        top3.forEach(coinId => {
            const coin = STATE.coinMap[coinId];
            if (!coin) return;

            // Render stats
            const priceEl = document.getElementById(`feat-price-${coinId}`);
            const changeEl = document.getElementById(`feat-change-${coinId}`);

            if (priceEl) priceEl.textContent = formatCurrency(coin.priceUsd);
            if (changeEl) {
                changeEl.className = coin.changePercent24Hr >= 0 ? 'val-up' : 'val-down';
                changeEl.textContent = `${coin.changePercent24Hr >= 0 ? '+' : ''}${coin.changePercent24Hr.toFixed(2)}%`;
            }

            // Draw micro glowing sparkline chart
            drawSparkline(coinId);
        });

        // Click featured card opens details modal
        document.querySelectorAll('.featured-card').forEach(card => {
            card.addEventListener('click', () => {
                const coinId = card.getAttribute('data-coin-id');
                openCoinDetailModal(coinId);
            });
        });
    }

    function drawSparkline(coinId) {
        const ctx = document.getElementById(`sparkline-${coinId}`);
        if (!ctx) return;

        // Strip old charts
        if (STATE.sparklines[coinId]) {
            STATE.sparklines[coinId].destroy();
        }

        // Generate clean mock historic sparklines based on 24h performance
        const coin = STATE.coinMap[coinId];
        const points = 10;
        const data = [];
        let price = coin.priceUsd;

        // Work backwards to build sparklines
        const percentChange = coin.changePercent24Hr / 100;
        const startPrice = price / (1 + percentChange);
        const step = (price - startPrice) / points;

        for (let i = 0; i <= points; i++) {
            // Add slight randomness
            const noise = (Math.random() - 0.5) * (coin.priceUsd * 0.005);
            data.push(startPrice + (step * i) + noise);
        }

        const isPositive = coin.changePercent24Hr >= 0;
        const strokeColor = isPositive ? '#10b981' : '#ef4444';

        // Build Canvas gradient highlight
        const gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 40);
        gradient.addColorStop(0, isPositive ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        STATE.sparklines[coinId] = new Chart(ctx, {
            type: 'line',
            data: {
                labels: Array(points + 1).fill(''),
                datasets: [{
                    data: data,
                    borderColor: strokeColor,
                    borderWidth: 1.5,
                    pointRadius: 0,
                    fill: true,
                    backgroundColor: gradient,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { enabled: false } },
                scales: {
                    x: { display: false },
                    y: { display: false }
                }
            }
        });
    }

    // Render Trending lists (Gainers, Losers, Volume)
    function renderTrending() {
        const container = document.getElementById('trending-list-container');
        if (!container) return;

        const activeType = document.querySelector('#trending-tab-controls .active')?.getAttribute('data-type') || 'gainers';
        let sorted = [...STATE.coins];

        if (activeType === 'gainers') {
            sorted.sort((a, b) => b.changePercent24Hr - a.changePercent24Hr);
        } else if (activeType === 'losers') {
            sorted.sort((a, b) => a.changePercent24Hr - b.changePercent24Hr);
        } else if (activeType === 'volume') {
            sorted.sort((a, b) => b.volumeUsd24Hr - a.volumeUsd24Hr);
        }

        container.innerHTML = '';

        // Top 5 elements
        sorted.slice(0, 5).forEach(c => {
            const row = document.createElement('div');
            row.className = 'trending-row';
            row.addEventListener('click', () => {
                openCoinDetailModal(c.id);
            });

            const colorClass = c.changePercent24Hr >= 0 ? 'val-up' : 'val-down';
            let displayVal = `${c.changePercent24Hr >= 0 ? '+' : ''}${c.changePercent24Hr.toFixed(2)}%`;
            if (activeType === 'volume') {
                displayVal = `$${formatNumberAbbr(c.volumeUsd24Hr)}`;
            }

            row.innerHTML = `
                <div class="coin-info-left">
                    <span class="coin-symbol-badge">${c.symbol}</span>
                    <span class="coin-name-txt">${c.name}</span>
                </div>
                <div class="coin-perf-right">
                    <div class="coin-val-bold">${formatCurrency(c.priceUsd)}</div>
                    <span class="${activeType !== 'volume' ? colorClass : ''}" style="font-size:11px; font-weight:700;">${displayVal}</span>
                </div>
            `;
            container.appendChild(row);
        });
    }

    // Handle trending tab toggles
    document.querySelectorAll('#trending-tab-controls .toggle-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('#trending-tab-controls .toggle-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderTrending();
        });
    });

    // Update Fear and Greed indicator speedometer needle
    function updateFearGreedIndex() {
        const needle = document.getElementById('gauge-needle');
        const scoreVal = document.getElementById('fg-score-val');
        const scoreLabel = document.getElementById('fg-score-label');

        if (!needle || !scoreVal || !scoreLabel) return;

        // Daily random score with standard deviations around Greed state
        const score = Math.floor(Math.random() * 15) + 60; // Fluctuates between 60 and 75

        // Map 0-100 score to degrees: Needle starts at rotate(-90deg) at 0, rotate(90deg) at 100
        const degrees = (score / 100) * 180 - 90;

        // Apply smooth transition rotation
        needle.setAttribute('transform', `rotate(${degrees}, 90, 90)`);
        scoreVal.textContent = score;

        if (score >= 75) {
            scoreLabel.textContent = "EXTREME GREED";
            scoreLabel.style.color = "#00ff87";
        } else if (score >= 55) {
            scoreLabel.textContent = "GREED";
            scoreLabel.style.color = "#10b981";
        } else if (score >= 45) {
            scoreLabel.textContent = "NEUTRAL";
            scoreLabel.style.color = "#f1c40f";
        } else if (score >= 25) {
            scoreLabel.textContent = "FEAR";
            scoreLabel.style.color = "#ff8c00";
        } else {
            scoreLabel.textContent = "EXTREME FEAR";
            scoreLabel.style.color = "#ef4444";
        }
    }

    // -------------------------------------------------------------------------
    // 5. DEEP DIVE HISTORICAL CHARTING & COMPARISONS
    // -------------------------------------------------------------------------

    // Switch charting timeframe
    document.querySelectorAll('#chart-timeframe-controls .btn-timeframe').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#chart-timeframe-controls .btn-timeframe').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            STATE.chartInterval = btn.getAttribute('data-interval');
            STATE.chartDays = parseInt(btn.getAttribute('data-history'));

            if (STATE.comparisonActive) {
                executeAssetsComparison();
            } else {
                loadDeepDiveChart(STATE.activeChartCoinId);
            }
        });
    });

    async function loadDeepDiveChart(coinId) {
        const coin = STATE.coinMap[coinId] || STATE.coins[0];
        if (!coin) return;

        STATE.activeChartCoinId = coinId;
        STATE.comparisonActive = false;

        // Remove active elements from comparison
        document.getElementById('compare-matrix-panel').classList.add('d-none');
        document.getElementById('toggle-comparison-btn').textContent = "Enable Asset Comparison";
        document.getElementById('comparison-selector-pane').classList.add('d-none');

        // Render headers
        document.getElementById('chart-active-name').textContent = `${coin.name} (${coin.symbol})`;
        const activeLogo = document.getElementById('chart-active-logo');
        activeLogo.textContent = coin.symbol.charAt(0);
        activeLogo.style.background = getRandomColor(coin.symbol);

        const changeEl = document.getElementById('chart-active-change');
        changeEl.className = coin.changePercent24Hr >= 0 ? 'val-up' : 'val-down';
        changeEl.textContent = `${coin.changePercent24Hr >= 0 ? '▲ +' : '▼ '}${coin.changePercent24Hr.toFixed(2)}%`;

        // Render metrics cards
        document.getElementById('metric-price').textContent = formatCurrency(coin.priceUsd);
        document.getElementById('metric-vwap').textContent = formatCurrency(coin.vwap24Hr);
        document.getElementById('metric-mcap').textContent = `$${formatNumberAbbr(coin.marketCapUsd)}`;
        document.getElementById('metric-volume').textContent = `$${formatNumberAbbr(coin.volumeUsd24Hr)}`;
        document.getElementById('metric-supply').textContent = `${formatNumberAbbr(coin.supply)} ${coin.symbol}`;

        // Fetch prices history
        const history = await fetchHistoricalData(coinId, STATE.chartInterval, STATE.chartDays);

        const labels = history.map(h => {
            const date = new Date(h.time);
            return STATE.chartDays === 1
                ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        });
        const prices = history.map(h => parseFloat(h.priceUsd));

        // Draw deep chart
        drawMainChart(labels, [{
            label: coin.name,
            data: prices,
            accent: 'var(--accent-1)',
            axis: 'y'
        }]);
    }

    // Base drawer using Chart.js with neon ambient gradients
    function drawMainChart(labels, datasets) {
        const ctx = document.getElementById('main-analytics-chart');
        if (!ctx) return;

        if (STATE.mainChart) {
            STATE.mainChart.destroy();
        }

        // Setup theme neon gradients
        const ctx2d = ctx.getContext('2d');
        const gradients = datasets.map(d => {
            const grad = ctx2d.createLinearGradient(0, 0, 0, 350);
            const colorRgb = d.accent === 'var(--accent-1)' ? 'rgba(var(--accent-rgb), 0.25)' : 'rgba(255, 0, 127, 0.25)';
            grad.addColorStop(0, colorRgb);
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            return grad;
        });

        const formattedDatasets = datasets.map((d, idx) => {
            const stroke = d.accent === 'var(--accent-1)' ? getComputedStyle(document.body).getPropertyValue('--accent-1').trim() || '#00f2fe' : '#ff007f';
            return {
                label: d.label,
                data: d.data,
                borderColor: stroke,
                borderWidth: 2,
                pointRadius: d.data.length > 50 ? 0 : 2,
                pointHoverRadius: 6,
                fill: true,
                backgroundColor: gradients[idx],
                tension: 0.35,
                yAxisID: d.axis
            };
        });

        // Setup Chart scales
        const scales = {
            x: {
                grid: { color: 'rgba(255, 255, 255, 0.03)' },
                ticks: { color: 'var(--text-secondary)', maxTicksLimit: 8 }
            },
            y: {
                type: 'linear',
                display: true,
                position: 'left',
                grid: { color: 'rgba(255, 255, 255, 0.03)' },
                ticks: {
                    color: 'var(--text-secondary)',
                    callback: (value) => '$' + formatNumberAbbr(value)
                }
            }
        };

        // If secondary comparison asset is active, add double axis scaling!
        if (datasets.length > 1) {
            scales.y2 = {
                type: 'linear',
                display: true,
                position: 'right',
                grid: { drawOnChartArea: false }, // Only draw grid for primary
                ticks: {
                    color: '#ff007f',
                    callback: (value) => '$' + formatNumberAbbr(value)
                }
            };
        }

        STATE.mainChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: formattedDatasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: datasets.length > 1,
                        labels: { color: 'var(--text-primary)', font: { family: 'Outfit', weight: '600' } }
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: 'rgba(12, 14, 18, 0.95)',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderWidth: 1,
                        titleFont: { family: 'Outfit', size: 14, weight: '700' },
                        bodyFont: { family: 'Outfit', size: 13 },
                        callbacks: {
                            label: (context) => {
                                return `${context.dataset.label}: ${formatCurrency(context.raw)}`;
                            }
                        }
                    }
                },
                scales: scales
            }
        });
    }

    // Toggle comparison widget inputs display
    const toggleCompareBtn = document.getElementById('toggle-comparison-btn');
    const comparePane = document.getElementById('comparison-selector-pane');

    toggleCompareBtn.addEventListener('click', () => {
        if (comparePane.classList.contains('d-none')) {
            comparePane.classList.remove('d-none');
            toggleCompareBtn.textContent = "Disable Comparison Suite";
            STATE.comparisonActive = true;
            executeAssetsComparison();
        } else {
            comparePane.classList.add('d-none');
            toggleCompareBtn.textContent = "Enable Asset Comparison";
            STATE.comparisonActive = false;
            loadDeepDiveChart(STATE.activeChartCoinId);
        }
    });

    document.getElementById('execute-comparison-btn').addEventListener('click', () => {
        executeAssetsComparison();
    });

    async function executeAssetsComparison() {
        const coinId1 = document.getElementById('compare-coin-1').value;
        const coinId2 = document.getElementById('compare-coin-2').value;

        if (coinId1 === coinId2) {
            showToastAlert("Invalid Comparison", "Please select two different assets to compare.", false);
            return;
        }

        STATE.compareCoinId1 = coinId1;
        STATE.compareCoinId2 = coinId2;
        STATE.comparisonActive = true;

        const coin1 = STATE.coinMap[coinId1];
        const coin2 = STATE.coinMap[coinId2];

        // Renders visual overlays
        document.getElementById('chart-active-name').textContent = `${coin1.name} (Blue) vs ${coin2.name} (Pink)`;
        document.getElementById('chart-active-change').className = 'val-up';
        document.getElementById('chart-active-change').textContent = `Dual Axis Performance Chart`;
        document.getElementById('chart-active-logo').textContent = '⚖';

        // Load historical datasets
        const history1 = await fetchHistoricalData(coinId1, STATE.chartInterval, STATE.chartDays);
        const history2 = await fetchHistoricalData(coinId2, STATE.chartInterval, STATE.chartDays);

        // Map and align timestamps
        const labels = history1.map(h => {
            const date = new Date(h.time);
            return STATE.chartDays === 1
                ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        });
        const prices1 = history1.map(h => parseFloat(h.priceUsd));
        const prices2 = history2.map(h => parseFloat(h.priceUsd));

        drawMainChart(labels, [
            { label: coin1.name, data: prices1, accent: 'var(--accent-1)', axis: 'y' },
            { label: coin2.name, data: prices2, accent: '#ff007f', axis: 'y2' }
        ]);

        // Draw side by side variance table matrix
        renderComparisonMatrix(coin1, coin2);
    }

    function renderComparisonMatrix(coin1, coin2) {
        const matrixPanel = document.getElementById('compare-matrix-panel');
        const matrixBody = document.getElementById('compare-matrix-body');

        document.getElementById('compare-name-1').textContent = coin1.name;
        document.getElementById('compare-name-2').textContent = coin2.name;

        matrixPanel.classList.remove('d-none');
        matrixBody.innerHTML = '';

        const metrics = [
            { label: 'Market Capitalization', key: 'marketCapUsd', type: 'currency_abbr' },
            { label: 'Current Price', key: 'priceUsd', type: 'currency' },
            { label: '24h Change (%)', key: 'changePercent24Hr', type: 'percent' },
            { label: '24h Volume', key: 'volumeUsd24Hr', type: 'currency_abbr' },
            { label: 'Circulating Supply', key: 'supply', type: 'supply' }
        ];

        metrics.forEach(m => {
            const tr = document.createElement('tr');

            let val1 = coin1[m.key];
            let val2 = coin2[m.key];

            let str1 = '', str2 = '', variance = '';

            if (m.type === 'currency_abbr') {
                str1 = '$' + formatNumberAbbr(val1);
                str2 = '$' + formatNumberAbbr(val2);
                variance = val2 > 0 ? `${((val1 - val2) / val2 * 100).toFixed(1)}%` : 'N/A';
            } else if (m.type === 'currency') {
                str1 = formatCurrency(val1);
                str2 = formatCurrency(val2);
                variance = 'Direct Value';
            } else if (m.type === 'percent') {
                str1 = `${val1 >= 0 ? '+' : ''}${val1.toFixed(2)}%`;
                str2 = `${val2 >= 0 ? '+' : ''}${val2.toFixed(2)}%`;
                variance = `${(val1 - val2).toFixed(2)}% net delta`;
            } else if (m.type === 'supply') {
                str1 = `${formatNumberAbbr(val1)} ${coin1.symbol}`;
                str2 = `${formatNumberAbbr(val2)} ${coin2.symbol}`;
                variance = 'Distinct supply cap';
            }

            const varClass = variance.includes('-') ? 'val-down' : 'val-up';

            tr.innerHTML = `
                <td style="font-weight: 600;">${m.label}</td>
                <td style="color:var(--accent-1); font-weight:700;">${str1}</td>
                <td style="color:#ff007f; font-weight:700;">${str2}</td>
                <td class="${varClass}" style="font-weight:700;">${variance}</td>
            `;
            matrixBody.appendChild(tr);
        });
    }

    // -------------------------------------------------------------------------
    // 6. MULTI-CURRENCY CONVERTER CALCULATIONS
    // -------------------------------------------------------------------------
    const fromAmountEl = document.getElementById('convert-from-amount');
    const toAmountEl = document.getElementById('convert-to-amount');
    const fromCoinSelect = document.getElementById('convert-from-coin');
    const toCoinSelect = document.getElementById('convert-to-coin');

    // Re-calculate converter fields
    function updateConverterQuote() {
        if (!fromAmountEl || !toAmountEl || !fromCoinSelect || !toCoinSelect) return;

        const fromCoinId = fromCoinSelect.value;
        const toVal = toCoinSelect.value;

        const fromCoin = STATE.coinMap[fromCoinId];
        if (!fromCoin) return;

        const fromPriceUsd = fromCoin.priceUsd;
        let toPriceUsd = 1.0; // Defaults to USD (1.0)

        // Check if fiat selection or crypto
        if (toVal === 'usd') toPriceUsd = 1.0;
        else if (toVal === 'eur') toPriceUsd = 1.07;  // Approx fixed conversion rates for display
        else if (toVal === 'gbp') toPriceUsd = 1.27;
        else if (toVal === 'jpy') toPriceUsd = 0.0064;
        else if (toVal === 'aud') toPriceUsd = 0.66;
        else {
            const targetCoin = STATE.coinMap[toVal];
            if (targetCoin) toPriceUsd = targetCoin.priceUsd;
        }

        // Execute conversions
        const fromQty = parseFloat(fromAmountEl.value) || 0;
        const valueInUsd = fromQty * fromPriceUsd;
        const targetQty = valueInUsd / toPriceUsd;

        toAmountEl.value = targetQty < 0.001 ? targetQty.toFixed(8) : targetQty.toFixed(4);

        // Update Quote text
        const oneUnitToTarget = fromPriceUsd / toPriceUsd;
        document.getElementById('converter-quote-txt').textContent = `1 ${fromCoin.symbol} = ${(oneUnitToTarget < 0.001 ? oneUnitToTarget.toFixed(6) : oneUnitToTarget.toFixed(3))} ${toVal.toUpperCase()}`;
    }

    // Add list of fiat currencies inside you receive select
    fromCoinSelect.addEventListener('change', updateConverterQuote);
    toCoinSelect.addEventListener('change', updateConverterQuote);
    fromAmountEl.addEventListener('input', updateConverterQuote);

    // Swap button click swap
    document.getElementById('btn-converter-swap').addEventListener('click', () => {
        const fromVal = fromCoinSelect.value;
        const toVal = toCoinSelect.value;

        // Swapping is only valid if target receive is a cryptocurrency
        const isTargetCrypto = STATE.coinMap[toVal] !== undefined;

        if (isTargetCrypto) {
            fromCoinSelect.value = toVal;
            toCoinSelect.value = fromVal;
            updateConverterQuote();
            showToastAlert("Swapped Converter", "Inverted conversion variables.", true);
        } else {
            showToastAlert("Swap Restricted", "Can only swap if both are cryptocurrencies.", false);
        }
    });

    // Populate the fiat valuations grid in right pane
    function renderConverterRatesGrid() {
        const grid = document.getElementById('converter-rates-list');
        if (!grid) return;

        grid.innerHTML = '';

        const fiats = [
            { name: 'US Dollar', symbol: 'USD', rate: 1.0 },
            { name: 'Euro Union', symbol: 'EUR', rate: 1.07 },
            { name: 'British Pound', symbol: 'GBP', rate: 1.27 },
            { name: 'Japanese Yen', symbol: 'JPY', rate: 0.0064 },
            { name: 'Australian Dollar', symbol: 'AUD', rate: 0.66 },
            { name: 'Canadian Dollar', symbol: 'CAD', rate: 0.73 }
        ];

        fiats.forEach(f => {
            const row = document.createElement('div');
            row.className = 'trending-row';

            // Render how much 1 BTC/ETH gets in this fiat
            const btc = STATE.coinMap['bitcoin'];
            let btcPrice = btc ? btc.priceUsd : 68000;
            const exchangeRate = btcPrice / f.rate;

            row.innerHTML = `
                <div class="coin-info-left">
                    <span class="coin-symbol-badge" style="background:rgba(255,255,255,0.06);">${f.symbol}</span>
                    <span class="coin-name-txt">${f.name}</span>
                </div>
                <div class="coin-perf-right">
                    <div class="coin-val-bold">${exchangeRate.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                    <span style="font-size:11px; color:var(--text-muted);">BTC valuation rate</span>
                </div>
            `;
            grid.appendChild(row);
        });
    }

    // -------------------------------------------------------------------------
    // 7. PORTFOLIO TRADING SIMULATOR & LEDGERS
    // -------------------------------------------------------------------------
    const holdingsBody = document.getElementById('portfolio-holdings-body');
    const ledgerBody = document.getElementById('portfolio-ledger-body');
    const totalValEl = document.getElementById('portfolio-total-val');
    const cashValEl = document.getElementById('portfolio-cash-bal');
    const cryptoValEl = document.getElementById('portfolio-crypto-val');
    const netReturnEl = document.getElementById('portfolio-total-return');

    // Trade console buttons execution
    document.getElementById('btn-execute-trade').addEventListener('click', () => {
        const type = document.getElementById('trade-action').value;
        const coinId = document.getElementById('trade-coin').value;
        const amountUsd = parseFloat(document.getElementById('trade-amount').value) || 0;

        if (amountUsd <= 0) {
            showToastAlert("Invalid Trade", "Please specify a positive dollar investment.", false);
            return;
        }

        const coin = STATE.coinMap[coinId];
        if (!coin) {
            showToastAlert("Invalid Asset", "Specified asset not in database.", false);
            return;
        }

        const coinPrice = coin.priceUsd;

        if (type === 'buy') {
            // Check if user has sufficient cash
            if (STATE.portfolio.cash < amountUsd) {
                showToastAlert("Insufficient Cash", `Trade requires $${amountUsd.toFixed(2)} USD but you only have $${STATE.portfolio.cash.toFixed(2)} USD.`, false);
                return;
            }

            // Deduct cash
            STATE.portfolio.cash -= amountUsd;

            // Compute bought quantity
            const qty = amountUsd / coinPrice;

            // Log position holdings
            if (!STATE.portfolio.holdings[coinId]) {
                STATE.portfolio.holdings[coinId] = { qty: 0, avgPrice: 0 };
            }

            const currentHolding = STATE.portfolio.holdings[coinId];
            const newQty = currentHolding.qty + qty;
            const newAvgPrice = ((currentHolding.qty * currentHolding.avgPrice) + amountUsd) / newQty;

            currentHolding.qty = newQty;
            currentHolding.avgPrice = newAvgPrice;

            // Log Transaction history
            STATE.portfolio.ledger.unshift({
                timestamp: new Date().toLocaleString(),
                action: 'BUY',
                coinId: coinId,
                symbol: coin.symbol,
                qty: qty,
                price: coinPrice,
                total: amountUsd
            });

            showToastAlert("Trade Executed", `Successfully purchased ${qty.toFixed(4)} ${coin.symbol} for $${amountUsd.toFixed(2)} USD!`, true);
        } else if (type === 'sell') {
            const holding = STATE.portfolio.holdings[coinId];
            if (!holding || holding.qty <= 0) {
                showToastAlert("No Holdings", `You do not own any ${coin.symbol} to sell.`, false);
                return;
            }

            // Sell either specified amount, or maximum owned if amount exceeds holdings
            const requestedQty = amountUsd / coinPrice;
            const sellQty = Math.min(requestedQty, holding.qty);
            const proceeds = sellQty * coinPrice;

            // Deduct holdings
            holding.qty -= sellQty;
            if (holding.qty <= 0) {
                delete STATE.portfolio.holdings[coinId];
            }

            // Credit Cash
            STATE.portfolio.cash += proceeds;

            // Log Transaction
            STATE.portfolio.ledger.unshift({
                timestamp: new Date().toLocaleString(),
                action: 'SELL',
                coinId: coinId,
                symbol: coin.symbol,
                qty: sellQty,
                price: coinPrice,
                total: proceeds
            });

            showToastAlert("Trade Executed", `Successfully sold ${sellQty.toFixed(4)} ${coin.symbol} for $${proceeds.toFixed(2)} USD!`, true);
        }

        // Save and refresh UI
        saveStateItem('apex_portfolio', STATE.portfolio);
        updatePortfolioValue();
        renderPortfolioHoldings();
        renderPortfolioLedger();
    });

    // Update stats strip in portfolio top banner
    function updatePortfolioValue() {
        if (!totalValEl || !cashValEl || !cryptoValEl || !netReturnEl) return;

        let cryptoVal = 0.0;

        for (const [coinId, h] of Object.entries(STATE.portfolio.holdings)) {
            const coin = STATE.coinMap[coinId];
            if (coin) {
                cryptoVal += h.qty * coin.priceUsd;
            } else {
                // If coin isn't mapped yet, fallback to average bought price
                cryptoVal += h.qty * h.avgPrice;
            }
        }

        const totalNet = STATE.portfolio.cash + cryptoVal;
        const profitLossDollars = totalNet - 10000.00;
        const profitLossPercent = (profitLossDollars / 10000.00) * 100;

        totalValEl.textContent = formatCurrency(totalNet);
        cashValEl.textContent = formatCurrency(STATE.portfolio.cash);
        cryptoValEl.textContent = formatCurrency(cryptoVal);

        const returnClass = profitLossDollars >= 0 ? 'val-up' : 'val-down';
        netReturnEl.className = returnClass;
        netReturnEl.textContent = `${profitLossDollars >= 0 ? '+' : ''}${profitLossPercent.toFixed(2)}% (${profitLossDollars >= 0 ? '+' : ''}${formatCurrency(profitLossDollars)} P&L)`;

        // Re-draw Doughnut Allocation Chart
        renderAllocationChart(cryptoVal);
    }

    // Toggle holding vs historic ledger views
    document.querySelectorAll('.ledger-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.ledger-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            const activeTab = tab.getAttribute('data-tab');
            if (activeTab === 'holdings') {
                document.getElementById('portfolio-holdings-container').classList.remove('d-none');
                document.getElementById('portfolio-ledger-container').classList.add('d-none');
            } else {
                document.getElementById('portfolio-holdings-container').classList.add('d-none');
                document.getElementById('portfolio-ledger-container').classList.remove('d-none');
                renderPortfolioLedger();
            }
        });
    });

    // Renders active positions holdings table
    function renderPortfolioHoldings() {
        if (!holdingsBody) return;

        const holdings = Object.entries(STATE.portfolio.holdings);

        if (holdings.length === 0) {
            holdingsBody.innerHTML = `<tr><td colspan="7" class="text-center" style="color:var(--text-muted);">Your portfolio is currently empty. Buy some crypto using the Trade Center!</td></tr>`;
            return;
        }

        holdingsBody.innerHTML = '';
        holdings.forEach(([coinId, h]) => {
            const coin = STATE.coinMap[coinId];
            if (!coin || h.qty <= 0) return;

            const currentPrice = coin.priceUsd;
            const currentTotalVal = h.qty * currentPrice;
            const totalCost = h.qty * h.avgPrice;
            const returnUsd = currentTotalVal - totalCost;
            const returnPct = totalCost > 0 ? (returnUsd / totalCost) * 100 : 0.0;

            const tr = document.createElement('tr');

            tr.innerHTML = `
                <td>
                    <div class="coin-logo-name">
                        <div class="coin-circle" style="background:${getRandomColor(coin.symbol)}; color:#fff">
                            ${coin.symbol.charAt(0)}
                        </div>
                        <strong>${coin.name}</strong>
                    </div>
                </td>
                <td>${h.qty.toFixed(4)} <span class="coin-symbol-badge">${coin.symbol}</span></td>
                <td>${formatCurrency(h.avgPrice)}</td>
                <td>${formatCurrency(currentPrice)}</td>
                <td style="font-weight: 700;">${formatCurrency(currentTotalVal)}</td>
                <td class="${returnUsd >= 0 ? 'val-up' : 'val-down'}" style="font-weight: 700;">
                    ${returnUsd >= 0 ? '+' : ''}${returnPct.toFixed(2)}%<br>
                    <span style="font-size:11px; font-weight:500;">${returnUsd >= 0 ? '+' : ''}${formatCurrency(returnUsd)}</span>
                </td>
                <td class="action-cell">
                    <button class="btn btn-sm btn-sell-shortcut" data-id="${coinId}">Sell</button>
                </td>
            `;

            holdingsBody.appendChild(tr);
        });

        // Quick Sell shortcut button click bind
        holdingsBody.querySelectorAll('.btn-sell-shortcut').forEach(btn => {
            btn.addEventListener('click', () => {
                const coinId = btn.getAttribute('data-id');
                document.getElementById('trade-action').value = 'sell';
                document.getElementById('trade-coin').value = coinId;

                // Prefill USD value with maximum holdings
                const holding = STATE.portfolio.holdings[coinId];
                const coin = STATE.coinMap[coinId];
                if (holding && coin) {
                    document.getElementById('trade-amount').value = (holding.qty * coin.priceUsd).toFixed(2);
                }

                // Smooth scroll to trade console
                document.getElementById('trade-amount').focus();
            });
        });
    }

    // Render historical transaction lists
    function renderPortfolioLedger() {
        if (!ledgerBody) return;

        const ledger = STATE.portfolio.ledger;

        if (ledger.length === 0) {
            ledgerBody.innerHTML = `<tr><td colspan="6" class="text-center" style="color:var(--text-muted);">No trades logged yet. Let's make your first investment!</td></tr>`;
            return;
        }

        ledgerBody.innerHTML = '';
        ledger.forEach(entry => {
            const tr = document.createElement('tr');
            const actClass = entry.action === 'BUY' ? 'val-up' : 'val-down';

            tr.innerHTML = `
                <td style="color:var(--text-muted); font-size:12px;">${entry.timestamp}</td>
                <td class="${actClass}" style="font-weight:700;">${entry.action}</td>
                <td><strong>${entry.symbol}</strong></td>
                <td>${entry.qty.toFixed(6)}</td>
                <td>${formatCurrency(entry.price)}</td>
                <td style="font-weight: 700;">${formatCurrency(entry.total)}</td>
            `;
            ledgerBody.appendChild(tr);
        });
    }

    // Allocation Doughnut Chart drawing
    function renderAllocationChart(cryptoTotal) {
        const canvas = document.getElementById('portfolio-allocation-chart');
        if (!canvas) return;

        if (STATE.allocationChart) {
            STATE.allocationChart.destroy();
        }

        // Build data array
        const labels = ['USD Cash'];
        const data = [STATE.portfolio.cash];
        const colors = ['rgba(255, 255, 255, 0.05)'];

        for (const [coinId, h] of Object.entries(STATE.portfolio.holdings)) {
            const coin = STATE.coinMap[coinId];
            if (coin && h.qty > 0) {
                labels.push(coin.symbol);
                data.push(h.qty * coin.priceUsd);
                colors.push(getRandomColor(coin.symbol));
            }
        }

        STATE.allocationChart = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.08)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { color: 'var(--text-secondary)', font: { family: 'Outfit', size: 11 } }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = ((context.raw / total) * 100).toFixed(1);
                                return `${context.label}: ${formatCurrency(context.raw)} (${percentage}%)`;
                            }
                        }
                    }
                },
                cutout: '65%'
            }
        });
    }

    // -------------------------------------------------------------------------
    // 8. PRICE ALARM AND THRESHOLD NOTIFICATIONS
    // -------------------------------------------------------------------------

    // Renders active alarms list
    function renderAlertsList() {
        const listContainer = document.getElementById('active-alerts-list');
        if (!listContainer) return;

        if (STATE.alerts.length === 0) {
            listContainer.innerHTML = `<div class="text-center" style="color:var(--text-muted); font-size:13px; padding:30px 0;">No active price alarms set. Stay notified by adding an alert!</div>`;
            return;
        }

        listContainer.innerHTML = '';
        STATE.alerts.forEach(alert => {
            const coin = STATE.coinMap[alert.coinId] || { name: 'Unknown', symbol: 'N/A' };
            const row = document.createElement('div');
            row.className = 'alert-row-item';

            row.innerHTML = `
                <div class="alert-item-info">
                    <h5>${coin.name} (${coin.symbol})</h5>
                    <span>Trigger condition: goes ${alert.condition}</span>
                </div>
                <div class="alert-item-target">${formatCurrency(alert.target)}</div>
                <div class="alert-actions">
                    <button class="btn-icon-trash" data-alert-id="${alert.id}">
                        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2M10 11v6M14 11v6"/>
                        </svg>
                    </button>
                </div>
            `;

            listContainer.appendChild(row);
        });

        // Click delete binds
        listContainer.querySelectorAll('.btn-icon-trash').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = parseInt(btn.getAttribute('data-alert-id'));
                STATE.alerts = STATE.alerts.filter(a => a.id !== id);
                saveStateItem('apex_alerts', STATE.alerts);
                renderAlertsList();
                showToastAlert("Alarm Deleted", "Price alert has been permanently deleted.", false);
            });
        });
    }

    // Creates new price trigger alarm
    document.getElementById('btn-create-alert').addEventListener('click', () => {
        const coinId = document.getElementById('alert-coin').value;
        const condition = document.getElementById('alert-condition').value;
        const targetPrice = parseFloat(document.getElementById('alert-price').value) || 0;

        if (targetPrice <= 0) {
            showToastAlert("Invalid Trigger Price", "Please select a positive target alert price.", false);
            return;
        }

        const newAlert = {
            id: Date.now(),
            coinId: coinId,
            condition: condition,
            target: targetPrice,
            active: true
        };

        STATE.alerts.push(newAlert);
        saveStateItem('apex_alerts', STATE.alerts);
        renderAlertsList();

        // Reset form
        document.getElementById('alert-price').value = '';

        const coin = STATE.coinMap[coinId] || { name: 'Asset' };
        showToastAlert("Alarm Configured", `Trigger active for ${coin.name} if it goes ${condition} ${formatCurrency(targetPrice)}.`, true);
    });

    // Check price triggers loop
    function checkPriceAlerts(coinId, price) {
        STATE.alerts.forEach(alert => {
            if (alert.coinId === coinId && alert.active) {
                let triggered = false;

                if (alert.condition === 'above' && price >= alert.target) {
                    triggered = true;
                } else if (alert.condition === 'below' && price <= alert.target) {
                    triggered = true;
                }

                if (triggered) {
                    alert.active = false; // Mark inactive to fire once

                    const coin = STATE.coinMap[coinId] || { name: 'Asset', symbol: 'N/A' };

                    // Display glowing Toast
                    showToastAlert("🔔 Alert Triggered!", `${coin.name} has crossed your threshold at ${formatCurrency(price)} USD.`, true, true);

                    // Filter out inactive alerts so they disappear from registry
                    STATE.alerts = STATE.alerts.filter(a => a.id !== alert.id);
                    saveStateItem('apex_alerts', STATE.alerts);

                    if (STATE.activePanel === 'panel-alerts') {
                        renderAlertsList();
                    }
                }
            }
        });
    }

    // Floating glass toast notifier
    function showToastAlert(title, desc, isUp, isSound = false) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = 'alert-toast';

        const colorStyle = isUp ? 'var(--accent-1)' : '#ff007f';
        toast.style.borderColor = colorStyle;

        toast.innerHTML = `
            <div class="toast-icon-wrapper" style="background:rgba(${isUp ? 'var(--accent-rgb)' : '255,0,127'}, 0.1);">
                <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="stroke:${colorStyle};">
                    <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/>
                </svg>
            </div>
            <div class="toast-content-wrapper">
                <div class="toast-title" style="color:${colorStyle};">${title}</div>
                <div class="toast-desc">${desc}</div>
            </div>
        `;

        container.appendChild(toast);

        // Sound indicator
        if (isSound) {
            try {
                const context = new (window.AudioContext || window.webkitAudioContext)();
                const osc = context.createOscillator();
                const gain = context.createGain();

                osc.connect(gain);
                gain.connect(context.destination);

                osc.frequency.setValueAtTime(880, context.currentTime); // A5 note
                gain.gain.setValueAtTime(0.1, context.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.35);

                osc.start();
                osc.stop(context.currentTime + 0.4);
            } catch (e) {
                console.log("Audio not allowed by client policy.");
            }
        }

        // Slide out and remove
        setTimeout(() => {
            toast.style.animation = 'slide-in-right 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) reverse';
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 4000);
    }

    // -------------------------------------------------------------------------
    // 8B. COIN DETAIL GROWING GRAPH MODAL ENGINE
    // -------------------------------------------------------------------------
    const coinDetailModal = document.getElementById('coin-detail-modal');

    async function openCoinDetailModal(coinId) {
        const coin = STATE.coinMap[coinId];
        if (!coin) return;

        STATE.activeModalCoinId = coinId;

        // Populate modal static data
        document.getElementById('modal-coin-name').textContent = `${coin.name} (${coin.symbol})`;

        const logoEl = document.getElementById('modal-coin-logo');
        logoEl.textContent = coin.symbol.charAt(0);
        logoEl.style.background = getRandomColor(coin.symbol);

        const changeEl = document.getElementById('modal-coin-change');
        changeEl.className = coin.changePercent24Hr >= 0 ? 'val-up' : 'val-down';
        changeEl.textContent = `${coin.changePercent24Hr >= 0 ? '▲ +' : '▼ '}${coin.changePercent24Hr.toFixed(2)}%`;

        // Populate metrics row
        const metricsRow = document.getElementById('modal-metrics-row');
        metricsRow.innerHTML = `
            <div class="stat-box-flat" style="background: rgba(255, 255, 255, 0.01); border: 1px solid var(--border-color); padding: 12px 16px; border-radius: 12px;">
                <span style="font-size: 11px; color: var(--text-muted); display: block; margin-bottom: 4px;">Price</span>
                <span style="font-size: 15px; font-weight: 700;">${formatCurrency(coin.priceUsd)}</span>
            </div>
            <div class="stat-box-flat" style="background: rgba(255, 255, 255, 0.01); border: 1px solid var(--border-color); padding: 12px 16px; border-radius: 12px;">
                <span style="font-size: 11px; color: var(--text-muted); display: block; margin-bottom: 4px;">24h VWAP</span>
                <span style="font-size: 15px; font-weight: 700;">${formatCurrency(coin.vwap24Hr)}</span>
            </div>
            <div class="stat-box-flat" style="background: rgba(255, 255, 255, 0.01); border: 1px solid var(--border-color); padding: 12px 16px; border-radius: 12px;">
                <span style="font-size: 11px; color: var(--text-muted); display: block; margin-bottom: 4px;">Market Cap</span>
                <span style="font-size: 15px; font-weight: 700;">$${formatNumberAbbr(coin.marketCapUsd)}</span>
            </div>
            <div class="stat-box-flat" style="background: rgba(255, 255, 255, 0.01); border: 1px solid var(--border-color); padding: 12px 16px; border-radius: 12px;">
                <span style="font-size: 11px; color: var(--text-muted); display: block; margin-bottom: 4px;">24h Volume</span>
                <span style="font-size: 15px; font-weight: 700;">$${formatNumberAbbr(coin.volumeUsd24Hr)}</span>
            </div>
            <div class="stat-box-flat" style="background: rgba(255, 255, 255, 0.01); border: 1px solid var(--border-color); padding: 12px 16px; border-radius: 12px;">
                <span style="font-size: 11px; color: var(--text-muted); display: block; margin-bottom: 4px;">Supply</span>
                <span style="font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${coin.supply.toLocaleString()}">${formatNumberAbbr(coin.supply)}</span>
            </div>
        `;

        // Open modal
        coinDetailModal.classList.add('open');

        // Draw modal chart after a short delay to ensure DOM is fully laid out & transitioned (CSS transition is 0.3s)
        setTimeout(async () => {
            await drawModalGrowthChart();
        }, 350);
    }

    async function drawModalGrowthChart() {
        const coinId = STATE.activeModalCoinId;
        const interval = STATE.modalChartInterval;
        const days = STATE.modalChartDays;

        let history = await fetchHistoricalData(coinId, interval, days);

        // Safety fallback if history is null, undefined, or empty
        if (!history || !Array.isArray(history) || history.length === 0) {
            console.warn(`Empty or invalid history for ${coinId}, generating standard fallback curve.`);
            const now = Date.now();
            const points = [];
            const activeCoin = STATE.coinMap[coinId] || { priceUsd: 100 };
            let basePrice = (activeCoin.priceUsd || 100) * 0.9;
            for (let i = 0; i < 30; i++) {
                basePrice = basePrice * (1 + (Math.random() * 0.06 - 0.028));
                points.push({
                    time: now - ((30 - i) * 24 * 60 * 60 * 1000),
                    priceUsd: basePrice.toFixed(4)
                });
            }
            history = points;
        }

        const labels = history.map(h => {
            const date = new Date(h.time);
            return days === 1
                ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        });
        const prices = history.map(h => parseFloat(h.priceUsd));

        const container = document.querySelector('.modal-chart-container');
        if (!container) return;

        // Destroy previous chart if exists BEFORE replacing canvas to avoid orphan references
        if (STATE.modalChart) {
            try {
                STATE.modalChart.destroy();
            } catch (e) {
                console.warn("Error destroying previous modal chart:", e);
            }
            STATE.modalChart = null;
        }

        // Recreate the canvas element to fully purge any cached Chart.js bindings
        container.innerHTML = '<canvas id="modal-growth-chart"></canvas>';
        const ctx = document.getElementById('modal-growth-chart');

        const ctx2d = ctx.getContext('2d');
        const gradient = ctx2d.createLinearGradient(0, 0, 0, 280);
        const isUp = (STATE.coinMap[coinId]?.changePercent24Hr || 0) >= 0;
        const themeColor = isUp ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)';
        const borderColor = isUp ? '#10b981' : '#ef4444';

        gradient.addColorStop(0, themeColor);
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        STATE.modalChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: STATE.coinMap[coinId]?.name || 'Price',
                    data: prices,
                    borderColor: borderColor,
                    borderWidth: 2,
                    pointRadius: prices.length > 50 ? 0 : 2,
                    pointHoverRadius: 6,
                    fill: true,
                    backgroundColor: gradient,
                    tension: 0.35
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: 'rgba(12, 14, 18, 0.95)',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderWidth: 1,
                        titleFont: { family: 'Outfit', size: 14, weight: '700' },
                        bodyFont: { family: 'Outfit', size: 13 },
                        callbacks: {
                            label: (context) => {
                                return `Price: ${formatCurrency(context.raw)}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: 'rgba(255, 255, 255, 0.03)' },
                        ticks: { color: 'var(--text-secondary)', maxTicksLimit: 6 }
                    },
                    y: {
                        grid: { color: 'rgba(255, 255, 255, 0.03)' },
                        ticks: {
                            color: 'var(--text-secondary)',
                            callback: (value) => '$' + formatNumberAbbr(value)
                        }
                    }
                }
            }
        });
    }

    // Modal timeframe controls click bindings
    document.querySelectorAll('#modal-chart-timeframe-controls .btn-timeframe').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#modal-chart-timeframe-controls .btn-timeframe').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            STATE.modalChartInterval = btn.getAttribute('data-interval');
            STATE.modalChartDays = parseInt(btn.getAttribute('data-history'));

            drawModalGrowthChart();
        });
    });

    // Close modal detail binds
    document.getElementById('btn-close-detail-modal').addEventListener('click', () => {
        coinDetailModal.classList.remove('open');
    });

    coinDetailModal.addEventListener('click', (e) => {
        if (e.target === coinDetailModal) {
            coinDetailModal.classList.remove('open');
        }
    });

    // Buy/Sell shortcut in modal details redirects to simulated trading page
    document.getElementById('modal-trade-shortcut-btn').addEventListener('click', () => {
        const coinId = STATE.activeModalCoinId;

        // Close modal
        coinDetailModal.classList.remove('open');

        // Go to portfolio hash router
        window.location.hash = '#/portfolio';

        // Select correct trade coin and focus input order value
        setTimeout(() => {
            const tradeCoinSelect = document.getElementById('trade-coin');
            if (tradeCoinSelect) {
                tradeCoinSelect.value = coinId;

                // Pre-fill maximum holdings or default amount
                const holding = STATE.portfolio.holdings[coinId];
                const coin = STATE.coinMap[coinId];
                if (holding && coin) {
                    document.getElementById('trade-action').value = 'sell';
                    document.getElementById('trade-amount').value = (holding.qty * coin.priceUsd).toFixed(2);
                } else {
                    document.getElementById('trade-action').value = 'buy';
                    document.getElementById('trade-amount').value = '1000';
                }

                document.getElementById('trade-amount').focus();
            }
        }, 100);
    });

    // -------------------------------------------------------------------------
    // 9. ACADEMY "LEARN & EARN" BLOCKCHAIN SYSTEM
    // -------------------------------------------------------------------------
    const quizWelcome = document.getElementById('quiz-screen-welcome');
    const quizPlay = document.getElementById('quiz-screen-play');
    const quizSuccess = document.getElementById('quiz-screen-success');

    document.getElementById('btn-start-quiz').addEventListener('click', () => {
        STATE.quiz.activeQuestionIdx = 0;
        STATE.quiz.score = 0;
        STATE.quiz.answers = [];

        quizWelcome.classList.add('d-none');
        quizSuccess.classList.add('d-none');
        quizPlay.classList.remove('d-none');

        loadQuizQuestion();
    });

    function loadQuizQuestion() {
        const qIdx = STATE.quiz.activeQuestionIdx;
        const qObj = STATE.quiz.questions[qIdx];

        document.getElementById('quiz-q-number').textContent = `Question ${qIdx + 1} of ${STATE.quiz.questions.length}`;
        document.getElementById('quiz-q-text').textContent = qObj.q;

        const optionsContainer = document.getElementById('quiz-options-container');
        optionsContainer.innerHTML = '';

        qObj.opts.forEach((optText, optIdx) => {
            const btn = document.createElement('button');
            btn.className = 'quiz-opt-btn';
            btn.textContent = optText;

            btn.addEventListener('click', () => {
                // Disable other clicks
                optionsContainer.querySelectorAll('button').forEach(b => b.style.pointerEvents = 'none');

                const isCorrect = optIdx === qObj.correct;

                if (isCorrect) {
                    btn.classList.add('correct');
                    STATE.quiz.score++;
                } else {
                    btn.classList.add('incorrect');
                    // Highlight correct option as feedback
                    optionsContainer.children[qObj.correct].classList.add('correct');
                }

                // Store answer status
                STATE.quiz.answers.push(isCorrect);

                // Update progress bar
                const progressPct = ((qIdx + 1) / STATE.quiz.questions.length) * 100;
                document.getElementById('quiz-progress-fill').style.width = `${progressPct}%`;

                // Proceed with minor delay
                setTimeout(() => {
                    STATE.quiz.activeQuestionIdx++;
                    if (STATE.quiz.activeQuestionIdx < STATE.quiz.questions.length) {
                        loadQuizQuestion();
                    } else {
                        evaluateQuizScore();
                    }
                }, 1800);
            });

            optionsContainer.appendChild(btn);
        });
    }

    function evaluateQuizScore() {
        quizPlay.classList.add('d-none');

        const finalScore = STATE.quiz.score;
        const maxScore = STATE.quiz.questions.length;

        if (finalScore === maxScore) {
            // Perfect score: displays Success overlay
            quizSuccess.classList.remove('d-none');
        } else {
            // Failed: resets to try again
            quizWelcome.classList.remove('d-none');
            const msg = quizWelcome.querySelector('p');
            msg.style.color = '#ef4444';
            msg.innerHTML = `🚨 Review required: You scored <strong>${finalScore}/${maxScore}</strong>. Read the primers below and try again to score 100% to earn your virtual trading bonus!`;

            const startBtn = document.getElementById('btn-start-quiz');
            startBtn.textContent = 'Retry Quiz Engine';
        }
    }

    document.getElementById('btn-quiz-collect').addEventListener('click', () => {
        // Add $1,000 USD virtual credit
        STATE.portfolio.cash += 1000.00;

        // Log transaction history
        STATE.portfolio.ledger.unshift({
            timestamp: new Date().toLocaleString(),
            action: 'REWARD',
            coinId: 'blockchain-academy',
            symbol: 'ACAD',
            qty: 1.0,
            price: 1000.00,
            total: 1000.00
        });

        // Save
        saveStateItem('apex_portfolio', STATE.portfolio);
        updatePortfolioValue();

        // Redirect back to welcome screen with success notice
        quizSuccess.classList.add('d-none');
        quizWelcome.classList.remove('d-none');

        const msg = quizWelcome.querySelector('p');
        msg.style.color = '#10b981';
        msg.innerHTML = `🎉 Congratulations! <strong>+$1,000 USD Virtual Balance</strong> has been credited to your Portfolio Cash account! Ready to start investing?`;

        const startBtn = document.getElementById('btn-start-quiz');
        startBtn.textContent = 'Re-Take Academy';

        showToastAlert("Portfolio Credited!", "+$1,000.00 USD added successfully.", true);
    });

    // -------------------------------------------------------------------------
    // 10. INITIALIZATION & RECURRING ALIVE TASKS
    // -------------------------------------------------------------------------
    loadMarketAssets();

    // Core WebSocket init
    initWebSocket();

    // Fluctuating Simulated News Headlines
    const headlines = [
        "🚀 Bitcoin consolidated volumes show massive accumulation from institutions.",
        "📊 Ethereum core developers secure schedule details for next network scaling upgrades.",
        "💡 SEC approvals on staking protocols triggers decentralized asset liquidity boosts.",
        "⚡ Solana smart contracts surpass record execution efficiency indicators in stress runs.",
        "🌍 Global Web3 platforms cross 150 million active addresses in metrics logs."
    ];

    setInterval(() => {
        const randomHeadline = headlines[Math.floor(Math.random() * headlines.length)];
        const track = document.getElementById('news-track-content');
        if (track) {
            track.textContent = `${randomHeadline} • ${track.textContent.slice(0, 300)}`;
        }

        //  6 7
        const gasEl = document.getElementById('stat-eth-gas');
        if (gasEl) {
            const currentGas = parseInt(gasEl.textContent);
            const delta = Math.random() > 0.5 ? 1 : -1;
            const newGas = Math.max(12, currentGas + delta);
            gasEl.textContent = `${newGas} Gwei`;
            gasEl.className = delta > 0 ? 'val-up' : 'val-down';
        }
    }, 15000);

});

