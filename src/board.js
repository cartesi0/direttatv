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
  const title = make('div', 'board-brand');
  const mode = make('div', 'mode');
  const badge = make('span', 'mark', readLive ? 'DOM IN DIRETTA' : 'ISTANTANEA STATICA');
  badge.dataset.live = Boolean(readLive);
  const updated = make('span');
  mode.append(badge, updated);
  title.append(make('h1', '', 'Risultati in diretta'), mode);
  const toolbar = make('div', 'tools');
  const matches = make('main', 'matches');
  const priorityPanel = make('section', 'events-panel priority-panel');
  const allPanel = make('section', 'events-panel all-panel');
  const priorityBody = make('div', 'panel-events');
  const allBody = make('div', 'panel-events');
  const priorityHeader = make('div', 'panel-header');
  const allHeader = make('div', 'panel-header');
  const pageLabel = make('span', 'page-label');
  const livePageLabel = make('span', 'page-label');
  priorityHeader.append(make('h2', '', 'Dirette in corso'), livePageLabel);
  allHeader.append(make('h2', '', 'In corso e concluse'), pageLabel);
  priorityPanel.append(priorityHeader, priorityBody);
  allPanel.append(allHeader, allBody);
  matches.append(priorityPanel, allPanel);
  const footer = make('footer');
  const summary = make('span');
  footer.append(summary);
  const goalNotice = make('aside', 'goal-notice');
  goalNotice.setAttribute('role', 'status');
  goalNotice.setAttribute('aria-live', 'polite');
  header.append(title, goalNotice, toolbar);
  layout.append(header, matches, footer);
  screen.append(layout);
  frame.append(screen);
  root.append(frame);

  let rows = snapshot;
  let pageIndex = 0;
  let pageCount = 1;
  let rotation;
  let livePageIndex = 0;
  let liveRotation;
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

  function assetUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && ['static.flashscore.com', 'static.diretta.it'].includes(url.hostname)
        ? url.href : '';
    } catch {
      return '';
    }
  }

  function team(info, side) {
    const box = make('div', 'team ' + side);
    const initials = info.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    const logo = make('div', 'logo');
    logo.setAttribute('aria-hidden', 'true');
    logo.append(make('span', '', initials));
    const logoUrl = assetUrl(info.logo);
    if (logoUrl) {
      const image = make('img');
      image.alt = '';
      image.addEventListener('error', () => { image.hidden = true; }, {once: true});
      image.src = logoUrl;
      logo.append(image);
    }
    const name = make('span', 'team-name', info.name);
    name.title = info.name;
    box.append(logo, name);
    return box;
  }

  function eventCard(row) {
    const match = make('article', 'match');
    match.dataset.live = eventState(row) === 0;
    match.dataset.eventId = row.id;
    const hasScore = [row.homeScore, row.awayScore].some(value => value && value !== '-');
    const score = make('div', 'score', hasScore ? (row.homeScore || '–') + ':' + (row.awayScore || '–') : '—');
    score.dataset.wide = String(score.textContent.length > 4);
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
    const detail = make('div', 'goal-detail', [row.league, row.stage].filter(Boolean).join(' · '));
    const fixture = make('div', 'goal-fixture');
    const home = team(row.home, 'home');
    const away = team(row.away, 'away');
    if (scoringSide === 'home') home.classList.add('scoring-team');
    if (scoringSide === 'away') away.classList.add('scoring-team');
    fixture.append(home, make('div', 'goal-score', row.homeScore + ' – ' + row.awayScore), away);
    const content = make('div', 'goal-content');
    content.append(fixture, detail);
    card.append(heading, content);
    goalNotice.append(card);
    const minimumEnd = Date.now() + 4000;
    function closeAfter(delay) {
      clearTimeout(goalTimer);
      goalTimer = setTimeout(() => {
        goalTimer = undefined;
        card.remove();
        showNextGoal();
      }, delay);
    }

    const lookup = Boolean(readLive && row.matchUrl && ['127.0.0.1', 'localhost'].includes(window.location.hostname));
    closeAfter(lookup ? 14500 : 4000);
    if (!lookup) return;
    const params = new URLSearchParams({id: row.id, home: row.homeScore, away: row.awayScore});
    fetch('/api/marcatore?' + params, {cache: 'no-store'})
      .then(response => response.ok ? response.json() : null)
      .catch(() => null)
      .then(scorer => {
        if (goalNotice.firstElementChild !== card) return;
        const remaining = minimumEnd - Date.now();
        if (scorer?.name) {
          detail.textContent = [scorer.name, scorer.minute, row.league].filter(Boolean).join(' · ');
          detail.classList.add('goal-scorer');
          closeAfter(Math.max(remaining, 3000));
        } else {
          closeAfter(Math.max(remaining, 0));
        }
      });
  }

  const priorityLimit = 20;
  const fixedLiveCount = 4;
  const pageLimit = 25;
  const panelCapacity = 43.2;

  function panelDimensions(panel) {
    const style = getComputedStyle(panel);
    return ['--event-row', '--league-heading', '--league-gap']
      .map(property => Number(style.getPropertyValue(property)));
  }

  const priorityDimensions = panelDimensions(priorityPanel);
  const allDimensions = panelDimensions(allPanel);
  const majorLeagues = new Map([
    ['INGHILTERRA', /^Premier League(?: - |$)/i], ['SPAGNA', /^LaLiga(?: - |$)/i],
    ['GERMANIA', /^Bundesliga(?: - |$)/i], ['FRANCIA', /^Ligue 1(?: - |$)/i]
  ]);

  function eventState(row) {
    if (row.live || /^intervallo$/i.test(row.stage)) return 0;
    if (/^(finale|finita|terminata|dopo rigori|dopo supplementari|abbandonat)/i.test(row.stage)) return 2;
    if (!row.time && !row.stage && /^\d+$/.test(row.homeScore) && /^\d+$/.test(row.awayScore)) return 2;
    return 1;
  }

  function priorityRank(row) {
    if (row.pinned) return 0;
    if (row.region === 'ITALIA' && /^Serie [AB](?: - |$)/i.test(row.league)) return 1;
    if (row.region === 'EUROPA' && /^(?:Champions League|Europa League|Conference League)(?:\s|$)/i.test(row.league)) return 1;
    return majorLeagues.get(row.region)?.test(row.league) ? 2 : 3;
  }

  function groupKey(row) {
    return JSON.stringify([eventState(row), row.region, row.league]);
  }

  function sortMatches(events) {
    const groups = new Map();
    for (const row of events) {
      const key = groupKey(row);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    return [...groups.values()]
      .sort((a, b) => eventState(a[0]) - eventState(b[0]))
      .flat();
  }

  function renderPanel(body, events, previous, emptyMessage) {
    const chunk = document.createDocumentFragment();
    let key = previous ? groupKey(previous) : null;
    let section;
    for (const row of events) {
      const current = groupKey(row);
      if (!section || current !== key) {
        section = make('section', 'competition');
        const heading = make('h3', 'league');
        heading.title = [row.region, row.league].filter(Boolean).join(' · ');
        const league = row.league + (!chunk.firstChild && current === key ? ' · segue' : '');
        const region = make('span', 'league-region');
        const flagUrl = assetUrl(row.flagUrl);
        if (flagUrl) {
          const flag = make('img', 'country-flag');
          flag.alt = '';
          flag.addEventListener('error', () => flag.remove(), {once: true});
          flag.src = flagUrl;
          region.append(flag);
        }
        region.append(make('span', 'region', row.region));
        heading.append(make('span', 'league-name', league), region);
        section.append(heading);
        chunk.append(section);
        key = current;
      }
      section.append(eventCard(row));
    }
    if (!events.length) chunk.append(make('p', 'empty', emptyMessage));
    body.textContent = '';
    body.appendChild(chunk);
  }

  function packMatches(events, limit, [rowHeight, headingHeight, gap], fixed = []) {
    const pages = [];
    const fixedGroups = new Set(fixed.map(groupKey));
    const fixedHeight = fixed.length * rowHeight
      + fixedGroups.size * headingHeight + Math.max(0, fixedGroups.size - 1) * gap;
    let groups = new Set(fixedGroups);
    let start = 0;
    let height = fixedHeight;
    for (const [index, row] of events.entries()) {
      const key = groupKey(row);
      const groupHeight = () => groups.has(key) ? 0 : headingHeight + (groups.size ? gap : 0);
      if (index > start && (fixed.length + index - start >= limit || height + rowHeight + groupHeight() > panelCapacity)) {
        pages.push({start, events: fixed.concat(events.slice(start, index))});
        start = index;
        groups = new Set(fixedGroups);
        height = fixedHeight;
      }
      height += rowHeight + groupHeight();
      groups.add(key);
    }
    if (events.length || fixed.length) pages.push({start, events: fixed.concat(events.slice(start))});
    return pages;
  }

  let livePages = [];
  let listedRows = [];
  let pages = [];
  function renderPage() {
    const page = pages[pageIndex];
    renderPanel(allBody, page?.events || [], page ? listedRows[page.start - 1] : null, 'Nessuna partita in corso o conclusa');
    pageLabel.textContent = 'Pagina ' + (pageIndex + 1) + ' / ' + pageCount;
  }

  function renderLivePage() {
    const page = livePages[livePageIndex];
    renderPanel(priorityBody, sortMatches(page?.events || []), null, 'Nessuna partita in corso');
    livePageLabel.hidden = livePages.length < 2;
    livePageLabel.textContent = 'Pagina ' + (livePageIndex + 1) + ' / ' + livePages.length;
  }

  function render() {
    const live = rows.filter(row => eventState(row) === 0);
    const priority = live.sort((a, b) => priorityRank(a) - priorityRank(b));
    const featured = priority.slice(0, fixedLiveCount);
    livePages = packMatches(sortMatches(priority.slice(fixedLiveCount)), priorityLimit, priorityDimensions, featured);
    livePageIndex = Math.min(livePageIndex, Math.max(0, livePages.length - 1));
    renderLivePage();
    if (livePages.length > 1 && !liveRotation) {
      liveRotation = setInterval(() => {
        livePageIndex = (livePageIndex + 1) % livePages.length;
        renderLivePage();
      }, 10000);
    } else if (livePages.length < 2 && liveRotation) {
      clearInterval(liveRotation);
      liveRotation = undefined;
    }
    listedRows = sortMatches(rows.filter(row => eventState(row) !== 1));
    pages = packMatches(listedRows, pageLimit, allDimensions);
    pageCount = Math.max(1, pages.length);
    pageIndex = Math.min(pageIndex, pageCount - 1);
    renderPage();

    if (pageCount > 1 && !rotation) {
      rotation = setInterval(() => {
        pageIndex = (pageIndex + 1) % pageCount;
        renderPage();
        if (allBody.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          allBody.animate([{opacity: .5, transform: 'translateY(6px)'}, {opacity: 1, transform: 'translateY(0)'}], 250);
        }
      }, 20000);
    } else if (pageCount === 1 && rotation) {
      clearInterval(rotation);
      rotation = undefined;
    }
    summary.textContent = listedRows.length + ' incontri  ·  ' + live.length + (readLive ? ' in corso' : ' in corso alla cattura');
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
    clearInterval(liveRotation);
    clearTimeout(goalTimer);
    frame.remove();
  };
}
