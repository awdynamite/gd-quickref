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

    // Optional hook for jumping straight to a torque spec in the Specs tab
    if (node.related_spec_id && typeof window.openSpecById === 'function') {
      const specBtn = document.createElement('button');
      specBtn.className = 'ns-link-btn';
      specBtn.textContent = 'View Torque Spec →';
      specBtn.addEventListener('click', () => {
        switchView('specs');
        window.openSpecById(node.related_spec_id);
      });
      card.appendChild(specBtn);
    }

    card.querySelector('[data-action="back"]')?.addEventListener('click', goBack);
    card.querySelector('[data-action="reset"]')?.addEventListener('click', restart);

    root.innerHTML = '';
    root.appendChild(card);
  }
})();