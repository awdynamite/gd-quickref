(() => {
  const tabSpecs = document.getElementById('tab-specs');
  const tabNoStart = document.getElementById('tab-nostart');
  const viewSpecs = document.getElementById('view-specs');
  const viewNoStart = document.getElementById('view-nostart');
  const specsControls = document.getElementById('specs-controls');
  const root = document.getElementById('nostart-root');

  let treeData = null;
  let historyStack = [];
  let currentId = null;

  // Toggle between Specs and No-Start Tree
  function switchView(mode) {
    const isNoStart = mode === 'nostart';
    tabSpecs.classList.toggle('active', !isNoStart);
    tabNoStart.classList.toggle('active', isNoStart);
    tabSpecs.setAttribute('aria-selected', String(!isNoStart));
    tabNoStart.setAttribute('aria-selected', String(isNoStart));
    viewSpecs.hidden = isNoStart;
    viewNoStart.hidden = !isNoStart;
    if (specsControls) specsControls.hidden = isNoStart;

    if (isNoStart && !treeData) loadTree();
  }

  tabSpecs.addEventListener('click', () => switchView('specs'));
  tabNoStart.addEventListener('click', () => switchView('nostart'));

  // Lazy-load JSON only when user opens the tab
  async function loadTree() {
    root.innerHTML = '<div class="ns-card">Loading diagnostic tree…</div>';
    try {
      const res = await fetch('./nostart_tree.json');
      treeData = await res.json();
      currentId = treeData.start_node;
      historyStack = [];
      render();
    } catch (err) {
      root.innerHTML = '<div class="ns-card">Could not load nostart_tree.json offline.</div>';
      console.error(err);
    }
  }

  function goTo(nextId) {
    if (!treeData?.nodes?.[nextId]) return;
    historyStack.push(currentId);
    currentId = nextId;
    render();
  }

  function goBack() {
    if (historyStack.length === 0) return;
    currentId = historyStack.pop();
    render();
  }

  function restart() {
    historyStack = [];
    currentId = treeData.start_node;
    render();
  }

  // Look up a spec record from masterDatabase (loaded by index.html)
  function findSpecById(specId) {
    if (typeof masterDatabase === 'undefined' || !Array.isArray(masterDatabase)) {
      return null;
    }
    return masterDatabase.find((item) => item.id === specId) || null;
  }

  // Build compact inline HTML using the app's existing card classes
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
      mainMetricHtml = `<div class="interval-pill">⏱️ ${item.interval}</div>`;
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
      warningsHtml = item.warnings.map((w) => `<div class="warning-box">⚠️ ${w}</div>`).join('');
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

  function render() {
    const node = treeData.nodes[currentId];
    if (!node) return;

    const stepNum = historyStack.length + 1;
    const isResult = node.type === 'result';

    const card = document.createElement('div');
    card.className = 'ns-card';

    card.innerHTML = `
      <div class="ns-header">
        <span>${isResult ? 'Diagnosis / Check' : `Step ${stepNum}`}</span>
        <div class="ns-nav-btns">
          ${historyStack.length > 0 ? '<button class="ns-nav-btn" data-action="back">Back</button>' : ''}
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

    // Inline expandable related card drawers (supports array related_spec_ids and legacy single related_spec_id)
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
          // Re-render inner HTML so unit toggle changes (FT-LBS / NM) stay synced
          drawer.innerHTML = buildInlineSpecHtml(specItem);
        }
      });

      card.appendChild(specBtn);
      card.appendChild(drawer);
    });

    // related_wiring_id values in the tree are reserved seeds for the v2 wire-trace feature. Intentionally not rendered yet — no wiring data file exists.

    card.querySelector('[data-action="back"]')?.addEventListener('click', goBack);
    card.querySelector('[data-action="reset"]')?.addEventListener('click', restart);

    root.innerHTML = '';
    root.appendChild(card);
  }
})();