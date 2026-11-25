({home, away}) => {
  const clean = node => (node?.textContent || '').replace(/\s+/g, ' ').trim();
  const candidates = new Map();
  for (const incident of document.querySelectorAll('.smv__incident')) {
    const score = clean(incident.querySelector('.smv__incidentHomeScore, .smv__incidentAwayScore'));
    const numbers = score.match(/^(\d+)\s*[-–:]\s*(\d+)$/);
    if (!numbers || Number(numbers[1]) !== home || Number(numbers[2]) !== away) continue;
    const icon = incident.querySelector('.smv__incidentIcon [data-testid]');
    const testId = icon?.getAttribute('data-testid') || '';
    if (!/(goal|penalty)/i.test(testId) || /(miss|cancel|disallow|var|shootout)/i.test(testId)) continue;
    const name = clean(incident.querySelector('.smv__playerName'));
    if (!name) continue;
    const minute = clean(incident.querySelector('.smv__timeBox')).replace(/'/g, '′');
    candidates.set(JSON.stringify([name, minute]), {name, minute});
  }
  return candidates.size === 1 ? candidates.values().next().value : null;
}
