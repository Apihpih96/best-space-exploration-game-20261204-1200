// The DOM instruments above the canvas: fuel and hull bars, the data and relay counters,
// the day and Aster's light, the waypoint readout, the survey log, context prompts and the
// storm banner. Every element updates only when its value changes.

import { SHIP, SCAN, SITES, DAYS } from './config.js';
import { dist } from './vec.js';

const els = {};

/** Cache the HUD's elements once; returns the map the sync functions read. */
export function bindHud() {
  for (const id of ['hud', 'fuel-fill', 'fuel-num', 'hull-fill', 'hull-num', 'data-num', 'relay-pips', 'day-num', 'star-num', 'sites-num', 'waypoint-label', 'waypoint-hint', 'log-list', 'prompt', 'storm-banner', 'map-hint', 'title-screen', 'end-screen', 'end-title', 'end-sub', 'end-tally', 'status']) {
    els[id] = document.getElementById(id);
  }
  els.pips = [];
  for (let i = 0; i < SITES.relays; i++) {
    const pip = document.createElement('span');
    pip.className = 'pip';
    els['relay-pips'].appendChild(pip);
    els.pips.push(pip);
  }
  els.cache = {};
  return els;
}

/** One line in the survey log, newest on top, kept to seven. */
export function pushLog(game, text, cls = '') {
  game.log.unshift({ day: game.day, text, cls });
  if (game.log.length > 7) game.log.pop();
  renderLog(game);
}

function renderLog(game) {
  els['log-list'].innerHTML = game.log
    .map((e) => `<li class="${e.cls}"><span class="t">D${e.day}</span>${escapeHtml(e.text)}</li>`)
    .join('');
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Per-frame HUD sync: bars, counters, waypoint, prompt, banner. Cheap on unchanged values. */
export function syncHud(game) {
  setBar('fuel', game.ship.fuel, SHIP.maxFuel, game.ship.fuel / SHIP.maxFuel < 0.25);
  setBar('hull', game.ship.hull, SHIP.maxHull, game.ship.hull / SHIP.maxHull < 0.3);

  setText('data-num', `${game.data}`);
  setText('day-num', `${Math.min(game.day, DAYS.count)}/${DAYS.count}`);
  const starPct = Math.round((1 - game.starDim) * 100);
  const starEl = els['star-num'];
  if (starEl.textContent !== `${starPct}%`) {
    starEl.textContent = `${starPct}%`;
    starEl.classList.toggle('dying', starPct < 45);
  }
  setText('sites-num', `${game.scannedCount}/${game.sitesTotal}`);

  els.pips.forEach((pip, i) => pip.classList.toggle('up', game.relaysUp > i));

  // Waypoint readout: name and range, or the hint to open the chart.
  const w = game.waypoint;
  if (w) {
    const d = Math.round(dist(game.ship.x, game.ship.y, w.x, w.y));
    setText('waypoint-label', `COURSE — ${w.name ?? 'MARK'} · ${d}u`);
    setText('waypoint-hint', w.kind === 'star' && game.gateOpen ? 'the gate stands open at Aster' : 'M — chart · click to re-plot');
  } else {
    setText('waypoint-label', 'NO WAYPOINT');
    setText('waypoint-hint', 'M — system map, click to set a course');
  }

  syncPrompt(game);
  syncBanner(game);
  els['map-hint'].hidden = !game.mapOpen;
  els['title-screen'].hidden = game.phase !== 'title';
  els['end-screen'].hidden = game.phase !== 'end';
}

function setBar(kind, value, max, low) {
  const fill = els[`${kind}-fill`];
  const num = els[`${kind}-num`];
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const width = `${pct.toFixed(1)}%`;
  if (fill.dataset.w !== width) {
    fill.style.width = width;
    fill.dataset.w = width;
  }
  fill.classList.toggle('low', low);
  const text = `${Math.ceil(value)}`;
  if (num.textContent !== text) num.textContent = text;
}

function setText(id, text) {
  if (els[id].textContent !== text) els[id].textContent = text;
}

/** The context line above the bottom edge: scan holds, skimming, the gate, contacts. */
function syncPrompt(game) {
  const p = els.prompt;
  let html = '';
  let cls = '';
  if (game.phase === 'play' && game.ship.scooping !== null) {
    const planet = game.world.planets.find((pl) => pl.id === game.ship.scooping);
    html = `SKIMMING ${planet.name.toUpperCase()} — FUEL ↑ HULL ↓`;
    cls = 'scoop';
  } else if (game.scanTarget) {
    const s = game.scanTarget;
    if (s.kind === 'relay') {
      html = s.up ? '' : `HOLD <span class="key">SPACE</span> — RAISE ${s.name.toUpperCase()} (${Math.round(s.progress * 100)}%)`;
    } else if (s.progress > 0) {
      html = `SCANNING ${s.name.toUpperCase()} — ${Math.round(s.progress * 100)}%`;
    } else {
      html = `HOLD <span class="key">SPACE</span> — SCAN ${s.name.toUpperCase()}`;
    }
  } else if (game.gateOpen && game.phase === 'play') {
    const d = dist(game.ship.x, game.ship.y, game.world.star.x, game.world.star.y);
    if (d < 2200) {
      html = `JUMP GATE OPEN — DIVE TO ASTER (${Math.round(d)}u)`;
      cls = 'gate';
    }
  }
  if (p.innerHTML !== html) p.innerHTML = html;
  p.className = cls;
}

/** The storm banner: gold while the front telegraphs, red while it burns. */
function syncBanner(game) {
  const b = els['storm-banner'];
  let text = '';
  let warn = false;
  if (game.stormWarning) {
    text = `STORMFRONT LEAVING ASTER — ${Math.ceil(game.stormWarnIn)}s`;
    warn = true;
  } else if (game.stormActive) {
    text = 'STORMFRONT — SHELTER BEHIND A PLANET OR BURN';
  }
  if (b.textContent !== text) b.textContent = text;
  b.hidden = text === '';
  b.classList.toggle('warn', warn);
}

/** The end screen: verdict line and the run's tally. */
export function showEnd(game, outcome) {
  const verdicts = {
    home: ['THE LARK IS HOME', 'the gate took her, and the survey is complete'],
    hull: ['THE LARK IS LOST', 'her hull gave out in the Selene Drift'],
    adrift: ['THE LARK IS LOST', 'dry of fuel, adrift where no one will look'],
    aster: ['THE LARK IS LOST', 'Aster went dark, and took the Drift with her'],
  };
  const [title, sub] = verdicts[outcome] ?? verdicts.hull;
  els['end-title'].textContent = title;
  els['end-sub'].textContent = sub;
  const stars = game.relaysUp === SITES.relays ? 'gold' : '';
  els['end-tally'].innerHTML = [
    `<div>data banked <span class="good">${game.data}</span></div>`,
    `<div>relays standing <span class="${stars}">${game.relaysUp} / ${SITES.relays}</span></div>`,
    `<div>sites surveyed <span class="good">${game.scannedCount} / ${game.sitesTotal}</span></div>`,
    `<div>days survived <span class="gold">${game.day}</span></div>`,
  ].join('');
  els['end-screen'].hidden = false;
  els['status'].textContent = `${title}. ${sub}.`;
}
