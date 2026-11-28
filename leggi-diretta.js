(openClosed = false) => {
  if (location.protocol !== 'https:' || !['www.diretta.it', 'diretta.it'].includes(location.hostname) || location.pathname !== '/') return null;
  const section = document.querySelector('[data-analytics-context="tab-all-matches"] .event')
    || document.querySelector('.event:has([data-event-row="true"])');
  if (!section) return null;
  if (openClosed) {
    const buttons = section.querySelectorAll('.headerLeague__wrapper button[data-testid="wcl-accordionButton"][aria-expanded="false"]');
    for (const button of buttons) {
      if (button.isConnected && !button.disabled && button.getAttribute('aria-expanded') === 'false') {
        button.click();
      }
    }
    return buttons.length;
  }
  const clean = value => (value || '').replace(/\s+/g, ' ').trim();
  const label = (node, selector) => clean(node.querySelector(selector)?.textContent);
  function participant(row, side) {
    const node = row.querySelector('.event__' + side + 'Participant');
    if (!node) return {name: '', logo: ''};
    const image = node.querySelector('[data-testid="wcl-participantLogo"]');
    return {
      name: label(node, '[class*="wcl-name_"]') || clean(image?.alt) || clean(node.textContent),
      logo: image?.currentSrc || image?.src || ''
    };
  }
  const flagsByClass = new Map();
  function leagueFlag(header) {
    const flag = header.querySelector('.headerLeague__flag');
    if (!flag) return '';
    const style = flag.className;
    if (!flagsByClass.has(style)) {
      const image = getComputedStyle(flag, '::before').backgroundImage;
      flagsByClass.set(style, image.match(/^url\("([^"]+)"\)$/)?.[1] || '');
    }
    return flagsByClass.get(style);
  }

  let league = '';
  let region = '';
  let flagUrl = '';
  let pinned = false;
  const rows = new Map();
  for (const node of section.querySelectorAll('.headerLeague__wrapper, [data-event-row="true"]')) {
    if (node.matches('.headerLeague__wrapper')) {
      league = label(node, '.headerLeague__title-text');
      region = label(node, '.headerLeague__category-text');
      flagUrl = leagueFlag(node);
      pinned = node.matches('[data-pinned="true"]') || Boolean(node.querySelector('[data-pinned="true"]'));
      continue;
    }
    const home = participant(node, 'home');
    const away = participant(node, 'away');
    if (!home.name || !away.name) continue;
    const stage = label(node, '.event__stage');
    const id = node.id || [region, league, home.name, away.name].join('|');
    rows.set(id, {
      id, league: league || 'Campionato', region, flagUrl, home, away, pinned,
      matchUrl: node.querySelector('a.eventRowLink, a[href*="/partita/calcio/"][href*="mid="]')?.href || '',
      homeScore: label(node, '.event__score--home'),
      awayScore: label(node, '.event__score--away'),
      time: label(node, '.event__time'),
      stage: /^\d+(?:\+\d+)?$/.test(stage) ? stage + '′' : stage,
      live: node.classList.contains('event__match--live')
    });
  }
  return [...rows.values()];
}



