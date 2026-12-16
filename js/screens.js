import { CANDIES, CREATOR_GROUPS } from './catalog.js';
import { formatClock } from './sim.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function mountKey(mode) {
  if (mode === 'title' || mode === 'creator' || mode === 'results') return mode;
  if (mode === 'lobby' || mode === 'seating') return 'lobby';
  return 'match';
}

function soundButton(soundOn, onSound) {
  const button = el('button', 'sound', soundOn ? 'Sound on' : 'Sound off');
  button.type = 'button';
  button.setAttribute('aria-pressed', String(!!soundOn));
  button.addEventListener('click', onSound);
  return button;
}

function deck(seconds) {
  return seconds === 30
    ? 'Four stools. One bench. Thirty seconds of chewing.'
    : `Four stools. One bench. ${seconds} seconds of chewing.`;
}

export function mount(root, view, handlers) {
  root.replaceChildren();
  if (view.mode === 'title') mountTitle(root, view, handlers);
  else if (view.mode === 'creator') mountCreator(root, view, handlers);
  else if (view.mode === 'results') mountResults(root, view, handlers);
  else if (view.mode === 'lobby' || view.mode === 'seating') mountLobby(root, view, handlers);
  else mountMatch(root, view, handlers);
}

function mountTitle(root, view, handlers) {
  const screen = el('div', 'title-screen');
  const block = el('div', 'title-block');
  const plaque = el('div', 'plaque');
  const title = el('h1', null, 'Elf Candy Contest');
  plaque.append(
    el('p', 'eyebrow', 'Clove & Crumb bench'),
    title,
    el('p', 'deck', deck(Math.round(view.roundMs / 1000))),
  );
  if (view.best > 0) plaque.append(el('p', 'best', `Best at this bench: ${view.best}`));
  const actions = el('div', 'actions');
  const make = el('button', 'btn', 'Make your elf');
  make.id = 'make-elf';
  make.type = 'button';
  make.addEventListener('click', handlers.onMake);
  actions.append(make);
  if (view.hasSaved) {
    const sit = el('button', 'btn pine', 'Sit back down');
    sit.id = 'sit-down';
    sit.type = 'button';
    sit.addEventListener('click', handlers.onSit);
    actions.append(sit);
  }
  const how = el('button', 'btn gold small', 'How a bout works');
  how.id = 'how';
  how.type = 'button';
  how.addEventListener('click', () => openRules(Math.round(view.roundMs / 1000)));
  actions.append(how);
  block.append(plaque, actions);
  screen.append(block, soundButton(view.sound, handlers.onSound));
  root.append(screen);
}

function mountCreator(root, view, handlers) {
  const screen = el('div', 'creator');
  const portrait = el('div', 'portrait-wrap');
  const canvas = document.createElement('canvas');
  canvas.id = 'portrait';
  canvas.width = 480;
  canvas.height = 640;
  const nameLabel = el('label', 'name-row');
  nameLabel.append(el('span', null, 'Name'));
  const input = document.createElement('input');
  input.id = 'elf-name';
  input.maxLength = 18;
  input.placeholder = 'Crumb';
  input.autocomplete = 'nickname';
  input.spellcheck = false;
  input.value = view.name && view.name !== 'Crumb' ? view.name : view.name || '';
  input.addEventListener('input', () => handlers.onName(input.value));
  nameLabel.append(input);
  portrait.append(canvas, nameLabel);

  const panel = el('div', 'panel');
  const head = el('div', 'clipboard-head');
  head.append(el('span', 'hole'), el('span', 'hole'), el('h2', 'display', 'Sculpt your elf'));
  panel.append(head);

  for (const group of CREATOR_GROUPS) {
    const box = el('fieldset', 'group');
    box.append(el('legend', null, group.label));
    const wrap = el('div', group.kind === 'color' ? 'swatches' : 'chips');
    for (const option of group.options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = group.kind === 'color' ? 'swatch' : 'chip';
      button.dataset.part = group.key;
      button.dataset.id = option.id;
      button.setAttribute('aria-pressed', String(view.look[group.key] === option.id));
      button.setAttribute('aria-label', `${group.label}: ${option.label}`);
      button.title = option.label;
      if (group.kind === 'color') {
        button.style.background = option.color;
      } else {
        button.textContent = option.label;
      }
      button.addEventListener('click', () => {
        handlers.onLook(group.key, option.id);
        wrap.querySelectorAll('button').forEach((other) => {
          other.setAttribute('aria-pressed', String(other === button));
        });
      });
      wrap.append(button);
    }
    box.append(wrap);
    panel.append(box);
  }

  const row = el('div', 'actions');
  const muddle = el('button', 'btn gold small', 'Muddle the clay');
  muddle.type = 'button';
  muddle.addEventListener('click', () => {
    const look = handlers.onRandom();
    panel.querySelectorAll('[data-part]').forEach((node) => {
      node.setAttribute('aria-pressed', String(node.dataset.id === look[node.dataset.part]));
    });
  });
  const done = el('button', 'btn', 'Take this seat');
  done.id = 'take-seat';
  done.type = 'button';
  done.addEventListener('click', () => handlers.onDone(input.value));
  const back = el('button', 'btn small pine', 'Back');
  back.type = 'button';
  back.addEventListener('click', handlers.onBack);
  row.append(muddle, done, back);
  panel.append(row);
  screen.append(portrait, panel, soundButton(view.sound, handlers.onSound));
  root.append(screen);
}

function mountLobby(root, view, handlers) {
  const screen = el('div', 'lobby');
  const block = el('div', 'title-block');
  const plaque = el('div', 'plaque');
  const timer = el('p', 'timer', formatClock(view.msLeft || 60000));
  timer.id = 'timer';
  const status = el('p', 'status', 'Empty stools become rivals when the minute ends.');
  status.id = 'status';
  plaque.append(el('p', 'eyebrow', 'Clove & Crumb'), timer, status);
  if (view.best > 0) plaque.append(el('p', 'best', `Best at this bench: ${view.best}`));
  const skip = el('button', 'btn gold', 'Skip the wait');
  skip.id = 'skip-wait';
  skip.type = 'button';
  skip.addEventListener('click', handlers.onSkip);
  const hint = el('p', 'hint', 'Or press S');
  const edit = el('button', 'btn small pine', 'Resculpt');
  edit.type = 'button';
  edit.addEventListener('click', handlers.onResculpt);
  block.append(plaque, el('div', 'actions', ''), );
  block.querySelector('.actions').append(skip, edit);
  block.append(hint);
  screen.append(block, soundButton(view.sound, handlers.onSound));
  root.append(screen);
}

function mountMatch(root, view, handlers) {
  const screen = el('div', 'match');
  const hud = el('div', 'hud');
  hud.append(stat('Time', formatClock(view.msLeft ?? view.roundMs), 'timer'), stat('You', '0', 'score', 'your-score'), stat('Best rival', '0', 'score', 'rival-score'));
  const banner = el('p', 'banner', view.banner || '');
  banner.id = 'banner';
  banner.hidden = !view.banner;

  const controls = el('div', 'controls');
  const jar = el('div', 'jar');
  jar.id = 'jar';
  jar.setAttribute('role', 'meter');
  jar.setAttribute('aria-valuemin', '0');
  jar.setAttribute('aria-valuemax', '100');
  jar.setAttribute('aria-valuenow', '0');
  jar.setAttribute('aria-label', 'Stomach');
  const fill = el('div', 'jar-fill');
  fill.id = 'jar-fill';
  jar.append(fill);
  const copy = el('div', 'plate-copy');
  const candyName = el('p', 'candy-name', 'Plate');
  candyName.id = 'candy-name';
  const candyMeta = el('p', 'candy-meta', '');
  candyMeta.id = 'candy-meta';
  copy.append(candyName, candyMeta);
  const bite = el('button', 'btn bite', 'Bite');
  bite.id = 'bite';
  bite.type = 'button';
  bite.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    handlers.onEat();
  });
  const pass = el('button', 'btn pine pass', 'Pass');
  pass.id = 'pass';
  pass.type = 'button';
  pass.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    handlers.onPass();
  });
  const hint = el('p', 'hint', 'Space bites. P passes.');
  controls.append(jar, copy, bite, pass, hint);
  if (view.dev) {
    const end = el('button', 'btn gold small', 'End bout');
    end.id = 'end-bout';
    end.type = 'button';
    end.addEventListener('click', handlers.onEnd);
    controls.append(end);
  }
  screen.append(hud, banner, controls, soundButton(view.sound, handlers.onSound));
  root.append(screen);
}

function stat(label, value, className, id) {
  const wrap = el('div', 'stat');
  wrap.append(el('p', 'eyebrow', label));
  const number = el('p', className, value);
  if (id) number.id = id;
  else number.id = 'timer';
  wrap.append(number);
  return wrap;
}

function mountResults(root, view, handlers) {
  const screen = el('div', 'results');
  const card = el('div', 'ranking-card');
  card.append(el('h2', 'winner', headline(view)));
  if (view.newBest) card.append(el('p', 'new-best', 'New best at this bench.'));
  card.append(el('p', 'deck', 'The crumbs have settled.'));
  const list = document.createElement('ol');
  list.className = 'ranking';
  view.ranked.forEach((row, index) => {
    const item = el('li', row.index === view.youSeat ? 'me' : '');
    item.append(
      el('span', 'place', ['1st', '2nd', '3rd', '4th'][index] || `${index + 1}th`),
      el('span', 'who', row.name),
      el('b', null, String(row.score)),
      el('small', null, `${row.bites} bites · ${row.stuns} ${row.stuns === 1 ? 'burp' : 'burps'}`),
    );
    list.append(item);
  });
  const actions = el('div', 'actions');
  const again = el('button', 'btn', 'Same elf, new bout');
  again.id = 'again';
  again.type = 'button';
  again.addEventListener('click', handlers.onAgain);
  const edit = el('button', 'btn pine', 'Resculpt');
  edit.type = 'button';
  edit.addEventListener('click', handlers.onResculpt);
  actions.append(again, edit);
  card.append(list, actions);
  screen.append(card, soundButton(view.sound, handlers.onSound));
  root.append(screen);
}

function headline(view) {
  const top = view.ranked[0];
  const tied = view.ranked.filter((row) => row.score === top.score);
  if (tied.length > 1) return 'The bench calls it a tie';
  if (top.index === view.youSeat) return 'You take the bench';
  return `${top.name} takes the bench`;
}

export function sync(view) {
  const sound = document.querySelector('#screen .sound');
  if (sound) {
    sound.textContent = view.sound ? 'Sound on' : 'Sound off';
    sound.setAttribute('aria-pressed', String(!!view.sound));
  }
  const timer = document.getElementById('timer');
  if (timer) {
    if (view.mode === 'seating') timer.textContent = 'Filling';
    else if (view.mode === 'intro') timer.textContent = 'Ready';
    else timer.textContent = formatClock(view.msLeft || 0);
    timer.classList.toggle('urgent', view.mode === 'match' && view.msLeft <= 5000);
  }
  const status = document.getElementById('status');
  if (status) {
    status.textContent = view.mode === 'seating'
      ? 'Rivals are taking the empty stools.'
      : 'Empty stools become rivals when the minute ends.';
  }
  const skip = document.getElementById('skip-wait');
  if (skip) skip.textContent = view.mode === 'lobby' ? 'Skip the wait' : 'Start the bout';

  if (!view.seats || view.youSeat == null || !view.seats[view.youSeat]) return;
  const you = view.seats[view.youSeat];
  const yours = document.getElementById('your-score');
  if (yours) yours.textContent = String(you.score);
  const rival = document.getElementById('rival-score');
  if (rival) {
    const best = view.seats.reduce((max, seat, index) => {
      if (!seat || index === view.youSeat) return max;
      return Math.max(max, seat.score);
    }, 0);
    rival.textContent = String(best);
  }
  const jar = document.getElementById('jar');
  const fill = document.getElementById('jar-fill');
  if (jar && fill) {
    const shown = Math.round(you.fullness / 2) * 2;
    fill.style.height = `${shown}%`;
    jar.setAttribute('aria-valuenow', String(Math.round(you.fullness)));
    jar.classList.toggle('is-hot', you.stunned || you.fullness >= 78);
    jar.classList.toggle('is-easy', !you.stunned && you.fullness < 42);
  }
  const candyName = document.getElementById('candy-name');
  const candyMeta = document.getElementById('candy-meta');
  if (candyName && candyMeta) {
    if (you.stunned) {
      candyName.textContent = 'Burping';
      candyMeta.textContent = 'The bite did not count.';
    } else if (you.candy) {
      candyName.textContent = you.candy.name;
      candyMeta.textContent = `${you.candy.points} pts · ${you.candy.heft}`;
    }
  }
  const bite = document.getElementById('bite');
  if (bite) {
    bite.textContent = you.stunned ? 'Burping' : 'Bite';
    bite.classList.toggle('is-stun', !!you.stunned);
  }
  const banner = document.getElementById('banner');
  if (banner) {
    banner.hidden = !view.banner;
    banner.textContent = view.banner || '';
  }
}

function openRules(seconds) {
  const dialog = document.createElement('dialog');
  dialog.className = 'rules';
  dialog.append(
    el('p', 'eyebrow', 'House rules'),
    el('h2', 'display', 'How a bout works'),
    el('p', null, `The bout lasts ${seconds} seconds. Bite the candy on your plate.`),
    el('p', null, 'Each bite fills your stomach. It digests when you pause. Fill it to the top and you burp: that bite does not count, and you freeze.'),
    el('p', null, 'Pass a candy that will not fit. Passing takes a moment.'),
    el('p', null, 'Four stools. Empty ones are filled by rivals when the lobby minute ends. Most points take the bench.'),
  );
  const list = document.createElement('ul');
  for (const candy of CANDIES) {
    list.append(el('li', null, `${candy.name} — ${candy.points} pts, ${candy.heft}`));
  }
  const close = el('button', 'btn', 'Back to the bench');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  dialog.append(list, close);
  document.body.append(dialog);
  dialog.showModal();
}
