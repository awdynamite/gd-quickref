(() => {
  const tabSpecs = document.getElementById('tab-specs');
  const tabNoStart = document.getElementById('tab-nostart');
  const tabWiring = document.getElementById('tab-wiring');
  const viewSpecs = document.getElementById('view-specs');
  const viewNoStart = document.getElementById('view-nostart');
  const viewWiring = document.getElementById('view-wiring');
  const specsControls = document.getElementById('specs-controls');
  const root = document.getElementById('nostart-root');
  const wiringRoot = document.getElementById('wiring-root');

  const TREES = {
    nostart: {
      id: 'nostart',
      file: './nostart_tree.json',
      label: "Won't start",
      sub: 'No crank, clicks, cranks but no start'
    },
    charging: {
      id: 'charging',
      file: './charging_tree.json',
      label: 'Charging / battery light / keeps going dead',
      sub: 'Light on, low/high voltage, parasitic draw'
    },
    misfire: {
      id: 'misfire',
      file: './misfire_tree.json',
      label: 'Runs bad / misfire / rough idle',
      sub: 'P0300–P0304, swap logic, idle/boost, compression'
    },
    boost: {
      id: 'boost',
      file: './boost_tree.json',
      label: 'No boost / low power',
      sub: 'Zero boost, wastegate pressure, overboost, tired turbo'
    },
    overheating: {
      id: 'overheating',
      file: './overheating_tree.json',
      label: 'Overheating / temp gauge high',
      sub: 'Fans, thermostat, airlock, leaks, head gasket'
    },
    abs: {
      id: 'abs',
      file: './abs_tree.json',
      label: 'ABS light on / brake issue',
      sub: 'Red BRAKE vs amber ABS, wheel speed sensors, tone ring'
    },
    hvac: {
      id: 'hvac',
      file: './hvac_tree.json',
      label: 'No A/C / no heat / blower dead',
      sub: 'Blower resistor, A/C clutch, low charge, heater core'
    },
    obd: {
      id: 'obd',
      file: './obd_tree.json',
      label: "OBD2 port dead / won't connect",
      sub: 'DLC pin 16 power, grounds, K-Line/CAN, immobilizer'
    }
  };

  let loadedTrees = {};
  let activeTreeId = null; // null = show picker
  let treeData = null;
  let wiringData = null;
  let wiringLoadPromise = null;
  let historyStack = [];
  let currentId = null;

  function injectWiringStyles() {
    if (document.getElementById('ns-wiring-styles')) return;
    const style = document.createElement('style');
    style.id = 'ns-wiring-styles';
    style.textContent = `
      .ns-wire-drawer {
        background: var(--bg-dark);
        border: 1px solid var(--border);
        border-radius: 8px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 4px;
      }
      .ns-wire-meta {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .ns-wire-title {
        font-size: 0.92rem;
        font-weight: 700;
        color: #fff;
      }
      .ns-wire-page {
        font-size: 0.7rem;
        font-weight: 700;
        color: var(--text-muted);
        background: var(--badge-bg);
        padding: 2px 6px;
        border-radius: 4px;
      }
      .ns-wire-notes {
        font-size: 0.8rem;
        color: var(--text-muted);
        line-height: 1.4;
      }
      .ns-section-label {
        font-size: 0.72rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--accent);
        margin-bottom: 4px;
      }
      .ns-trace-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .ns-hop {
        background: var(--card-bg);
        border: 1px solid var(--border);
        border-radius: 6px;
        padding: 8px 10px;
        cursor: pointer;
        text-align: left;
        display: flex;
        flex-direction: column;
        gap: 3px;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .ns-hop.active {
        border-color: var(--accent);
        background: var(--accent-subtle, rgba(255, 107, 0, 0.15));
      }
      .ns-hop-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 0.84rem;
        font-weight: 700;
        color: #fff;
      }
      .ns-wire-badge {
        font-family: monospace;
        font-size: 0.74rem;
        padding: 2px 6px;
        border-radius: 4px;
        background: var(--badge-bg);
        color: var(--accent);
        border: 1px solid var(--border);
        white-space: nowrap;
      }
      .ns-hop-sub {
        font-size: 0.76rem;
        color: var(--text-muted);
      }
      .ns-hop-exp {
        font-size: 0.76rem;
        color: #72a87f;
        font-weight: 600;
      }
      .ns-conn-box {
        background: var(--card-bg);
        border: 1px solid var(--border);
        border-radius: 8px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ns-conn-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .ns-conn-id {
        font-size: 0.88rem;
        font-weight: 800;
        color: #fff;
      }
      .ns-conn-color {
        font-size: 0.72rem;
        color: var(--text-muted);
        font-weight: 600;
        margin-left: 4px;
      }
      .ns-flip-btn {
        background: var(--badge-bg);
        border: 1px solid var(--border);
        color: var(--text);
        border-radius: 6px;
        padding: 5px 9px;
        font-size: 0.72rem;
        font-weight: 700;
        cursor: pointer;
      }
      .ns-flip-btn:active,
      .ns-flip-btn.flipped {
        border-color: var(--accent);
        color: var(--accent);
      }
      .ns-pin-grid-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        overflow-x: auto;
        padding: 4px 0;
      }
      .ns-latch {
        font-size: 0.65rem;
        font-weight: 800;
        letter-spacing: 0.06em;
        color: var(--text-muted);
        background: var(--badge-bg);
        border: 1px solid var(--border);
        padding: 2px 14px;
        border-radius: 4px;
        text-transform: uppercase;
      }
      .ns-pin-grid {
        display: grid;
        gap: 4px;
        padding: 6px;
        background: var(--bg-dark);
        border: 1px solid var(--border);
        border-radius: 6px;
      }
      .ns-pin-cell {
        min-width: 30px;
        height: 30px;
        border-radius: 4px;
        border: 1px solid var(--border);
        background: transparent;
        color: var(--text-muted);
        font-size: 0.72rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: default;
        opacity: 0.35;
      }
      .ns-pin-cell.populated {
        opacity: 1;
        background: var(--badge-bg);
        color: var(--text);
        cursor: pointer;
      }
      .ns-pin-cell.selected {
        background: var(--accent);
        border-color: var(--accent);
        color: #000;
        opacity: 1;
      }
      .ns-pin-detail {
        background: var(--bg-dark);
        border-left: 3px solid var(--accent);
        padding: 7px 10px;
        border-radius: 0 4px 4px 0;
        font-size: 0.78rem;
        color: var(--text);
        line-height: 1.4;
      }
      .ns-conn-pills {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ns-conn-pill {
        background: var(--badge-bg);
        border: 1px solid var(--border);
        color: var(--text-muted);
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 0.74rem;
        font-weight: 700;
        cursor: pointer;
      }
      .ns-conn-pill.active {
        border-color: var(--accent);
        color: var(--accent);
        background: var(--accent-subtle, rgba(255, 107, 0, 0.15));
      }
    `;
    document.head.appendChild(style);
  }

  function switchView(mode) {
    const isSpecs = mode === 'specs';
    const isDiagnose = mode === 'nostart';
    const isWiring = mode === 'wiring';

    if (tabSpecs) {
      tabSpecs.classList.toggle('active', isSpecs);
      tabSpecs.setAttribute('aria-selected', String(isSpecs));
    }
    if (tabNoStart) {
      tabNoStart.classList.toggle('active', isDiagnose);
      tabNoStart.setAttribute('aria-selected', String(isDiagnose));
    }
    if (tabWiring) {
      tabWiring.classList.toggle('active', isWiring);
      tabWiring.setAttribute('aria-selected', String(isWiring));
    }

    if (viewSpecs) viewSpecs.hidden = !isSpecs;
    if (viewNoStart) viewNoStart.hidden = !isDiagnose;
    if (viewWiring) viewWiring.hidden = !isWiring;
    if (specsControls) specsControls.hidden = !isSpecs;

    if (isDiagnose) {
      injectWiringStyles();
      if (!activeTreeId) renderPicker();
      else render();
    } else if (isWiring) {
      injectWiringStyles();
      renderWiringTab();
    }
  }

  tabSpecs?.addEventListener('click', () => switchView('specs'));
  tabNoStart?.addEventListener('click', () => switchView('nostart'));
  tabWiring?.addEventListener('click', () => switchView('wiring'));

  function renderPicker() {
    activeTreeId = null;
    treeData = null;
    currentId = null;
    historyStack = [];

    const card = document.createElement('div');
    card.className = 'ns-card';
    card.innerHTML = `
      <div class="ns-header"><span>Diagnose</span></div>
      <p class="ns-question">What's it doing?</p>
    `;

    const opts = document.createElement('div');
    opts.className = 'ns-options';

    Object.values(TREES).forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ns-opt-btn';
      btn.innerHTML = `
        <strong style="color:#fff;">${t.label}</strong>
        <span style="display:block; font-size:0.76rem; color:var(--text-muted); margin-top:2px;">${t.sub}</span>
      `;
      btn.addEventListener('click', () => startTree(t.id));
      opts.appendChild(btn);
    });

    card.appendChild(opts);
    root.innerHTML = '';
    root.appendChild(card);
    renderDtcQuickRef(root);
  }

  async function startTree(treeId, targetNodeId = null) {
    const meta = TREES[treeId];
    if (!meta) return;

    activeTreeId = treeId;
    if (!loadedTrees[treeId]) {
      root.innerHTML = '<div class="ns-card">Loading diagnostic walk-through…</div>';
      try {
        const res = await fetch(meta.file);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        loadedTrees[treeId] = await res.json();
      } catch (err) {
        root.innerHTML = `<div class="ns-card">Could not load ${meta.file} offline.</div>`;
        console.error(err);
        return;
      }
    }

    treeData = loadedTrees[treeId];
    historyStack = [];
    currentId = (targetNodeId && treeData.nodes?.[targetNodeId]) ? targetNodeId : treeData.start_node;
    render();
  }

  function ensureWiringData() {
    if (wiringData) return Promise.resolve(wiringData);
    if (wiringLoadPromise) return wiringLoadPromise;

    wiringLoadPromise = fetch('./wiring_cards.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        wiringData = json;
        return wiringData;
      })
      .catch((err) => {
        console.error('Could not load wiring_cards.json:', err);
        wiringLoadPromise = null;
        return null;
      });

    return wiringLoadPromise;
  }

  // --- Common GD DTC Quick-Ref (Top 20) ---
  let _dtcCache = null;

  async function renderDtcQuickRef(container) {
    if (!container) return;
    let wrap = container.querySelector('#dtc-quickref-section');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'dtc-quickref-section';
      wrap.style.cssText = 'margin-top:20px;padding-top:16px;border-top:1px solid #2b2f3a;';
      container.appendChild(wrap);
    }
    if (!_dtcCache) {
      try {
        const res = await fetch('./dtc_quickref.json');
        const data = await res.json();
        _dtcCache = data.codes || [];
      } catch (e) {
        wrap.innerHTML = '<p style="color:#9ca3af;font-size:13px;">DTC quick-ref unavailable offline.</p>';
        return;
      }
    }
    wrap.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;"><h3 style="margin:0;font-size:14px;color:#f59e0b;letter-spacing:0.04em;text-transform:uppercase;">Common GD DTCs (${_dtcCache.length})</h3></div><input id="dtc-search-input" type="search" placeholder="Filter code or symptom (e.g. P0300, misfire, boost)..." style="width:100%;box-sizing:border-box;padding:10px 12px;margin-bottom:10px;border-radius:8px;border:1px solid #374151;background:#111827;color:#f3f4f6;font-size:14px;" /><div id="dtc-cards-list" style="display:flex;flex-direction:column;gap:8px;"></div>`;
    const input = wrap.querySelector('#dtc-search-input');
    const listEl = wrap.querySelector('#dtc-cards-list');
    const draw = (q = '') => {
      const term = q.trim().toLowerCase();
      const matches = _dtcCache.filter(c => !term || c.code.toLowerCase().includes(term) || c.name.toLowerCase().includes(term) || c.likely_cause.toLowerCase().includes(term));
      if (!matches.length) { listEl.innerHTML = '<p style="color:#9ca3af;font-size:13px;margin:4px 0;">No matching DTC codes.</p>'; return; }
      listEl.innerHTML = matches.map(c => `<div style="background:#161b26;border:1px solid #2b2f3a;border-radius:10px;padding:12px;"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><strong style="color:#f59e0b;font-family:monospace;font-size:14px;">${c.code}</strong><span style="color:#9ca3af;font-size:11px;text-transform:uppercase;">${c.tree_id}</span></div><div style="color:#f3f4f6;font-size:14px;font-weight:600;margin:4px 0;">${c.name}</div><div style="color:#9ca3af;font-size:13px;line-height:1.4;margin-bottom:8px;">${c.likely_cause}</div><button type="button" data-dtc-tree="${c.tree_id}" style="background:#f59e0b;color:#111827;border:none;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;">Open ${c.tree_id.toUpperCase()} Tree →</button></div>`).join('');
      listEl.querySelectorAll('[data-dtc-tree]').forEach(btn => { btn.addEventListener('click', () => { const tid = btn.getAttribute('data-dtc-tree'); if (typeof startTree === 'function' && TREES[tid]) startTree(tid); }); });
    };
    draw('');
    input.addEventListener('input', e => draw(e.target.value));
  }

  async function renderWiringTab() {
    if (!wiringRoot) return;
    wiringRoot.innerHTML = '<div class="ns-card">Loading wiring circuits…</div>';
    const data = await ensureWiringData();
    if (!data) {
      wiringRoot.innerHTML = '<div class="ns-card">Wiring cards not available offline yet.</div>';
      return;
    }

    const GROUP_ORDER = [
      'starting/charging',
      'fuel',
      'engine management',
      'cooling',
      'brakes/abs',
      'climate/hvac',
      'lighting',
      'body