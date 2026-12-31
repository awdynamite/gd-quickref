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
      'lighting',
      'body'
    ];
    const GROUP_LABELS = {
      'starting/charging': 'Starting & Charging',
      'fuel': 'Fuel System',
      'engine management': 'Engine Management',
      'cooling': 'Cooling',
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
  }
})();