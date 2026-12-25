// The little board under a lamp trial: what to do, which keys, how it is going.
const plain = (text) => String(text).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export class TrialPanel {
  constructor(parent) {
    this.root = document.createElement('section');
    this.root.className = 'trial hidden';
    parent.append(this.root);
  }

  open(trial, place) {
    this.root.className = 'trial';
    this.root.innerHTML = `<h2>${plain(trial.title)}<small>${plain(place)}</small></h2><strong class="call"></strong>
      <div class="board"><p>${plain(trial.rule)}</p><div class="keys">${trial.keys.map(([k, what]) => `${k ? k.split(' ').map((x) => `<kbd>${plain(x)}</kbd>`).join('') : ''} ${plain(what)}`).join('&nbsp;&nbsp;')}</div>
      <div class="gauge"><span>${plain(trial.meter)}</span><i><u></u></i></div><div class="foot"></div></div>`;
    this.said = '';
    this.foot('Press any key to begin');
  }

  close() {
    this.root.classList.add('hidden');
  }

  foot(text) {
    const box = this.root.querySelector('.foot');
    if (box.textContent !== text) box.textContent = text;
  }

  /** The big word in the middle. */
  say(text, tone = '') {
    this.said = text;
    const call = this.root.querySelector('.call');
    call.className = `call ${tone}`;
    call.textContent = text;
  }

  flash(text) {
    this.say(text, 'bad');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.said === text && this.say(''), 1100);
  }

  offerSkip() {
    this.say('');
    this.root.classList.add('playing');
    this.foot('E  try again      X  light the lamp anyway');
    this.root.querySelector('.foot').classList.add('ask');
  }

  update(trial, phase) {
    this.root.classList.toggle('playing', phase !== 'ready');
    this.root.classList.toggle('low', !!trial.low && phase === 'play');
    const bar = this.root.querySelector('u');
    bar.style.width = `${Math.round(Math.min(1, Math.max(0, trial.share)) * 100)}%`;
    if (phase !== 'play') return;
    this.root.querySelector('.foot').classList.remove('ask');
    this.foot('Esc  leave');
    const call = this.root.querySelector('.call');
    if (this.said || call.textContent === trial.hint) return;
    call.className = 'call cue';
    call.textContent = trial.hint;
  }
}
