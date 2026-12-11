import { config } from './config.js';
import { WormTossGame } from './game.js';
import './style.css';

const byId = (id) => document.getElementById(id);
const menu = byId('menu');
const status = byId('status');
const charge = byId('charge');
const holdClock = byId('hold-clock');
const holdText = holdClock.querySelector('span');
const sound = byId('sound');
const rally = byId('rally');
const message = byId('message');
const settings = byId('settings');
const lab = byId('lab-panel');
byId('goal').textContent = config.scoreToWin;

function update(event, match) {
  const { ball, player, winner } = match;
  const mine = ball.heldBy === player;
  byId('player-score').textContent = match.playerScore;
  byId('cpu-score').textContent = match.cpuScore;
  rally.hidden = match.rally < 2;
  rally.textContent = 'Rally × ' + match.rally;
  message.textContent = '';
  status.hidden = event === 'point';
  if (event === 'point') {
    message.textContent = winner === player ? 'Your point!' : 'CPU point';
    message.className = winner === player ? 'won' : 'lost';
    if (match.over) {
      message.textContent = '';
      openMenu('result');
    }
  }
  if (event === 'serve') status.textContent = mine ? 'Your serve' : 'CPU serves';
  if (event === 'catch') status.textContent = mine ? 'Caught!' : 'Get ready';
  if (event === 'spill') status.textContent = 'Rolled off!';
  if (event === 'toss') status.textContent = ball.receiver === player ? 'Move to the gold ring' : 'In play';
  status.classList.toggle('incoming', ball.receiver === player);
}

function showCharge(match) {
  const remaining = match.holdRemaining;
  holdClock.hidden = remaining === null;
  if (remaining !== null) {
    holdClock.classList.toggle('urgent', match.holdUrgent);
    const time = (Math.ceil(remaining * 10) / 10).toFixed(1) + 's';
    if (time !== holdText.textContent) holdText.textContent = time;
  }
  if (charge.hidden && !match.charging) return;
  status.hidden = match.charging || !!match.winner;
  charge.hidden = !match.charging;
  if (match.charging) {
    const percent = Math.round(match.charge * 100);
    byId('power-bar').style.transform = 'scaleX(' + match.charge + ')';
    byId('power').textContent = match.holdUrgent ? 'Toss!' : percent === 100 ? 'Max!' : percent + '%';
  }
}

function toggleSound() {
  const { audio } = game;
  audio.setMuted(!audio.muted);
  if (!audio.muted) {
    audio.unlock();
    audio.ready();
  }
  const label = audio.muted ? 'Unmute sound' : 'Mute sound';
  sound.setAttribute('aria-pressed', audio.muted);
  sound.setAttribute('aria-label', label);
  sound.title = label + ' (M)';
  sound.blur();
}

function openMenu(view = 'pause') {
  if (menu.open) return;
  const match = game.match;
  game.setPaused(true);
  const finished = match.over;
  settings.hidden = byId('resume').hidden = finished;
  byId('result').hidden = !finished;
  lab.open = view === 'lab';
  byId('title').textContent = { pause: 'Paused', lab: 'Physics Lab', level: 'Difficulty' }[view];
  if (finished) {
    byId('title').textContent = match.winner === match.player ? 'You win!' : 'CPU wins';
    byId('result').textContent = match.playerScore + ' – ' + match.cpuScore + '   ·   Best rally ' + match.bestRally;
  }
  byId('restart').textContent = finished ? 'Play again' : 'New match';
  menu.showModal();
  byId(finished ? 'restart' : 'resume').focus({ preventScroll: true });
  menu.scrollTop = 0;
}

function resume() {
  menu.close();
  game.setPaused(false);
  document.activeElement.blur();
}

function restart() {
  game.match.reset();
  resume();
}

const game = new WormTossGame(byId('game-canvas'), {
  update, charge: showCharge, toggleSound, restart, pause: openMenu
});

sound.addEventListener('click', toggleSound);
byId('pause').addEventListener('click', () => openMenu());
byId('lab').addEventListener('click', () => openMenu('lab'));
byId('level').addEventListener('click', () => openMenu('level'));
byId('resume').addEventListener('click', resume);
byId('restart').addEventListener('click', restart);
menu.addEventListener('cancel', (event) => {
  event.preventDefault();
  if (!game.match.over) resume();
});
menu.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (game.match.over && event.key.toLowerCase() === 'r') restart();
  if (!game.match.over && event.key.toLowerCase() === 'p') {
    event.stopPropagation();
    resume();
  }
});

for (const radio of document.querySelectorAll('[name=difficulty]')) {
  radio.addEventListener('change', () => {
    game.match.config.difficulty = radio.value;
    byId('level-name').textContent = radio.parentElement.textContent;
  });
}

for (const slider of lab.querySelectorAll('input')) {
  function setValue(value) {
    slider.value = value;
    const match = game.match;
    if (slider.id === 'holdTime' && value !== match.config.holdTime && match.holdElapsed !== null) {
      match.holdElapsed = 0;
    }
    match.config[slider.id] = value;
    const label = slider.id === 'holdTime'
      ? (value ? value + ' s' : 'Off')
      : value.toFixed(slider.id === 'catchTolerance' ? 2 : 1);
    slider.previousElementSibling.value = label;
    slider.setAttribute('aria-valuetext', label);
  }
  slider.addEventListener('input', () => setValue(slider.valueAsNumber));
  const reset = () => setValue(config[slider.id]);
  byId('defaults').addEventListener('click', reset);
  reset();
}
