/* Agent nodes prototype: the live canvas and node panels, captured as states.
   Each state is the page body as it was live; this file only swaps states and
   sets the classes n8n's own code sets (hovered, selected). */
(function () {
  var cache = {};
  var state = 'canvas';
  var selected = null; // 'agent' | 'msg' | other node name

  function load(name) {
    if (cache[name]) return Promise.resolve(cache[name]);
    return fetch('states/' + name + '.html').then(function (r) { return r.text(); }).then(function (t) { cache[name] = t; return t; });
  }
  function $(root, sel) { return root.querySelector(sel); }
  function $$(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }

  function show(name) {
    return load(name).then(function (html) {
      state = name;
      document.body.innerHTML = html;
      if (name === 'canvas') restoreSelection();
      try { history.replaceState(null, '', '#/' + name); } catch (e) { /* file:// */ }
    });
  }

  /* ---------- canvas: hover and selection, as the live canvas sets them ---------- */
  function nodeOf(el) { return el && el.closest ? el.closest('.vue-flow__node') : null; }
  function nodeKind(w) {
    var t = w.textContent;
    if (t.indexOf('Triage') >= 0) return 'msg';
    if (t.indexOf('AI Agent') >= 0 && t.indexOf('Chat Model') >= 0) return 'agent';
    if (t.indexOf('OpenAI') >= 0) return 'model';
    return 'trigger';
  }
  function setSelected(w, on) {
    w.classList.toggle('selected', on);
    var cn = $(w, '._canvasNode_cbmai_1');
    if (cn) cn.classList.toggle('selected', on);
    var n = $(w, '._node_1mhak_1');
    if (n) n.classList.toggle('_selected_1mhak_84', on);
    var c = $(w, '._card_1qbkg_2');
    if (c) c.classList.toggle('_selected_1qbkg_129', on);
  }
  function select(w) {
    $$(document, '.vue-flow__node').forEach(function (x) { setSelected(x, x === w); });
    selected = w ? nodeKind(w) : null;
  }
  function restoreSelection() {
    if (!selected) return;
    $$(document, '.vue-flow__node').forEach(function (x) { setSelected(x, nodeKind(x) === selected); });
  }

  document.addEventListener('mouseover', function (e) {
    if (state !== 'canvas') return;
    var w = nodeOf(e.target);
    $$(document, '._canvasNode_cbmai_1.hovered').forEach(function (x) {
      if (!w || !w.contains(x)) x.classList.remove('hovered');
    });
    if (w) { var cn = $(w, '._canvasNode_cbmai_1'); if (cn) cn.classList.add('hovered'); }
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (state === 'canvas') {
      var w = nodeOf(t);
      if (w) { select(w); return; }
      if (t.closest('.vue-flow__pane, .vue-flow__viewport, .vue-flow__transformationpane') || t.closest('[data-test-id=canvas]')) select(null);
      return;
    }
    // node panel
    if (t.closest('[data-test-id=ndv-close-button]')) { e.preventDefault(); show('canvas'); return; }
    var tab = t.closest('button, [role=tab]');
    var label = tab ? tab.textContent.trim() : '';
    var base = state.indexOf('agent') === 0 ? 'agent' : 'msg';
    if (tab && $(tab, '._label_1lyqh_833')) {
      if (label === 'Settings') { show(base + '_settings'); return; }
      if (label === 'Parameters') { show(base); return; }
    }
    if (base === 'msg') {
      if (state === 'msg_list') {
        // pick an agent (the card stays on the agent that was captured) or click away: close the list
        if (!t.closest('[data-reka-popper-content-wrapper]') || t.closest('[data-test-id=rlc-item]')) show('msg');
        return;
      }
      if (state === 'msg_mode') {
        show('msg');
        return;
      }
      if (t.closest('[data-test-id=rlc-mode-selector]')) { show('msg_mode'); return; }
      if (t.closest('[data-test-id=resource-locator-agentId]')) { show('msg_list'); return; }
    }
  });

  document.addEventListener('dblclick', function (e) {
    if (state !== 'canvas') return;
    var w = nodeOf(e.target);
    if (!w) return;
    var k = nodeKind(w);
    select(w);
    if (k === 'agent') show('agent');
    else if (k === 'msg') show('msg');
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (state === 'msg_list' || state === 'msg_mode') show('msg');
    else if (state !== 'canvas') show('canvas');
  });

  // links in the snapshot go nowhere
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href="#"]');
    if (a) e.preventDefault();
  }, true);

  var start = (location.hash.match(/^#\/(\w+)/) || [])[1];
  if (start && start !== 'canvas') show(start); else { state = 'canvas'; load('canvas'); }
})();
