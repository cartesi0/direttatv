function mountBoard(root, snapshot, readLive, close) {
  const make = (tag, className = '', value = '') => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = value;
    return node;
  };
  const frame = make('div', 'frame');
  const screen = make('div', 'screen');
  const layout = make('div', 'layout');
  const header = make('header');
  const title = make('div');
  const mode = make('div', 'mode');
  const badge = make('span', 'mark', readLive ? 'DOM IN DIRETTA' : 'ISTANTANEA STATICA');
  badge.dataset.live = Boolean(readLive);
  const updated = make('span');
  mode.append(badge, updated);
  title.append(make('h1', '', 'Risultati in diretta'), mode);
  const toolbar = make('div', 'tools');
  const matches = make('main', 'matches');
  matches.setAttribute('aria-label', 'Incontri');
  const footer = make('footer');
  const summary = make('span');
  const pageLabel = make('span', 'page-label');
  footer.append(summary, pageLabel);
  header.append(title, toolbar);
  layout.append(header, matches, footer);
  const goalLayer = make('aside', 'goal-layer');
  goalLayer.hidden = true;
  goalLayer.setAttribute('role', 'status');
  goalLayer.setAttribute('aria-live', 'polite');
  screen.append(layout, goalLayer);
  frame.append(screen);
  root.append(frame);

  let rows = snapshot;
  let pageIndex = 0;
  let pageCount = 1;
  let rotation;
  let lastSnapshot = '';
  let lastChange = '';
  let goalTimer;
  const goalQueue = [];

  function button(label, action) {
    const control = make('button', '', label);
    control.type = 'button';
    control.addEventListener('click', action);
    toolbar.append(control);
    return control;
  }

  function team(info, side) {
    const box = make('div', 'team ' + side);
    const initials = info.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    const logo = make('div', 'logo');
    logo.setAttribute('aria-hidden', 'true');
    logo.append(make('span', '', initials));
    try {
      const url = new URL(info.logo);
      if (url.protocol === 'https:' && ['static.flashscore.com', 'static.diretta.it'].includes(url.hostname)) {
        const image = make('img');
        image.alt = '';
        image.addEventListener('error', () => { image.hidden = true; }, {once: true});
        image.src = url.href;
        logo.append(image);
      }
    } catch { /* Squadra senza stemma nel DOM. */ }
    const name = make('span', 'team-name', info.name);
    name.title = info.name;
    box.append(logo, name);
    return box;
  }

  function eventCard(row) {
    const match = make('article', 'match');
    match.dataset.live = row.live;
    const hasScore = [row.homeScore, row.awayScore].some(value => value && value !== '-');
    const score = make('div', 'score', hasScore ? (row.homeScore || '–') + ':' + (row.awayScore || '–') : '—');
    const detail = [row.stage, row.time].filter(Boolean).join(' · ');
    const status = make('span', 'status', detail || (row.live ? 'In corso' : '—'));
    status.title = detail;
    match.append(team(row.home, 'home'), score, team(row.away, 'away'), status);
    return match;
  }

  function findGoals(previousRows, currentRows) {
    const previousById = new Map(previousRows.map(row => [row.id, row]));
    const number = value => /^\d+$/.test(value) ? Number(value) : NaN;
    const missing = value => !value || value === '-';
    const goals = [];
    for (const row of currentRows) {
      const previous = previousById.get(row.id);
      if (!previous || !(row.live || previous.live)) continue;
      const beforeKickoff = !previous.live && previous.time && missing(previous.homeScore) && missing(previous.awayScore);
      const oldHome = beforeKickoff ? 0 : number(previous.homeScore);
      const oldAway = beforeKickoff ? 0 : number(previous.awayScore);
      const homeDelta = number(row.homeScore) - oldHome;
      const awayDelta = number(row.awayScore) - oldAway;
      if (!(homeDelta >= 0 && awayDelta >= 0) || homeDelta + awayDelta === 0) continue;
      const scoringSide = homeDelta === 0 ? 'away' : awayDelta === 0 ? 'home' : '';
      goals.push({row, scoringSide});
    }
    return goals;
  }

  function showNextGoal() {
    if (goalTimer || !goalQueue.length) return;
    const {row, scoringSide} = goalQueue.shift();
    const card = make('div', 'goal-card');
    const heading = make('div', 'goal-heading', 'GOL!');
    const competition = make('div', 'goal-league', [row.league, row.stage].filter(Boolean).join(' · '));
    const fixture = make('div', 'goal-fixture');
    const home = team(row.home, 'home');
    const away = team(row.away, 'away');
    if (scoringSide === 'home') home.classList.add('scoring-team');
    if (scoringSide === 'away') away.classList.add('scoring-team');
    fixture.append(home, make('div', 'goal-score', row.homeScore + ' – ' + row.awayScore), away);
    card.append(heading, competition, fixture);
    goalLayer.textContent = '';
    goalLayer.append(card);
    goalLayer.hidden = false;
    const minimumEnd = Date.now() + 4000;
    function closeAfter(delay) {
      clearTimeout(goalTimer);
      goalTimer = setTimeout(() => {
        goalTimer = undefined;
        goalLayer.hidden = true;
        goalLayer.textContent = '';
        showNextGoal();
      }, delay);
    }

    const lookup = Boolean(readLive && row.matchUrl && ['127.0.0.1', 'localhost'].includes(window.location.hostname));
    closeAfter(lookup ? 14500 : 4000);
    if (!lookup) return;
    const scorerLine = make('div', 'goal-scorer goal-scorer-pending', 'Marcatore in aggiornamento');
    card.insertBefore(scorerLine, fixture);
    const params = new URLSearchParams({id: row.id, home: row.homeScore, away: row.awayScore});
    fetch('/api/marcatore?' + params, {cache: 'no-store'})
      .then(response => response.ok ? response.json() : null)
      .catch(() => null)
      .then(scorer => {
        if (goalLayer.firstElementChild !== card) return;
        const remaining = minimumEnd - Date.now();
        if (scorer?.name) {
          const label = [scorer.name, scorer.minute].filter(Boolean).join(' · ');
          scorerLine.textContent = label;
          scorerLine.classList.remove('goal-scorer-pending');
          closeAfter(Math.max(remaining, 3000));
        } else {
          scorerLine.remove();
          closeAfter(Math.max(remaining, 0));
        }
      });
  }

  const states = ['In corso', 'In programma', 'Concluse'];

  function eventState(row) {
    if (row.live || /^intervallo$/i.test(row.stage)) return 0;
    if (/^(finale|finita|terminata|dopo rigori|dopo supplementari|annullat|abbandonat|a tavolino|assegnat)/i.test(row.stage)) return 2;
    if (!row.time && !row.stage && /^\d+$/.test(row.homeScore) && /^\d+$/.test(row.awayScore)) return 2;
    return 1;
  }

  function groupEvents(events) {
    const groups = new Map();
    for (const row of events) {
      const state = eventState(row);
      const key = JSON.stringify([state, row.region, row.league]);
      if (!groups.has(key)) {
        groups.set(key, {key, state, region: row.region, league: row.league, events: [], index: groups.size});
      }
      groups.get(key).events.push(row);
    }
    const ordered = [...groups.values()].sort((a, b) => a.state - b.state);
    for (const group of ordered) {
      if (group.state !== 1) continue;
      const kickoff = row => row.time.match(/^\d{1,2}:\d{2}/)?.[0].padStart(5, '0') || '99:99';
      group.events.sort((a, b) => kickoff(a).localeCompare(kickoff(b)));
    }
    return ordered;
  }

  function arrange(groups) {
    const counts = states.map((_, state) => groups
      .filter(group => group.state === state)
      .reduce((sum, group) => sum + group.events.length, 0));
    const visibleStates = counts.filter(Boolean);
    const compact = visibleStates.length > 1 && visibleStates.every(count => count <= 7);
    const sections = [];
    for (const [state, count] of counts.entries()) {
      if (!count) continue;
      const matching = groups.filter(group => group.state === state);
      const columns = compact ? 1 : Math.max(1, Math.min(4, matching.length,
        Math.round(Math.sqrt((count + matching.length) / 8))));
      const lanes = Array.from({length: columns}, () => ({groups: [], weight: 0}));
      for (const group of [...matching].sort((a, b) => b.events.length - a.events.length)) {
        const lane = lanes.reduce((shortest, candidate) => candidate.weight < shortest.weight ? candidate : shortest);
        lane.groups.push(group);
        lane.weight += group.events.length + 1.2;
      }
      const weight = 1.15 + Math.max(...lanes.map(lane => lane.weight));
      sections.push({state, count, columns, lanes, weight});
    }
    const height = compact
      ? Math.max(...sections.map(section => section.weight))
      : sections.reduce((sum, section) => sum + section.weight, 0);
    const columns = compact ? sections.length : Math.max(1, ...sections.map(section => section.columns));
    const unit = Math.min(5.2, 45.7 / Math.max(1, height));
    const text = Math.min(2.15, unit * .61, 4.8 / columns);
    return {sections, compact, unit, text};
  }

  function splitPages(groups, count) {
    const events = groups.flatMap(group => group.events);
    const groupEnds = [];
    let end = 0;
    for (const group of groups) {
      end += group.events.length;
      groupEnds.push(end);
    }
    const liveCount = groups.filter(group => group.state === 0)
      .reduce((total, group) => total + group.events.length, 0);

    const pages = [];
    let start = 0;
    function pageThrough(stop) {
      const selection = groupEvents(events.slice(start, stop));
      if (start > 0 && !groupEnds.includes(start)) selection[0].continued = true;
      pages.push(arrange(selection));
      start = stop;
    }
    for (let remaining = count; remaining > 1; remaining--) {
      const target = (events.length - start) / remaining;
      const ideal = start + Math.round(target);
      const nearby = groupEnds.filter(boundary =>
        boundary > start && boundary <= events.length - remaining + 1
        && Math.abs(boundary - ideal) <= target * .2
      );
      const split = nearby.reduce((best, boundary) =>
        Math.abs(boundary - ideal) < Math.abs(best - ideal) ? boundary : best, nearby[0] ?? ideal);
      const dedicatedLive = start === 0 && count === 3 && liveCount >= target * .45
        && liveCount <= target && arrange(groups.filter(group => group.state === 0)).text >= 1.28;
      pageThrough(dedicatedLive ? liveCount : split);
    }
    pageThrough(events.length);
    return pages;
  }

  function render() {
    const groups = groupEvents(rows);
    let pages = [arrange(groups)];
    for (let count = 2; count <= Math.min(3, rows.length) && pages.some(page => page.text < 1.28); count++) {
      pages = splitPages(groups, count);
    }
    pageCount = pages.length;
    pageIndex = Math.min(pageIndex, pageCount - 1);
    if (pageCount > 1 && !rotation) {
      rotation = setInterval(() => {
        pageIndex = (pageIndex + 1) % pageCount;
        render();
        if (matches.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          matches.animate([{opacity: .45, transform: 'translateY(7px)'}, {opacity: 1, transform: 'translateY(0)'}], 250);
        }
      }, 40000);
    } else if (pageCount === 1 && rotation) {
      clearInterval(rotation);
      rotation = undefined;
    }
    const {sections, compact, unit, text} = pages[pageIndex];
    matches.dataset.compact = String(compact);
    matches.style.setProperty('--sections', sections.length || 1);
    matches.style.setProperty('--unit', unit + 'cqw');
    matches.style.setProperty('--text', text + 'cqw');

    const chunk = document.createDocumentFragment();
    for (const block of sections) {
      const category = make('section', 'event-state');
      category.dataset.state = String(block.state);
      const categoryHeading = make('h2', 'state-heading', states[block.state]);
      categoryHeading.append(make('span', 'state-count', String(block.count)));
      const grid = make('div', 'league-grid');
      grid.style.setProperty('--columns', block.columns);
      for (const lane of block.lanes) {
        const column = make('div', 'lane');
        for (const group of lane.groups.sort((a, b) => a.index - b.index)) {
          const section = make('section', 'competition');
          const heading = make('h3', 'league');
          heading.title = [group.region, group.league].filter(Boolean).join(' · ');
          const league = group.league + (group.continued ? ' · segue' : '');
          heading.append(make('span', 'league-name', league), make('span', 'region', group.region));
          section.append(heading);
          for (const row of group.events) section.append(eventCard(row));
          column.append(section);
        }
        grid.append(column);
      }
      category.append(categoryHeading, grid);
      chunk.append(category);
    }
    if (!rows.length) chunk.replaceChildren(make('p', 'empty', 'Nessun incontro presente nel DOM'));
    matches.replaceChildren(chunk);
    pageLabel.textContent = pageCount > 1 ? 'Pagina ' + (pageIndex + 1) + ' / ' + pageCount : '';
    const liveCount = groups.filter(group => group.state === 0)
      .reduce((total, group) => total + group.events.length, 0);
    summary.textContent = rows.length + ' incontri  ·  ' + liveCount + (readLive ? ' in corso' : ' in corso alla cattura');
  }

  const full = button('Schermo intero', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await (readLive ? root.host : document.documentElement).requestFullscreen();
    } catch {
      full.textContent = 'Usa F11';
    }
  });
  if (close) button('Chiudi', close);

  function refresh() {
    const current = readLive();
    if (current === null) {
      badge.textContent = 'FONTE NON DISPONIBILE';
      badge.dataset.live = false;
      updated.textContent = '· Ultimi dati conservati';
      return;
    }
    badge.textContent = 'DOM IN DIRETTA';
    badge.dataset.live = true;
    const encoded = JSON.stringify(current);
    if (encoded !== lastSnapshot) {
      goalQueue.push(...findGoals(rows, current));
      lastSnapshot = encoded;
      rows = current;
      lastChange = new Date().toLocaleTimeString('it-IT');
      render();
      showNextGoal();
    }
    updated.textContent = '· Ultima variazione rilevata ' + lastChange;
  }

  render();
  let refreshing;
  if (readLive) {
    refresh();
    refreshing = setInterval(refresh, 10000);
  } else {
    updated.textContent = '· Dati dell’allegato';
  }
  return () => {
    clearInterval(refreshing);
    clearInterval(rotation);
    clearTimeout(goalTimer);
    frame.remove();
  };
}
