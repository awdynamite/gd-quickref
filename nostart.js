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
  async function renderWiringTab() {
    if (!wiringRoot) return;
    wiringRoot.innerHTML = '<div class="ns-card">Loading wiring circuits…</div>';
    const data = await ensureWiringData();
    if (!data) {
      wiringRoot.innerHTML = '<div class="ns-card">Wiring cards not available offline yet.</div>';
      return;
    }
// --- Common GD DTC Quick-Ref (Top 20) ---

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

  wrap.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
      <h3 style="margin:0;font-size:14px;color:#f59e0b;letter-spacing:0.04em;text-transform:uppercase;">
        Common GD DTCs (${_dtcCache.length})
      </h3>
    </div>
    <input id="dtc-search-input" type="search" placeholder="Filter code or symptom (e.g. P0300, misfire, boost)..."
      style="width:100%;box-sizing:border-box;padding:10px 12px;margin-bottom:10px;border-radius:8px;border:1px solid #374151;background:#111827;color:#f3f4f6;font-size:14px;" />
    <div id="dtc-cards-list" style="display:flex;flex-direction:column;gap:8px;"></div>
  `;

  const input = wrap.querySelector('#dtc-search-input');
  const listEl = wrap.querySelector('#dtc-cards-list');

  const draw = (q = '') => {
    const term = q.trim().toLowerCase();
    const matches = _dtcCache.filter(c =>
      !term ||
      c.code.toLowerCase().includes(term) ||
      c.name.toLowerCase().includes(term) ||
      c.likely_cause.toLowerCase().includes(term)
    );

    if (!matches.length) {
      listEl.innerHTML = '<p style="color:#9ca3af;font-size:13px;margin:4px 0;">No matching DTC codes.</p>';
      return;
    }

    listEl.innerHTML = matches.map(c => `
      <div style="background:#161b26;border:1px solid #2b2f3a;border-radius:10px;padding:12px;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
          <strong style="color:#f59e0b;font-family:monospace;font-size:14px;">${c.code}</strong>
          <span style="color:#9ca3af;font-size:11px;text-transform:uppercase;">${c.tree_id}</span>
        </div>
        <div style="color:#f3f4f6;font-size:14px;font-weight:600;margin:4px 0;">${c.name}</div>
        <div style="color:#9ca3af;font-size:13px;line-height:1.4;margin-bottom:8px;">${c.likely_cause}</div>
        <button type="button" data-dtc-tree="${c.tree_id}"
          style="background:#f59e0b;color:#111827;border:none;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;">
          Open ${c.tree_id.toUpperCase()} Tree →
        </button>
      </div>
    `).join('');

    listEl.querySelectorAll('[data-dtc-tree]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tid = btn.getAttribute('data-dtc-tree');
        if (typeof startTree === 'function' && TREES[tid]) {
          startTree(tid);
        } else if (typeof loadTree === 'function' && TREES[tid]) {
          loadTree(tid);
        }
      });
    });
  };

  draw('');
  input.addEventListener('input', e => draw(e.target.value));
}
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
      'body'
    ];
    const GROUP_LABELS = {
      'starting/charging': 'Starting & Charging',
      'fuel': 'Fuel System',
      'engine management': 'Engine Management',
      'cooling': 'Cooling',
      'brakes/abs': 'Brakes / ABS',
      'climate/hvac': 'Climate / HVAC',
      'lighting': 'Lighting',
      'body': 'Body & Accessories',
      'other': 'Other Circuits'
    };

    const groups = {};
    Object.values(data).forEach((card) => {
      const key = (card.system || 'other').toLowerCase().trim();
      if (!groups[key]) groups[key] = [];
      groups[key].push(card);
    });

    const sortedKeys = Object.keys(groups).sort((a, b) => {
      const ia = GROUP_ORDER.indexOf(a);
      const ib = GROUP_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    const total = Object.keys(data).length;
    const wrap = document.createElement('div');
    wrap.className = 'ns-card';
    wrap.innerHTML = `
      <div class="ns-header">
        <span>Wiring (${total})</span>
      </div>
      <p class="ns-question">Grouped by system — tap any circuit to inspect its route trace and connector pin grid:</p>
    `;

    sortedKeys.forEach((key) => {
      const heading = document.createElement('div');
      heading.className = 'ns-section-label';
      heading.style.marginTop = '12px';
      heading.style.marginBottom = '6px';
      heading.textContent = `${GROUP_LABELS[key] || key.toUpperCase()} (${groups[key].length})`;
      wrap.appendChild(heading);

      const list = document.createElement('div');
      list.className = 'ns-options';

      groups[key]
        .sort((a, b) => (a.circuit || '').localeCompare(b.circuit || ''))
        .forEach((wireCard) => {
          const itemWrap = document.createElement('div');

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ns-opt-btn';
          btn.style.display = 'flex';
          btn.style.justifyContent = 'space-between';
          btn.style.alignItems = 'center';
          btn.style.gap = '8px';
          btn.style.textAlign = 'left';
          btn.innerHTML = `
            <span>
              <strong style="color:#fff;">${wireCard.circuit}</strong>
              <span style="display:block; font-size:0.74rem; color:var(--text-muted); margin-top:2px;">
                FSM WI-${wireCard.source_page}
              </span>
            </span>
            <span class="ns-wire-badge">▾</span>
          `;

          const drawer = document.createElement('div');
          drawer.hidden = true;

          btn.addEventListener('click', () => {
            const willOpen = drawer.hidden;
            drawer.hidden = !willOpen;
            btn.querySelector('.ns-wire-badge').textContent = willOpen ? '▴' : '▾';
            if (willOpen && !drawer.dataset.loaded) {
              renderWiringDrawer(drawer, wireCard);
              drawer.dataset.loaded = 'true';
            }
          });

          itemWrap.appendChild(btn);
          itemWrap.appendChild(drawer);
          list.appendChild(itemWrap);
        });

      wrap.appendChild(list);
    });

    wiringRoot.innerHTML = '';
    wiringRoot.appendChild(wrap);
function goTo(nextId) {
    if (nextId === '__CROSSLINK_NOSTART_BATTERY__') {
      startTree('nostart').then(() => {
        if (!treeData?.nodes) return;
        const weakNode = Object.keys(treeData.nodes).find((k) => /batt|power|click|crank/i.test(k));
        if (weakNode && weakNode !== treeData.start_node) {
          currentId = weakNode;
          render();
        }
      });
      return;
    }
    if (nextId === '__CROSSLINK_MISFIRE__') {
      startTree('misfire');
      return;
    }
    if (!treeData?.nodes?.[nextId]) return;
    historyStack.push(currentId);
    currentId = nextId;
    render();
  }

  function goBack() {
    if (historyStack.length === 0) {
      renderPicker();
      return;
    }
    currentId = historyStack.pop();
    render();
  }

  function restart() {
    historyStack = [];
    currentId = treeData.start_node;
    render();
  }

  function findSpecById(specId) {
    if (typeof masterDatabase === 'undefined' || !Array.isArray(masterDatabase)) {
      return null;
    }
    return masterDatabase.find((item) => item.id === specId) || null;
  }

  function buildInlineSpecHtml(item) {
    const isImperial = typeof useImperial !== 'undefined' ? useImperial : true;
    const title = item.component || item.symptom || item.item || item.system || 'Specification';

    let mainMetricHtml = '';
    if (item._type === 'torque' && item.value) {
      const primary = isImperial ? `${item.value.ft_lbs} ft-lbs` : `${item.value.nm} Nm`;
      const secondary = isImperial ? `(${item.value.nm} Nm)` : `(${item.value.ft_lbs} ft-lbs)`;
      mainMetricHtml = `
        <div class="torque-pill">
          <span>${primary}</span>
          <span class="torque-secondary">${secondary}</span>
        </div>`;
    } else if (item.interval) {
      mainMetricHtml = `<div class="interval-pill">â±ï¸ ${item.interval}</div>`;
    }

    let specsHtml = '';
    if (item.specs && typeof item.specs === 'object' && Object.keys(item.specs).length > 0) {
      specsHtml = `<div class="specs-grid">` +
        Object.entries(item.specs).map(([k, v]) => `
          <div class="spec-key">${k.replace(/_/g, ' ')}:</div>
          <div class="spec-val">${v}</div>
        `).join('') + `</div>`;
    }

    let warningsHtml = '';
    if (Array.isArray(item.warnings) && item.warnings.length > 0) {
      warningsHtml = item.warnings.map((w) => `<div class="warning-box">âš ï¸ ${w}</div>`).join('');
    }

    return `
      <div class="card" style="cursor: default; margin-top: 4px; background: var(--bg-dark);">
        <div class="card-header" style="padding-right: 0;">
          <div class="card-title">${title}</div>
          <div class="card-type">${({torque:'Torque',specs:'Clearance',ts:'Diagnostic',maint:'Maintenance'}[item._type] || item._type)}</div>
        </div>
        ${mainMetricHtml}
        ${specsHtml}
        ${item.plain_summary ? `<div class="summary-text">${item.plain_summary}</div>` : ''}
        ${warningsHtml}
      </div>
    `;
  }

  function renderWiringDrawer(container, wireCard) {
    container.innerHTML = '';

    const state = {
      activeHopIdx: 0,
      activeConnId: wireCard.connectors?.[0]?.id || null,
      selectedPin: wireCard.connectors?.[0]?.populated_pins?.[0] ?? null,
      isMirrored: false
    };

    const wrap = document.createElement('div');
    wrap.className = 'ns-wire-drawer';

    const meta = document.createElement('div');
    meta.className = 'ns-wire-meta';
    meta.innerHTML = `
      <div class="ns-wire-title">${wireCard.circuit}</div>
      <div class="ns-wire-page">FSM WI-${wireCard.source_page}</div>
    `;
    wrap.appendChild(meta);

    if (wireCard.note) {
      const topNote = document.createElement('div');
      topNote.className = 'ns-pin-detail';
      topNote.style.marginBottom = '2px';
      topNote.textContent = wireCard.note;
      wrap.appendChild(topNote);
    }

    if (wireCard.notes) {
      const notes = document.createElement('div');
      notes.className = 'ns-wire-notes';
      notes.textContent = wireCard.notes;
      wrap.appendChild(notes);
    }

    const traceSection = document.createElement('div');
    const traceLabel = document.createElement('div');
    traceLabel.className = 'ns-section-label';
    traceLabel.textContent = 'Route Trace (tap a hop to inspect pin)';
    traceSection.appendChild(traceLabel);

    const traceList = document.createElement('div');
    traceList.className = 'ns-trace-list';
    traceSection.appendChild(traceList);
    wrap.appendChild(traceSection);

    const gridSection = document.createElement('div');
    const gridLabel = document.createElement('div');
    gridLabel.className = 'ns-section-label';
    gridLabel.textContent = 'Connector Pin Grid';
    gridSection.appendChild(gridLabel);

    const connPills = document.createElement('div');
    connPills.className = 'ns-conn-pills';
    connPills.style.marginBottom = '8px';
    gridSection.appendChild(connPills);

    const connBox = document.createElement('div');
    connBox.className = 'ns-conn-box';
    gridSection.appendChild(connBox);
    wrap.appendChild(gridSection);

    function drawTrace() {
      traceList.innerHTML = '';
      (wireCard.trace || []).forEach((hop, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `ns-hop${idx === state.activeHopIdx ? ' active' : ''}`;
        btn.innerHTML = `
          <div class="ns-hop-top">
            <span>${idx + 1}. ${hop.connector} — Pin ${hop.pin}</span>
            <span class="ns-wire-badge">${hop.wire_color_code} · ${hop.wire_color}</span>
          </div>
          <div class="ns-hop-sub">${hop.location_zone}</div>
          <div class="ns-hop-exp">Expect: ${hop.expected}</div>
        `;
        btn.addEventListener('click', () => {
          state.activeHopIdx = idx;
          const matchingConn = (wireCard.connectors || []).find((c) => c.id === hop.connector);
          if (matchingConn) {
            state.activeConnId = matchingConn.id;
            state.selectedPin = hop.pin;
          }
          drawTrace();
          drawConnector();
        });
        traceList.appendChild(btn);
      });
    }

    function drawConnector() {
      const connectors = wireCard.connectors || [];
      connPills.innerHTML = '';
      connectors.forEach((c) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `ns-conn-pill${c.id === state.activeConnId ? ' active' : ''}`;
        pill.textContent = c.id;
        pill.addEventListener('click', () => {
          state.activeConnId = c.id;
          state.selectedPin = c.populated_pins?.[0] ?? null;
          drawConnector();
        });
        connPills.appendChild(pill);
      });

      const conn = connectors.find((c) => c.id === state.activeConnId) || connectors[0];
      if (!conn) {
        connBox.innerHTML = '<div class="ns-wire-notes">No pin grid geometry for this circuit.</div>';
        return;
      }

      const defaultSide = conn.view_side_default || 'terminal_side';
      const showingTerminal = state.isMirrored
        ? defaultSide !== 'terminal_side'
        : defaultSide === 'terminal_side';
      const sideLabel = showingTerminal
        ? 'Terminal Side (Male / Front)'
        : 'Wire Side (Female / Back-probe)';

      connBox.innerHTML = '';

      const ch = document.createElement('div');
      ch.className = 'ns-conn-header';
      ch.innerHTML = `
        <div>
          <span class="ns-conn-id">${conn.id}</span>
          ${conn.color ? `<span class="ns-conn-color">(${conn.color})</span>` : ''}
        </div>
      `;
      const flipBtn = document.createElement('button');
      flipBtn.type = 'button';
      flipBtn.className = `ns-flip-btn${state.isMirrored ? ' flipped' : ''}`;
      flipBtn.textContent = `Flip: ${showingTerminal ? 'Terminal → Wire' : 'Wire → Terminal'}`;
      flipBtn.addEventListener('click', () => {
        state.isMirrored = !state.isMirrored;
        drawConnector();
      });
      ch.appendChild(flipBtn);
      connBox.appendChild(ch);

      const sideText = document.createElement('div');
      sideText.className = 'ns-wire-notes';
      sideText.textContent = `Viewing: ${sideLabel}`;
      connBox.appendChild(sideText);

      const gridWrap = document.createElement('div');
      gridWrap.className = 'ns-pin-grid-wrap';

      if ((conn.latch_position || 'top') === 'top') {
        const latch = document.createElement('div');
        latch.className = 'ns-latch';
        latch.textContent = 'Latch / Lock';
        gridWrap.appendChild(latch);
      }

      const popSet = new Set(conn.populated_pins || []);
      const renderedSet = new Set();

      let matrix = [];
      if (Array.isArray(conn.pin_layout) && conn.pin_layout.length > 0) {
        matrix = conn.pin_layout.map((row) => [...row]);
      } else {
        const rows = conn.rows || 1;
        const cols = conn.columns || 1;
        for (let r = 0; r < rows; r++) {
          const rowPins = [];
          for (let c = 0; c < cols; c++) rowPins.push(r * cols + c + 1);
          matrix.push(rowPins);
        }
      }

      const maxCols = Math.max(...matrix.map((r) => r.length), 1);
      const grid = document.createElement('div');
      grid.className = 'ns-pin-grid';
      grid.style.gridTemplateColumns = `repeat(${maxCols}, minmax(30px, 1fr))`;

      const makePinCell = (pinNum) => {
        if (pinNum === null || pinNum === undefined) {
          const empty = document.createElement('div');
          empty.className = 'ns-pin-cell';
          empty.style.visibility = 'hidden';
          return empty;
        }
        renderedSet.add(pinNum);
        const isPopulated = popSet.has(pinNum);
        const isSelected = pinNum === state.selectedPin;
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `ns-pin-cell${isPopulated ? ' populated' : ''}${isSelected ? ' selected' : ''}`;
        cell.textContent = pinNum;
        if (isPopulated) {
          cell.addEventListener('click', () => {
            state.selectedPin = pinNum;
            drawConnector();
          });
        } else {
          cell.disabled = true;
        }
        return cell;
      };

      matrix.forEach((row) => {
        const displayRow = state.isMirrored ? [...row].reverse() : row;
        displayRow.forEach((pinNum) => grid.appendChild(makePinCell(pinNum)));
      });

      gridWrap.appendChild(grid);

      const missingPins = (conn.populated_pins || []).filter((p) => !renderedSet.has(p));
      if (missingPins.length > 0) {
        const extraWrap = document.createElement('div');
        extraWrap.className = 'ns-pin-grid';
        extraWrap.style.marginTop = '4px';
        extraWrap.style.gridTemplateColumns = `repeat(${missingPins.length}, minmax(30px, 1fr))`;
        missingPins.forEach((pinNum) => extraWrap.appendChild(makePinCell(pinNum)));
        gridWrap.appendChild(extraWrap);
      }

      connBox.appendChild(gridWrap);

      if (conn.note) {
        const note = document.createElement('div');
        note.className = 'ns-wire-notes';
        note.textContent = conn.note;
        connBox.appendChild(note);
      }

      const pinInfo = (conn.pins || []).find((p) => p.pin === state.selectedPin);
      if (pinInfo) {
        const detail = document.createElement('div');
        detail.className = 'ns-pin-detail';
        detail.innerHTML = `
          <strong>Pin ${pinInfo.pin} (${pinInfo.wire_color_code}):</strong> ${pinInfo.function}<br>
          <span style="color:#72a87f;">Expect: ${pinInfo.expected}</span>
        `;
        connBox.appendChild(detail);
      }
    }

    drawTrace();
    drawConnector();
    container.appendChild(wrap);
  }

  function render() {
    const node = treeData?.nodes?.[currentId];
    if (!node) return;

    const stepNum = historyStack.length + 1;
    const isResult = node.type === 'result';

    const card = document.createElement('div');
    card.className = 'ns-card';

    card.innerHTML = `
      <div class="ns-header">
        <span>${isResult ? 'Diagnosis / Check' : `Step ${stepNum}`}</span>
        <div class="ns-nav-btns">
          <button class="ns-nav-btn" data-action="back">Back</button>
          ${historyStack.length > 0 ? '<button class="ns-nav-btn" data-action="reset">Restart</button>' : ''}
        </div>
      </div>
    `;

    if (!isResult) {
      const q = document.createElement('p');
      q.className = 'ns-question';
      q.textContent = node.question;
      card.appendChild(q);

      if (node.test_note) {
        const note = document.createElement('p');
        note.className = 'ns-note';
        note.textContent = node.test_note;
        card.appendChild(note);
      }

      const opts = document.createElement('div');
      opts.className = 'ns-options';
      node.options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.className = 'ns-opt-btn';
        btn.textContent = opt.label;
        btn.addEventListener('click', () => goTo(opt.next_id));
        opts.appendChild(btn);
      });
      card.appendChild(opts);
    } else {
      const title = document.createElement('p');
      title.className = 'ns-question';
      title.textContent = node.title;
      card.appendChild(title);

      const ul = document.createElement('ul');
      ul.className = 'ns-checks';
      (node.checks || []).forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    const specIds = Array.isArray(node.related_spec_ids)
      ? node.related_spec_ids
      : (node.related_spec_id ? [node.related_spec_id] : []);

    specIds.forEach((specId) => {
      const specItem = findSpecById(specId);
      if (!specItem) return;

      const specBtn = document.createElement('button');
      specBtn.className = 'ns-link-btn';
      specBtn.textContent = 'View Related Card ▾';

      const drawer = document.createElement('div');
      drawer.hidden = true;
      drawer.innerHTML = buildInlineSpecHtml(specItem);

      specBtn.addEventListener('click', () => {
        const willOpen = drawer.hidden;
        drawer.hidden = !willOpen;
        specBtn.textContent = willOpen ? 'Hide Related Card ▴' : 'View Related Card ▾';
        if (willOpen) {
          drawer.innerHTML = buildInlineSpecHtml(specItem);
        }
      });

      card.appendChild(specBtn);
      card.appendChild(drawer);
    });

    if (node.related_wiring_id) {
      const wireBtn = document.createElement('button');
      wireBtn.className = 'ns-link-btn';
      wireBtn.textContent = 'View Wiring Trace ▾';

      const wireDrawer = document.createElement('div');
      wireDrawer.hidden = true;

      wireBtn.addEventListener('click', async () => {
        const willOpen = wireDrawer.hidden;
        wireDrawer.hidden = !willOpen;
        wireBtn.textContent = willOpen ? 'Hide Wiring Trace ▴' : 'View Wiring Trace ▾';

        if (willOpen && !wireDrawer.dataset.loaded) {
          wireDrawer.innerHTML = '<div class="ns-wire-drawer">Loading wiring trace…</div>';
          const data = await ensureWiringData();
          const wireCard = data?.[node.related_wiring_id];
          if (!wireCard) {
            wireDrawer.innerHTML = '<div class="ns-wire-drawer">Wiring card not available offline yet.</div>';
            return;
          }
          renderWiringDrawer(wireDrawer, wireCard);
          wireDrawer.dataset.loaded = 'true';
        }
      });

      card.appendChild(wireBtn);
      card.appendChild(wireDrawer);
    }

    card.querySelector('[data-action="back"]')?.addEventListener('click', goBack);
    card.querySelector('[data-action="reset"]')?.addEventListener('click', restart);

    root.innerHTML = '';
    root.appendChild(card);
  }}
})();
