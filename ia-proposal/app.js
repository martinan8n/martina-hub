/* IA proposal prototype: composes live-page snapshots (frags/) into the proposed Projects IA.
   Only structure changes; every element keeps the app's own classes, so hover, pressed and
   focus states come from the real n8n CSS. */
(function () {
  'use strict';

  var cache = {};
  function load(name) {
    if (!cache[name]) {
      cache[name] = fetch('frags/' + name + '.html').then(function (r) { return r.text(); });
    }
    return cache[name];
  }
  function frag(html) {
    var t = document.createElement('template');
    t.innerHTML = html;
    return t.content;
  }
  function $(root, sel) { return root.querySelector(sel); }
  function $$(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function tid(id) { return '[data-test-id="' + id + '"]'; }
  function remove(root, sel) { $$(root, sel).forEach(function (n) { n.remove(); }); }

  var view = document.getElementById('ia-view');
  var mode = 'proposal'; // or 'today'
  try { mode = localStorage.getItem('ia-mode') || 'proposal'; } catch (e) { /* storage blocked */ }

  /* ---------- tabs ---------- */
  var tabTemplate = null; // a single inactive tab item from the live tabs
  function buildTabs(tabsRoot, items, activeKey, onPick) {
    var list = $(tabsRoot, '[role="tablist"]');
    var indicator = $(list, '._indicator_1lyqh_683');
    $$(list, '._tabItem_1lyqh_710').forEach(function (n) { n.remove(); });
    items.forEach(function (it) {
      var item = tabTemplate.cloneNode(true);
      item.id = 'ia-tab-' + it.key;
      item.setAttribute('data-test-id', 'tab-' + it.key);
      var a = $(item, 'a');
      var on = it.key === activeKey;
      a.setAttribute('data-state', on ? 'active' : 'inactive');
      a.setAttribute('aria-selected', on ? 'true' : 'false');
      a.className = (on ? 'router-link-active router-link-exact-active ' : '') + '_tab_1lyqh_609';
      if (on) { a.setAttribute('aria-current', 'page'); a.setAttribute('data-active', ''); }
      else { a.removeAttribute('aria-current'); a.removeAttribute('data-active'); }
      $(a, '._label_1lyqh_833').textContent = it.label;
      remove(a, '.n8n-badge');
      a.addEventListener('click', function (e) { e.preventDefault(); onPick(it.key); });
      list.insertBefore(item, indicator);
    });
    return list;
  }
  // The page is rebuilt on every route, so the indicator would replay its slide from 0.
  // Slide only when the active tab really changed (from where it was); otherwise jump into place.
  var lastIndicator = null;
  function setInd(ind, size, pos) {
    ind.style.setProperty('--reka-tabs-indicator-size', size + 'px');
    ind.style.setProperty('--reka-tabs-indicator-position', pos + 'px');
  }
  function placeIndicator(list) {
    var active = $(list, 'a[data-state="active"]');
    var ind = $(list, '._indicator_1lyqh_683');
    if (!ind) return;
    if (!active) { ind.style.transition = 'none'; setInd(ind, 0, 0); lastIndicator = null; return; }
    var item = active.parentElement;
    var key = item.id;
    var prev = lastIndicator;
    ind.style.transition = 'none';
    if (prev && prev.key !== key) setInd(ind, prev.size, prev.pos);
    else setInd(ind, item.offsetWidth, item.offsetLeft);
    void ind.offsetWidth;
    ind.style.transition = '';
    setInd(ind, item.offsetWidth, item.offsetLeft);
    lastIndicator = { key: key, size: item.offsetWidth, pos: item.offsetLeft };
  }

  /* ---------- sidebar ---------- */
  var sideItems = {
    overview: tid('project-home-menu-item'),
    personal: tid('project-personal-menu-item'),
    marketing: tid('project-menu-item'),
    insights: tid('main-sidebar-insights')
  };
  function setSidebar(key) {
    Object.keys(sideItems).forEach(function (k) {
      var a = $(document, sideItems[k] + ' a');
      if (!a) return;
      var on = k === key;
      a.classList.toggle('_active_15oet_601', on);
      a.classList.toggle('router-link-active', on);
      a.classList.toggle('router-link-exact-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  Object.keys(sideItems).forEach(function (k) {
    var a = $(document, sideItems[k] + ' a');
    if (!a) return;
    a.addEventListener('click', function (e) {
      e.preventDefault();
      go(k === 'overview' ? '#/overview/' + (mode === 'today' ? 'executions' : 'automations') : k === 'insights' ? '#/insights' : '#/' + k + '/' + (mode === 'today' ? 'workflows' : 'automations'));
    });
  });

  /* ---------- project header ---------- */
  function headerBlock(doc) {
    var h = $(doc, '._projectHeader_e1k9j_113');
    return h ? h.parentElement : null;
  }
  function swapHeader(doc, project, parts) {
    var src = headerBlock(frag(project === 'marketing' ? parts.t_workflows : project === 'overview' ? parts.g_executions : parts.p_workflows));
    var dst = headerBlock(doc);
    // Overview keeps its insights summary on every tab, as live
    var stats = null;
    if (project === 'overview' && src && dst && !$(dst, tid('insights-summary-tabs'))) {
      stats = $(src, tid('insights-summary-tabs'));
      while (stats && stats.parentElement !== src) stats = stats.parentElement;
    }
    if (src && dst) $(dst, '._projectHeader_e1k9j_113').replaceWith($(src, '._projectHeader_e1k9j_113'));
    if (stats) $(dst, '._projectHeader_e1k9j_113').after(stats);
    if (mode === 'proposal') {
      projectTitle(doc, project, parts);
      return;
    }
    // list breadcrumb starts at the project
    if (project === 'marketing') {
      var crumb = $(doc, tid('home-project') + ' a');
      var icon = $(doc, '._projectHeader_e1k9j_113 svg');
      if (crumb) {
        var old = $(crumb, 'svg');
        if (old && icon) {
          var ni = icon.cloneNode(true);
          ['width', 'height', 'class'].forEach(function (k) { if (old.hasAttribute(k)) ni.setAttribute(k, old.getAttribute(k)); });
          old.replaceWith(ni);
        }
        var walker = document.createTreeWalker(crumb, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          if (walker.currentNode.nodeValue.trim() === 'Personal') walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace('Personal', 'Marketing ops');
        }
      }
    }
  }

  /* ---------- proposal: project icon left of the title, ⋯ right of it ---------- */
  // project = 'personal' | 'marketing' | 'overview'
  function projectTitle(doc, project, parts) {
    var details = $(doc, '._projectDetails_e1k9j_121');
    if (!details) return;
    details.classList.add('ia-details');
    if (!$(details, ':scope > ._container_nhfjm_1')) {
      // same icon container team projects use (medium, borderless), with this page's sidebar icon
      var team = $(frag(parts.t_workflows), '._projectDetails_e1k9j_121 > ._container_nhfjm_1');
      var icon = project === 'personal'
        ? $(frag(parts.p_workflows), tid('home-project') + ' svg')
        : $(document, tid('project-home-menu-item') + ' svg');
      if (team && icon) {
        icon = icon.cloneNode(true);
        var svg = $(team, 'svg');
        ['class', 'height', 'width', 'style'].forEach(function (k) {
          if (svg.hasAttribute(k)) icon.setAttribute(k, svg.getAttribute(k));
        });
        svg.replaceWith(icon);
        team.setAttribute('title', project === 'personal' ? 'Personal' : 'Overview');
        details.insertBefore(team, details.firstChild);
      }
    }
    // subtitle starts at the icon's left edge, on its own line under icon + title
    var sub = $(details, tid('project-subtitle'));
    if (!sub && project === 'marketing') {
      sub = $(frag(parts.p_workflows), tid('project-subtitle'));
      sub.textContent = 'Campaigns, leads and reporting for the marketing team';
    }
    // copy follows the new tabs: automations (workflows, agents, apps), resources, credentials
    if (sub && project === 'personal') sub.textContent = 'Workflows, agents, apps, resources and credentials owned by you';
    if (sub && project === 'overview') sub.textContent = 'All the workflows, agents, apps, resources and credentials you have access to';
    if (sub) { sub.classList.add('ia-subtitle'); details.appendChild(sub); }
    if (project === 'overview') return;
    var row = $(details, '._titleRow_e1k9j_188');
    var more = $(frag(parts.p_workflows), tid('folder-breadcrumbs-actions'));
    if (row && more) {
      more.setAttribute('data-test-id', 'project-header-actions');
      more.setAttribute('aria-label', 'More options');
      more.removeAttribute('id');
      row.appendChild(more);
      more.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        openPopup(more, [['Settings', function () { go('#/' + project + '/settings'); }, 'settings']], 'start');
      });
    }
  }

  /* ---------- icons: n8n design-system set, see icons.js ---------- */
  function icon(name, size, cls) {
    var svg = frag(window.IA_ICONS[name]).firstElementChild;
    svg.setAttribute('width', size + 'px');
    svg.setAttribute('height', size + 'px');
    svg.removeAttribute('style');
    svg.setAttribute('class', 'n8n-icon ' + (cls || ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('data-icon', name);
    return svg;
  }

  /* ---------- proposal: live split button; main action follows the tab, the chevron lists the rest ---------- */
  var CREATE = {
    workflow: ['Create workflow', 'workflow'], agent: ['Create agent', 'agent'], app: ['Create app', 'app'],
    folder: ['Create folder', 'folder'], credential: ['Create credential', 'credential'],
    'data-tables': ['Create data table', 'data-tables'], variables: ['Create variable', 'variables'],
    'mcp-servers': ['Create MCP server', 'mcp-servers'], skills: ['Create skill', 'skills']
  };
  // live split button: the main part does one action, the chevron lists the rest (never the main action again)
  function createButton(root) {
    var group = $(root, tid('add-resource-buttons'));
    if (!group) return;
    var seg = location.hash.replace(/^#\/?/, '').split('/');
    var page = seg[1] || 'automations';
    var todo = function () {};
    var item = function (k) { var l = CREATE[k][0].replace(/^Create /, ''); return [l.charAt(0).toUpperCase() + l.slice(1), todo, CREATE[k][1]]; };
    var not = function (main) { return function (k) { return k !== main; }; };
    var AUTOS = ['workflow', 'agent', 'app'], RES = ['data-tables', 'variables', 'mcp-servers', 'skills'];
    var main, items;
    if (page === 'resources') {
      main = !seg[2] || seg[2] === 'all' ? 'data-tables' : seg[2];
      items = RES.filter(not(main)).map(item).concat(['-', ['Automation', null, 'all', AUTOS.map(item)], item('credential')]);
    } else if (page === 'credentials') {
      main = 'credential';
      items = [['Automation', null, 'all', AUTOS.map(item)], ['Resource', null, 'all', RES.map(item)]];
    } else {
      main = page === 'automations' && (seg[2] === 'agent' || seg[2] === 'app') ? seg[2] : 'workflow';
      items = AUTOS.filter(not(main)).map(item).concat([item('folder'), '-', ['Resource', null, 'all', RES.map(item)], item('credential')]);
    }
    $(group, tid('add-resource-workflow') + ' span').textContent = CREATE[main][0];
    var trigger = $(group, tid('add-resource') + ' button');
    trigger.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      openPopup(trigger, [['#', 'Create']].concat(items), 'end', group);
    });
  }

  /* ---------- create menu ---------- */
  var menuHtml = '';
  var openMenu = null;
  function closeMenu() {
    if (!openMenu) return;
    openMenu.trigger.setAttribute('aria-expanded', 'false');
    openMenu.trigger.setAttribute('data-state', 'closed');
    openMenu.el.remove();
    if (openMenu.onClose) openMenu.onClose();
    openMenu = null;
  }
  function wireCreateMenu(root) {
    var trigger = $(root, tid('add-resource') + ' button');
    if (!trigger) return;
    trigger.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (openMenu) { closeMenu(); return; }
      var wrap = document.createElement('div');
      wrap.className = 'ia-popper';
      wrap.appendChild(frag(menuHtml));
      document.body.appendChild(wrap);
      var r = trigger.getBoundingClientRect();
      var group = trigger.closest(tid('add-resource-buttons')) || trigger;
      var gr = group.getBoundingClientRect();
      wrap.style.top = (r.bottom + 4) + 'px';
      wrap.style.left = (gr.right - wrap.firstElementChild.offsetWidth) + 'px';
      trigger.setAttribute('aria-expanded', 'true');
      trigger.setAttribute('data-state', 'open');
      openMenu = { el: wrap, trigger: trigger };
    });
  }
  document.addEventListener('click', function (e) {
    if (openMenu && !openMenu.el.contains(e.target)) closeMenu();
  });

  // the live dropdown menu with our own items; align 'start' = left edge of the trigger
  // the live dropdown menu with our own items; align 'start' = left edge of the trigger, 'end' = right edge of alignEl
  // item: [label, onClick, iconKey, children] - children open as a submenu (DropdownMenuSub)
  function menuEl(items, onSub) {
    var wrap = frag(menuHtml).firstElementChild;
    var holder = $(wrap, '[data-menu-items]') || wrap;
    var proto = $(holder, '._wrapper_1hg95_122');
    holder.innerHTML = '';
    items.forEach(function (it) {
      if (it[0] === '#') {
        // DropdownMenu section header
        var h = document.createElement('div');
        h.className = '_section-header_1hg95_171';
        h.innerHTML = '<span class="n8n-text _text-light_1txi9_108 _size-small_1txi9_24 _regular_1txi9_5"></span>';
        h.firstChild.textContent = it[1];
        holder.appendChild(h);
        return;
      }
      if (it === '-') {
        var sep = document.createElement('div');
        sep.className = '_separator_1hg95_293';
        sep.setAttribute('role', 'separator');
        holder.appendChild(sep);
        return;
      }
      var w = proto.cloneNode(true);
      var item = $(w, '[role="menuitem"]');
      item.setAttribute('data-test-id', 'action-' + it[0].toLowerCase().replace(/\s+/g, '-'));
      var label = $(item, '._item-label_1hg95_202');
      label.textContent = it[0];
      // DropdownMenuItem leading icon: N8nIcon, text-light, 16px
      if (it[2]) item.insertBefore(icon(it[2], 16, '_item-leading_1hg95_271 _icon_1hg95_205 ia-menu-icon'), label);
      if (it[3]) {
        item.setAttribute('aria-haspopup', 'menu');
        var chev = $(frag(window.__iaParts.p_workflows), tid('add-resource') + ' svg').cloneNode(true);
        chev.setAttribute('width', '16px'); chev.setAttribute('height', '16px');
        chev.setAttribute('class', 'n8n-icon ia-menu-icon ia-sub-chevron');
        label.after(chev);
      }
      item.addEventListener('pointerenter', function () {
        $$(holder, '[data-highlighted]').forEach(function (x) { x.removeAttribute('data-highlighted'); });
        item.setAttribute('data-highlighted', '');
        onSub(it[3] ? item : null, it[3]);
      });
      item.addEventListener('pointerleave', function () { if (!it[3]) item.removeAttribute('data-highlighted'); });
      item.addEventListener('click', function (e) {
        if (it[3]) { e.stopPropagation(); onSub(item, it[3]); return; }
        closeMenu(); it[1]();
      });
      holder.appendChild(w);
    });
    return wrap;
  }
  function openPopup(trigger, items, align, alignEl, startEl) {
    if (openMenu) { var same = openMenu.trigger === trigger; closeMenu(); if (same) return; }
    var wrap = document.createElement('div');
    wrap.className = 'ia-popper';
    var sub = null;
    function onSub(anchor, children) {
      if (sub) { sub.remove(); sub = null; }
      if (!anchor) return;
      sub = document.createElement('div');
      sub.className = 'ia-popper';
      sub.appendChild(menuEl(children, function () {}));
      wrap.appendChild(sub);
      var ar = anchor.getBoundingClientRect();
      var mr = wrap.firstElementChild.getBoundingClientRect();
      var w = sub.firstElementChild.offsetWidth;
      // open to the right; flip left when there is no room
      sub.style.left = (mr.right + w + 4 > window.innerWidth ? mr.left - w - 4 : mr.right + 4) + 'px';
      sub.style.top = (ar.top - 4) + 'px';
    }
    wrap.appendChild(menuEl(items, onSub));
    document.body.appendChild(wrap);
    var r = trigger.getBoundingClientRect();
    var ae = (alignEl || trigger).getBoundingClientRect();
    wrap.style.top = (r.bottom + 4) + 'px';
    wrap.style.left = (align === 'start' ? (startEl || trigger).getBoundingClientRect().left : ae.right - wrap.firstElementChild.offsetWidth) + 'px';
    if (startEl) wrap.style.top = (startEl.getBoundingClientRect().bottom + 4) + 'px';
    trigger.setAttribute('aria-expanded', 'true');
    trigger.setAttribute('data-state', 'open');
    openMenu = { el: wrap, trigger: trigger };
  }

  /* ---------- views ---------- */
  var PROJECT_TABS = {
    marketing: [
      { key: 'automations', label: 'Automations' },
      { key: 'resources', label: 'Resources' },
      { key: 'credentials', label: 'Credentials' },
      { key: 'executions', label: 'Executions' }
    ],
    overview: [
      { key: 'automations', label: 'Automations' },
      { key: 'resources', label: 'Resources' },
      { key: 'credentials', label: 'Credentials' },
      { key: 'executions', label: 'Executions' }
    ],
    personal: [
      { key: 'automations', label: 'Automations' },
      { key: 'resources', label: 'Resources' },
      { key: 'credentials', label: 'Credentials' },
      { key: 'executions', label: 'Executions' }
    ]
  };
  var RESOURCE_TABS = [
    { key: 'data-tables', label: 'Data tables' },
    { key: 'variables', label: 'Variables' },
    { key: 'mcp-servers', label: 'MCP servers' },
    { key: 'skills', label: 'Skills' }
  ];

  function projectTabs(doc, project, active) {
    var tabs = $(doc, tid('project-tabs'));
    var list = buildTabs(tabs, PROJECT_TABS[project], active, function (k) {
      go('#/' + project + '/' + (k === 'resources' ? 'resources/all' : k));
    });
    if (picker === 'tab') {
      var seg = location.hash.replace(/^#\/?/, '').split('/');
      var cur = active === 'automations' && seg[2] ? seg[2] : 'all';
      tabMenu(doc, list, 'automations', [['all', 'All automations', 'all'], ['workflow', 'Workflows', 'workflow'], ['agent', 'Agents', 'agent'], ['app', 'Apps', 'app']],
        cur, function (k) { go('#/' + project + '/automations' + (k === 'all' ? '' : '/' + k)); });
      // same format as Automations: "All resources" first, the tab keeps its name
      tabMenu(doc, list, 'resources', [['all', 'All resources', 'all']].concat(RESOURCE_TABS.map(function (t) { return [t.key, t.label, t.key]; })),
        null, function (k) { go('#/' + project + '/resources/' + k); });
    }
    return list;
  }

  /* N8nSegmentControl (design system), classes from the app CSS */
  function segment(options, value, onPick) {
    var root = document.createElement('div');
    root.className = 'n8n-segment-control _segmentControl_50s7f_11 _default_50s7f_48 ia-seg';
    var group = document.createElement('div');
    group.className = '_group_50s7f_75';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-orientation', 'horizontal');
    options.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      var on = o[0] === value;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.setAttribute('data-state', on ? 'checked' : 'unchecked');
      b.setAttribute('data-test-id', 'radio-button-' + o[0]);
      b.className = 'n8n-segment-control-item _item_1tinm_7';
      b.textContent = o[1];
      b.addEventListener('click', function () { onPick(o[0]); });
      group.appendChild(b);
    });
    root.appendChild(group);
    return root;
  }

  /* N8nSelect, cloned from the live "Sort by" select; dropdown is Element Plus markup the app CSS styles */
  var picker = 'select';
  try { picker = localStorage.getItem('ia-picker') || 'select'; } catch (e) { /* storage blocked */ }
  var sortSelectHtml = '';
  // options: [value, label, iconKey]
  function selectPicker(options, value, onPick) {
    var wrap = frag(sortSelectHtml).firstElementChild;
    wrap.classList.add('ia-picker-select');
    var sel = $(wrap, tid('resources-list-sort'));
    sel.setAttribute('data-test-id', 'type-select');
    var input = $(sel, 'input');
    var current = options.filter(function (o) { return o[0] === value; })[0] || options[0];
    input.setAttribute('value', current[1]);
    input.removeAttribute('id');
    // prefix icon, the way the Insights project select shows one (el-input--prefix)
    var elInput = $(sel, '.el-input');
    var box = $(sel, '.el-input__wrapper');
    if (current[2]) {
      elInput.classList.add('el-input--prefix');
      var pre = document.createElement('span');
      pre.className = 'el-input__prefix';
      pre.innerHTML = '<span class="el-input__prefix-inner"></span>';
      pre.firstChild.appendChild(icon(current[2], 14, 'ia-select-icon'));
      box.insertBefore(pre, box.firstChild);
    }
    // fit the longest option instead of the fixed 196px sort width
    var longest = options.reduce(function (m, o) { return o[1].length > m.length ? o[1] : m; }, '');
    wrap.setAttribute('data-fit', longest);
    var trigger = $(sel, '.select-trigger');
    trigger.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (openMenu) { var same = openMenu.trigger === input; closeMenu(); if (same) return; }
      var caret = $(sel, '.el-select__caret');
      var pop = document.createElement('div');
      pop.className = 'ia-popper';
      var r = box.getBoundingClientRect();
      // same markup as the live sort select's popper
      pop.innerHTML = '<div class="el-popper is-pure is-light el-select__popper _selectPopper_1cgni_120" role="tooltip" style="position:static">' +
        '<div class="el-select-dropdown" style="min-width:' + r.width + 'px"><div class="el-scrollbar"><div class="el-select-dropdown__wrap el-scrollbar__wrap">' +
        '<ul class="el-scrollbar__view el-select-dropdown__list" role="listbox"></ul></div></div></div></div>';
      var ul = $(pop, 'ul');
      options.forEach(function (o) {
        var li = document.createElement('li');
        li.className = 'el-select-dropdown__item' + (o[0] === current[0] ? ' selected' : '');
        li.setAttribute('data-v', o[0]);
        if (o[2]) li.appendChild(icon(o[2], 16, 'ia-option-icon'));
        var sp = document.createElement('span');
        sp.textContent = o[1];
        li.appendChild(sp);
        li.addEventListener('mouseenter', function () { $$(pop, 'li').forEach(function (x) { x.classList.toggle('hover', x === li); }); });
        li.addEventListener('click', function () { closeMenu(); onPick(o[0]); });
        ul.appendChild(li);
      });
      document.body.appendChild(pop);
      pop.style.top = r.bottom + 'px';
      pop.style.left = r.left + 'px';
      box.classList.add('is-focus');
      if (caret) caret.classList.add('is-reverse');
      input.setAttribute('aria-expanded', 'true');
      openMenu = { el: pop, trigger: input, onClose: function () {
        box.classList.remove('is-focus');
        if (caret) caret.classList.remove('is-reverse');
        input.setAttribute('aria-expanded', 'false');
      } };
    });
    return wrap;
  }

  // width the select needs for its longest label (+ prefix icon, padding, caret)
  function fitSelects(root) {
    $$(root, '[data-fit]').forEach(function (w) {
      var input = $(w, 'input');
      var cs = getComputedStyle(input);
      var c = document.createElement('canvas').getContext('2d');
      c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var text = Math.ceil(c.measureText(w.getAttribute('data-fit')).width);
      // the input is border-box; its padding already leaves room for the prefix icon and caret
      var used = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 6;
      w.style.width = Math.ceil(text + used) + 'px';
      input.style.width = '100%';
    });
  }

  // the picker for a list: segment control (left of the row) or select (right, next to the filter button)
  function placePicker(doc, options, value, onPick, main) {
    if (picker === 'segment') { placeSegment(doc, segment(options, value, onPick), main); return; }
    if (picker === 'chips') { placeSegment(doc, chips(options, value, onPick), main); return; }
    var el = selectPicker(options, value, onPick);
    // left of the search row, where the segment control and chips sit
    el.classList.add('ia-left');
    placeSegment(doc, el, main);
    return;
    var row = $(doc, '._filters_1bzm6_122');
    if (!row) {
      var bar = document.createElement('div');
      bar.className = '_filters_1bzm6_122 ia-seg-bar ia-select-bar';
      bar.appendChild(el);
      main.insertBefore(bar, main.firstChild);
      return;
    }
    var crumbs = $(row, tid('main-breadcrumbs')) || $(row, tid('agent-folder-breadcrumbs'));
    if (crumbs) crumbs.remove();
    var filterBtn = $(row, tid('resources-list-filters-trigger'));
    var filterBox = filterBtn ? filterBtn.closest('._sort-and-filter_1bzm6_140') : null;
    if (filterBox) { row.insertBefore(el, filterBox); el.classList.add('ia-next-to-filter'); }
    else row.appendChild(el);
  }

  /* chips for Resources: N8nButton small outline; the selected one keeps the button's pressed style */
  function chips(options, value, onPick) {
    var g = document.createElement('div');
    g.className = 'ia-chips';
    g.setAttribute('role', 'tablist');
    options.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      var on = o[0] === value;
      b.className = 'button _button_uctyu_7 _outline_uctyu_132 _small_uctyu_65 ia-chip' + (on ? ' ia-chip-on' : '');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.setAttribute('data-test-id', 'resource-chip-' + o[0]);
      var inner = document.createElement('div');
      inner.className = '_button-inner_uctyu_254';
      var sp = document.createElement('span');
      sp.textContent = o[1];
      inner.appendChild(sp);
      b.appendChild(inner);
      b.addEventListener('click', function () { onPick(o[0]); });
      g.appendChild(b);
    });
    return g;
  }

  // segment control on the left of the search row; folder breadcrumb moves to its own line above
  function placeSegment(doc, seg, main) {
    var row = $(doc, '._filters_1bzm6_122');
    if (!row) {
      var bar = document.createElement('div');
      bar.className = 'ia-seg-bar';
      bar.appendChild(seg);
      main.insertBefore(bar, main.firstChild);
      return;
    }
    var crumbs = $(row, tid('main-breadcrumbs')) || $(row, tid('agent-folder-breadcrumbs'));
    // project root: the breadcrumb only repeated the title; its ⋯ moved next to the title
    if (crumbs) crumbs.remove();
    row.insertBefore(seg, row.firstChild);
  }

  /* ---------- lists as tables (Tuukka's Sidebar 2.0 PR #46368: ResourceListRow / ResourceListHeader) ----------
     Rows are flat: no frame, a hairline divider, a fill on hover. Columns: Name, Type, Last updated, Created,
     a narrow end column for indicators, and row actions. Sorting moves to the column headings; no pagination. */
  var TYPE_LABEL = { workflow: 'Workflow', agent: 'Agent', app: 'App', folder: 'Folder', 'data-tables': 'Data table',
    variables: 'Variable', 'mcp-servers': 'MCP server', skills: 'Skill', credential: 'Credential' };
  var TXT = 'n8n-text _text-light_1txi9_108 _size-small_1txi9_24 _regular_1txi9_5';
  function cardType(card) {
    var tagged = card.closest('[data-ia-type]');
    if (tagged) return tagged.getAttribute('data-ia-type');
    if (card.closest(tid('folder-card'))) return 'folder';
    if (card.closest(tid('data-table-card'))) return 'data-tables';
    if (card.matches(tid('resources-list-item-credential')) || $(card, tid('credential-card-actions'))) return 'credential';
    return 'workflow';
  }
  function tableize(doc, opts) {
    opts = opts || {};
    // cards list, or the credentials page's virtual scroller
    var items = $(doc, '._listItems_1bzm6_185') || $(doc, tid('resources-list'));
    if (!items) return;
    var cards = $$(items, '.card._card_13prg_1');
    var list = document.createElement('div');
    list.className = 'ia-table';
    var span = function (text, cls) { var e = document.createElement('span'); e.className = cls || TXT; e.textContent = text; return e; };
    var cell = function (cls, child) {
      var c = document.createElement('div'); c.className = 'ia-cell ' + cls;
      if (child) c.appendChild(child);
      return c;
    };
    // header: Name (+ count), Type, Last updated (sorted, newest first), Created
    var head = document.createElement('div');
    head.className = 'ia-row ia-head';
    head.setAttribute('data-test-id', 'resources-list-header');
    var sortBtn = function (label, key, active) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ia-sort' + (active ? ' ia-sort-on' : '');
      b.setAttribute('data-test-id', 'resources-list-sort-' + key);
      b.setAttribute('aria-label', active ? label + ', sorted descending' : 'Sort by ' + label);
      b.appendChild(span(label, 'n8n-text _size-small_1txi9_24 _regular_1txi9_5'));
      if (active) b.insertAdjacentHTML('beforeend', '<svg class="n8n-icon" width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.25 1.5h1.5v10.19l3.47-3.47 1.06 1.06L8 14.56 2.72 9.28l1.06-1.06 3.47 3.47z"/></svg>');
      return b;
    };
    var nameHead = cell('ia-fill', sortBtn('Name', 'name'));
    nameHead.appendChild(span(String(cards.length), 'n8n-text _size-small_1txi9_24 _regular_1txi9_5 ia-count'));
    head.appendChild(nameHead);
    head.appendChild(cell('ia-type', span(opts.typeLabel || 'Type')));
    head.appendChild(cell('ia-date', sortBtn('Last updated', 'updated', true)));
    head.appendChild(cell('ia-date ia-p3', sortBtn('Created', 'created')));
    head.appendChild(cell('ia-meta'));
    head.appendChild(cell('ia-actions'));
    list.appendChild(head);
    cards.forEach(function (card) {
      var type = cardType(card);
      // read the card text node by node, so "Last updated" and "Created" don't run together
      var tw = document.createTreeWalker($(card, tid('card-content')) || card, NodeFilter.SHOW_TEXT);
      var bits = [];
      while (tw.nextNode()) { var tt = tw.currentNode.nodeValue.trim(); if (tt) bits.push(tt); }
      var text = bits.join(' ').replace(/\s+/g, ' ');
      var upd = (text.match(/Last updated (.+?)(?: \||$| Created)/) || [])[1] || '';
      var cre = (text.match(/Created (.+?)(?: \||$)/) || [])[1] || '';
      var name = ($(card, 'h2') || {}).textContent || '';
      var row = document.createElement('div');
      row.className = 'ia-row ia-item';
      row.setAttribute('data-ia-type', type);
      // name: type icon (Bob), name, and the card's own inline indicators (MCP, private credential)
      var nameCell = cell('ia-fill ia-name');
      nameCell.appendChild(icon(type === 'credential' ? 'credential' : type, 16, 'ia-row-icon'));
      nameCell.appendChild(span(name.trim(), 'n8n-text _size-medium_1txi9_19 _bold_1txi9_1 ia-row-name'));
      $$(card, tid('workflow-card-mcp') + ',' + tid('agent-card-mcp')).forEach(function (m) { nameCell.appendChild(m.cloneNode(true)); });
      row.appendChild(nameCell);
      // type: the kind of item; for credentials, the credential type ("Gmail OAuth2 API")
      var typeText = TYPE_LABEL[type] || '';
      if (type === 'credential') typeText = text.replace(name, '').split('|')[0].trim();
      if (type === 'folder') { var sub = (text.match(/(\d+ Workflows?)/) || [])[1]; typeText = 'Folder' + (sub ? ' · ' + sub.toLowerCase() : ''); }
      row.appendChild(cell('ia-type', span(typeText)));
      row.appendChild(cell('ia-date', span(upd.trim())));
      row.appendChild(cell('ia-date ia-p3', span(cre.trim())));
      // indicators from the card's end (published, dependencies, project), without the type badge and actions
      var meta = cell('ia-meta');
      var append = $(card, tid('card-append'));
      var actions = cell('ia-actions');
      if (append) {
        var act = $(append, '.action-toggle');
        if (act) actions.appendChild((act.closest('.action-toggle') || act).cloneNode(true));
        $$(append, '.n8n-badge:not(.ia-type-badge), [data-test-id$="publish-indicator"], [data-test-id$="new-chat"]').forEach(function (b) {
          if (!b.parentElement.closest('.n8n-badge, [data-test-id$="publish-indicator"]')) meta.appendChild(b.cloneNode(true));
        });
      }
      row.appendChild(meta);
      row.appendChild(actions);
      list.appendChild(row);
    });
    items.replaceWith(list);
    // no pagination: the list loads more on scroll
    remove(doc, '._listPagination_1bzm6_213');
    // sorting is in the column headings now
    var srt = $(doc, tid('resources-list-sort'));
    if (srt) { var w = srt.closest('._sort-and-filter_1bzm6_140') || srt; w.remove(); }
  }

  function typeBadge(card, label) {
    var actions = $(card, '[data-test-id="card-append"] > div');
    if (!actions) return;
    var b = document.createElement('span');
    b.className = 'n8n-badge _badge_1gjr7_7 _outline_1gjr7_119 _xsmall_1gjr7_63 ia-type-badge';
    b.innerHTML = '<span class="n8n-text _step-2xs_1txi9_46 _bold_1txi9_1 _label_1gjr7_31">' + label + '</span>';
    actions.insertBefore(b, actions.firstChild);
  }

  function automations(project, parts, filter) {
    var doc = frag(parts.p_workflows);
    remove(doc, tid('resources-list-filters-applied-info'));
    var items = $(doc, '._listItems_1bzm6_185');
    var rows = Array.prototype.slice.call(items.children);
    rows.forEach(function (r) {
      r.setAttribute('data-ia-type', $(r, tid('folder-card')) ? 'folder' : 'workflow');
    });
    // agents from the live Agents page, mixed in by last updated
    var agentDoc = frag(parts.p_agents);
    var agentRows = $$(agentDoc, tid('agent-card')).map(function (c) {
      var row = c.parentElement.parentElement;
      row.setAttribute('data-ia-type', 'agent');
      typeBadge(c, 'Agent');
      return row;
    });
    // apps: same card as a workflow, renamed
    var wfRows = rows.filter(function (r) { return r.getAttribute('data-ia-type') === 'workflow'; });
    var apps = ['Campaign request form', 'Event sign-up page'].map(function (name, i) {
      var row = wfRows[i + 2].cloneNode(true);
      row.setAttribute('data-ia-type', 'app');
      var card = $(row, tid('resources-list-item-workflow'));
      $(card, tid('workflow-card-name')).textContent = name + ' ';
      remove(card, tid('workflow-card-dependencies'));
      typeBadge(card, 'App');
      return row;
    });
    var folders = rows.filter(function (r) { return r.getAttribute('data-ia-type') === 'folder'; });
    var mixed = [];
    var a = 0;
    wfRows.forEach(function (r, i) {
      mixed.push(r);
      if (i % 2 === 0 && a < agentRows.length) mixed.push(agentRows[a++]);
      if (i === 3) mixed.push(apps[0]);
      if (i === 8) mixed.push(apps[1]);
    });
    while (a < agentRows.length) mixed.push(agentRows[a++]);
    items.innerHTML = '';
    folders.concat(mixed).forEach(function (r) { items.appendChild(r); });

    // type filter: segment control in the search row
    var types = picker === 'segment'
      ? [['all', 'All'], ['workflow', 'Workflows'], ['agent', 'Agents'], ['app', 'Apps']]
      : picker === 'chips'
      ? [['all', 'All', 'all'], ['workflow', 'Workflows', 'workflow'], ['agent', 'Agents', 'agent'], ['app', 'Apps', 'app']]
      : [['all', 'All automations', 'all'], ['workflow', 'Workflows', 'workflow'], ['agent', 'Agents', 'agent'], ['app', 'Apps', 'app']];
    var pickType = function (k) { go('#/' + project + '/automations' + (k === 'all' ? '' : '/' + k)); };
    if (picker === 'tab') {
      // the type lives in the tab's own menu; the row keeps search, sort and filter
      var frow = $(doc, '._filters_1bzm6_122');
      if (frow) remove(frow, tid('main-breadcrumbs') + ',' + tid('agent-folder-breadcrumbs'));
    } else placePicker(doc, types, filter, pickType, $(doc, '._content_172vb_134'));
    if (filter !== 'all') {
      $$(items, '[data-ia-type]').forEach(function (r) {
        var t = r.getAttribute('data-ia-type');
        if (t !== 'folder' && t !== filter) r.remove();
      });
    }
    // Bob: a type icon on every row, not only the badge (same slot and size as the data table card icon)
    $$(items, '[data-ia-type]').forEach(function (r) {
      var t = r.getAttribute('data-ia-type');
      if (t === 'folder') return;
      var card = $(r, '.card._card_13prg_1');
      if (!card || $(card, tid('card-prepend'))) return;
      var pre = document.createElement('div');
      pre.className = '_icon_13prg_39';
      pre.setAttribute('data-test-id', 'card-prepend');
      // these cards pad their content, not the card: line the icon up with the folder icon, keep the title where it was
      pre.style.marginLeft = 'var(--spacing--sm, 16px)';
      pre.style.marginRight = '0'; // the title pads itself 16px, so no extra gap
      var ic = icon(t, 20, '_card-icon_1i0pw_121');
      ic.style.setProperty('--icon--stroke-width', '1.5px');
      pre.appendChild(ic);
      card.insertBefore(pre, $(card, tid('card-content')));
    });
    tableize(doc);
    swapHeader(doc, project, parts);
    var list = projectTabs(doc, project, 'automations');
    return { doc: doc, lists: [list] };
  }

  /* tab with a menu (Navan, Podia, Wrike): the Automations tab opens the type list; its label shows the pick */
  // key: tab key; value: current pick, or null to keep the tab's own name
  function tabMenu(doc, list, key, types, value, onPick) {
    var a = $(list, '#ia-tab-' + key + ' a');
    if (!a) return;
    var cur = types.filter(function (t) { return t[0] === value; })[0];
    var label = $(a, '._label_1lyqh_833');
    if (cur && value !== 'all') label.textContent = cur[1];
    // split tab: the name goes to "All", a divider, then the chevron opens the menu (like the split Create button)
    var chev = $(frag(window.__iaParts.p_workflows), tid('add-resource') + ' svg').cloneNode(true);
    chev.setAttribute('width', '14px'); chev.setAttribute('height', '14px');
    var toggle = document.createElement('span');
    toggle.className = 'ia-tab-toggle';
    toggle.setAttribute('role', 'button');
    toggle.setAttribute('aria-haspopup', 'menu');
    toggle.setAttribute('aria-label', 'Show ' + key + ' types');
    toggle.setAttribute('data-test-id', 'tab-menu-' + key);
    toggle.appendChild(chev);
    label.after(toggle);
    a.addEventListener('click', function (e) {
      e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
      if (toggle.contains(e.target)) {
        openPopup(toggle, types.map(function (t) {
          return [t[1], function () { onPick(t[0]); }, t[2]];
        }), 'start', null, a);
      } else onPick('all');
    }, true);
  }

  // copy from n8n's own strings (mcpServers.empty.*, settings.context.skills.empty.*)
  function emptyState(parts, heading, text, button, icon) {
    var e = $(frag(parts.t_workflows), tid('empty-resources-list'));
    $(e, '._heading_1m2gr_35 span').textContent = heading;
    $(e, '._description_1m2gr_39 span').textContent = text;
    $(e, 'button span').textContent = button;
    var slot = $(e, '._icon_1m2gr_14');
    if (icon) { slot.innerHTML = ''; slot.appendChild(icon); } else slot.remove();
    return e;
  }

  /* All resources: data tables mixed with variables, MCP servers and skills (sample rows, same card, type badge) */
  function mixResources(doc) {
    var items = $(doc, '._listItems_1bzm6_185');
    if (!items) return;
    var rows = Array.prototype.slice.call(items.children);
    // sample "last updated" so the types interleave when sorted by last updated
    var dtWhen = ['5 days ago', '3 weeks ago', '2 months ago', '4 months ago'];
    rows.forEach(function (r, i) {
      typeBadge($(r, tid('data-table-card')), 'Data table');
      var w = $(r, tid('data-table-card-last-updated') + ' span');
      if (w && dtWhen[i]) w.textContent = dtWhen[i];
    });
    var proto = rows[rows.length - 1];
    var make = function (name, type, badge, when) {
      var r = proto.cloneNode(true);
      r.setAttribute('data-ia-type', type);
      $(r, tid('data-table-card-name')).textContent = name;
      remove(r, tid('data-table-card-size') + ',' + tid('data-table-card-column-count') + ',' + tid('data-table-card-dependents'));
      $(r, tid('data-table-card-last-updated') + ' span').textContent = when;
      var old = $(r, tid('data-table-card-icon'));
      var ni = icon(type, 20, old.getAttribute('class'));
      ni.setAttribute('data-test-id', 'resource-card-icon');
      old.replaceWith(ni);
      $(r, '.n8n-badge ._label_1gjr7_31').textContent = badge;
      return r;
    };
    var extra = [
      make('Brand voice', 'skills', 'Skill', '2 days ago'),
      make('Marketing tools', 'mcp-servers', 'MCP server', '3 days ago'),
      make('SLACK_ALERTS_CHANNEL', 'variables', 'Variable', '1 week ago'),
      make('Campaign brief', 'skills', 'Skill', '2 weeks ago'),
      make('HUBSPOT_PORTAL_ID', 'variables', 'Variable', '1 month ago')
    ];
    // by last updated: newer sample rows first, the data tables (4 months ago) after
    var order = [extra[0], extra[1], rows[0], extra[2], extra[3], rows[1], extra[4], rows[2], rows[3]];
    items.innerHTML = '';
    order.forEach(function (r) { if (r) items.appendChild(r); });
    $$(doc, tid('pagination-total')).forEach(function (n) { n.textContent = 'Total ' + items.children.length; });
  }

  function resources(project, parts, sub) {
    // All resources: this instance only has data tables (variables need the Pro plan; no MCP servers or skills yet)
    var src = sub === 'variables' ? parts.p_variables : parts.p_datatables;
    var doc = frag(src);
    var main = $(doc, '._content_172vb_134');
    if (sub === 'all') mixResources(doc);
    if (sub === 'mcp-servers' || sub === 'skills') {
      main.innerHTML = '';
      var box = document.createElement('div');
      box.className = '_wrapper_183my_1';
      var mcpIcon = $(frag(parts.p_agents), tid('agent-card-mcp') + ' svg');
      if (mcpIcon) { mcpIcon.setAttribute('width', '40'); mcpIcon.setAttribute('height', '40'); }
      box.appendChild(sub === 'mcp-servers'
        ? emptyState(parts, 'Package workflows into an MCP server', 'Share one server with your team and their AI clients, with only the tools you choose.', 'Create MCP server', mcpIcon)
        : emptyState(parts, 'No skills yet', 'Add a skill by hand or upload a SKILL.md file. Agents that have access to the skill can then use it.', 'Create skills'));
      main.appendChild(box);
    }
    if (sub === 'all' || sub === 'data-tables') tableize(doc);
    // resource type: segment control in the search row (or alone when the page has no search)
    if (picker === 'tab') {
      var frow = $(doc, '._filters_1bzm6_122');
      if (frow) remove(frow, tid('main-breadcrumbs') + ',' + tid('agent-folder-breadcrumbs'));
    } else {
      // same picker as Automations in each mode (select, segment, chips), with "All resources" first
      var pickRes = function (k) { go('#/' + project + '/resources/' + k); };
      var resOpts = [['all', picker === 'select' ? 'All resources' : 'All', 'all']].concat(RESOURCE_TABS.map(function (t) { return [t.key, t.label, t.key]; }));
      if (picker === 'chips') placeSegment(doc, chips(resOpts, sub, pickRes), main);
      else placePicker(doc, resOpts, sub, pickRes, main);
    }
    swapHeader(doc, project, parts);
    var list = projectTabs(doc, project, 'resources');
    return { doc: doc, lists: [list] };
  }

  function credentials(project, parts) {
    var doc = frag(parts.p_credentials);
    remove(doc, tid('resources-list-filters-applied-info'));
    tableize(doc);
    swapHeader(doc, project, parts);
    return { doc: doc, lists: [projectTabs(doc, project, 'credentials')] };
  }

  function executions(project, parts) {
    var doc = frag(project === 'overview' ? parts.g_executions : parts.p_executions);
    swapHeader(doc, project, parts);
    return { doc: doc, lists: [projectTabs(doc, project, 'executions')] };
  }

  function settings(project, parts) {
    var doc = frag(parts.t_settings);
    if (project === 'personal') {
      swapHeader(doc, project, parts);
      var form = $(doc, 'form');
      $$(form, ':scope > *').forEach(function (n) {
        if (n.getAttribute('data-test-id') !== 'project-self-healing') n.remove();
      });
      // Personal has no name, description or members to edit, so no "Project info" row and no Save
      remove(doc, '._headerRow_12zdg_31');
    } else {
      projectTitle(doc, project, parts);
    }
    return { doc: doc, lists: [projectTabs(doc, project, 'settings')] };
  }

  function overviewExecutions(parts) {
    var doc = frag(parts.g_executions);
    var tabs = $(doc, tid('project-tabs'));
    // Overview: only the header matches the project pages (icon left, subtitle aligned under it)
    projectTitle(doc, 'overview', parts);
    $$(tabs, 'a').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); }); });
    return { doc: doc, lists: [$(tabs, '[role="tablist"]')] };
  }

  /* ---------- today: the live pages, unchanged ---------- */
  var TODAY = {
    'ProjectsWorkflows': 'workflows', 'ProjectAgents': 'agents', 'ProjectsCredentials': 'credentials',
    'ProjectsExecutions': 'executions', 'ProjectsVariables': 'variables', 'project-data-tables': 'data-tables',
    'personal-self-healing': 'self-healing', 'ProjectSettings': 'settings'
  };
  var TODAY_FRAG = {
    workflows: 'p_workflows', agents: 'p_agents', credentials: 'p_credentials', executions: 'p_executions',
    variables: 'p_variables', 'data-tables': 'p_datatables', 'self-healing': 'p_selfhealing', settings: 't_settings'
  };
  function today(project, page, parts) {
    var name = TODAY_FRAG[page] || 'p_workflows';
    if (project === 'marketing' && page === 'workflows') name = 't_workflows';
    if (project === 'personal' && page === 'settings') page = 'workflows', name = 'p_workflows';
    var doc = frag(parts[name]);
    remove(doc, tid('resources-list-filters-applied-info'));
    if (project === 'marketing' && name.indexOf('p_') === 0) {
      swapHeader(doc, project, parts);
      var tabs = $(doc, tid('project-tabs'));
      tabs.replaceWith($(frag(parts.t_workflows), tid('project-tabs')));
    }
    var list = $(doc, tid('project-tabs') + ' [role="tablist"]');
    $$(list, '._tabItem_1lyqh_710').forEach(function (item) {
      var key = TODAY[item.id];
      var a = $(item, 'a');
      var on = key === page;
      a.setAttribute('data-state', on ? 'active' : 'inactive');
      a.setAttribute('aria-selected', on ? 'true' : 'false');
      a.classList.toggle('router-link-active', on);
      a.classList.toggle('router-link-exact-active', on);
      a.addEventListener('click', function (e) { e.preventDefault(); if (key) go('#/' + project + '/' + key); });
    });
    return { doc: doc, lists: [list] };
  }

  /* ---------- router ---------- */
  var ALL = ['p_workflows', 'p_agents', 'p_credentials', 'p_datatables', 'p_variables', 'p_executions',
    'p_selfhealing', 't_workflows', 't_settings', 'g_executions', 'g_insights'];
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  function render() {
    closeMenu();
    var parts = {};
    Promise.all(ALL.map(function (n) { return load(n).then(function (h) { parts[n] = h; }); }))
      .then(function () {
        window.__iaParts = parts;
        if (!sortSelectHtml) {
          var srt = $(frag(parts.p_workflows), tid('resources-list-sort'));
          var w = srt.closest('._sort-and-filter_1bzm6_140');
          sortSelectHtml = w.outerHTML;
        }
        if (!tabTemplate) {
          var t = $(frag(parts.p_workflows), tid('tab-ProjectsCredentials'));
          tabTemplate = t;
        }
        var seg = (location.hash.replace(/^#\/?/, '') || 'personal/' + (mode === 'today' ? 'workflows' : 'automations')).split('/');
        var project = seg[0];
        var out;
        if (project === 'insights') { out = { doc: frag(parts.g_insights), lists: [] }; setSidebar('insights'); }
        else if (project === 'overview' && mode === 'today') { out = overviewExecutions(parts); setSidebar('overview'); }
        else {
          if (project !== 'marketing' && project !== 'overview') project = 'personal';
          var page = seg[1] || (mode === 'today' ? 'workflows' : 'automations');
          if (mode === 'today') out = today(project, page, parts);
          else if (page === 'resources') out = resources(project, parts, seg[2] || 'all');
          else if (page === 'credentials') out = credentials(project, parts);
          else if (page === 'executions') out = executions(project, parts);
          else if (page === 'settings') out = settings(project, parts);
          else out = automations(project, parts, seg[1] === 'automations' && seg[2] ? seg[2] : 'all');
          setSidebar(project);
        }
        // the snapshot caught the sort select before its label rendered
        $$(out.doc, tid('resources-list-sort') + ' input').forEach(function (i) { i.setAttribute('value', 'Sort by last updated'); });
        view.innerHTML = '';
        view.appendChild(out.doc);
        out.lists.forEach(function (l) { if (l) placeIndicator(l); });
        if (mode === 'proposal') {
          // Sort select: fit its longest live option instead of the fixed 196px
          $$(view, tid('resources-list-sort')).forEach(function (srt) {
            var w = srt.closest('._sort-and-filter_1bzm6_140');
            if (w && !w.classList.contains('ia-picker-select')) { w.setAttribute('data-fit', 'Sort by last updated'); w.style.flex = 'none'; }
          });
        }
        if (mode === 'proposal' && project !== 'insights') createButton(view);
        else wireCreateMenu(view);
        fitSelects(view);
        modeSwitch.querySelectorAll('button[value]').forEach(function (b) {
          b.setAttribute('aria-pressed', b.value === mode ? 'true' : 'false');
        });
        modeSwitch.querySelectorAll('button[data-picker]').forEach(function (b) {
          b.hidden = mode !== 'proposal';
          b.setAttribute('aria-pressed', b.getAttribute('data-picker') === picker ? 'true' : 'false');
        });
        modeSwitch.querySelector('.ia-mode-sep').hidden = mode !== 'proposal';
        load('menu').then(function (h) { menuHtml = h; });
      });
  }

  /* ---------- Today / Proposal switch (outside the app UI) ---------- */
  var modeSwitch = document.createElement('div');
  modeSwitch.className = 'ia-mode';
  modeSwitch.innerHTML = '<button type="button" value="today">Today</button><button type="button" value="proposal">Proposal</button>' +
    '<span class="ia-mode-sep"></span><button type="button" data-picker="select">Select</button><button type="button" data-picker="segment">Segment</button><button type="button" data-picker="chips">Chips</button><button type="button" data-picker="tab">Tab menu</button>';
  modeSwitch.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-picker')) {
      picker = b.getAttribute('data-picker');
      try { localStorage.setItem('ia-picker', picker); } catch (err) { /* storage blocked */ }
      render();
      return;
    }
    mode = b.value;
    try { localStorage.setItem('ia-mode', mode); } catch (err) { /* storage blocked */ }
    var seg = location.hash.replace(/^#\/?/, '').split('/');
    var project = seg[0] === 'marketing' ? 'marketing' : seg[0] || 'personal';
    if (project === 'insights') { render(); return; }
    if (project === 'overview') { go('#/overview/' + (mode === 'today' ? 'executions' : 'automations')); return; }
    go('#/' + project + '/' + (mode === 'today' ? 'workflows' : 'automations'));
  });
  document.body.appendChild(modeSwitch);

  window.addEventListener('hashchange', render);
  window.addEventListener('resize', function () { $$(view, '[role="tablist"]').forEach(placeIndicator); });
  render();
})();
