// The big cards of the great moments: stars that land, numbers that run up, a badge for a new rank.
const STAR = '\u2605';
const plain = (text) => String(text).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const number = (n) => Math.round(n).toLocaleString('en');

export class MomentCard {
  constructor(parent) {
    this.root = document.createElement('section');
    this.root.className = 'moment hidden';
    parent.append(this.root);
  }

  show(html, look) {
    this.root.className = `moment ${look}`;
    this.root.innerHTML = html;
  }

  hide() {
    this.root.classList.add('hidden');
  }

  find(selector) {
    return this.root.querySelector(selector);
  }

  delivery({ item, who, thanks, goals, note, record }) {
    return `<div class="airmail sheet"><em>Delivered to ${plain(who)}</em><h2>${plain(item)}</h2>
      <div class="slots">${goals.map(() => `<b>${STAR}</b>`).join('')}</div>
      <ul>${goals.map((g) => `<li class="${g.won ? 'won' : ''}">${g.won ? '\u2713' : '\u2717'} ${plain(g.text)}</li>`).join('')}</ul>
      <dl><div><dt>Score</dt><dd class="score">0</dd></div><div><dt>Coins</dt><dd class="coins">0</dd></div><div class="fuel"><dt>Boost</dt><dd><i><b></b></i></dd></div></dl>
      <p class="late">${record ? `<strong>${plain(record)}</strong>` : ''}<q>${plain(thanks)}</q>${note ? `<small>${plain(note)}</small>` : ''}</p></div>${this.skip()}`;
  }

  skip() {
    return '<p class="skip"><kbd>E</kbd> go on</p>';
  }

  star(i, won) {
    this.root.querySelectorAll('.slots b')[i]?.classList.add(won ? 'won' : 'missed');
  }

  count({ score, coins, fuel }, share) {
    const write = (s, text) => {
      const e = this.find(s);
      if (e && e.textContent !== text) e.textContent = text;
    };
    write('.score', number(score * share));
    write('.coins', `+${number(coins * share)}`);
    const bar = this.find('.fuel b');
    if (bar) bar.style.width = `${(fuel.from + (fuel.to - fuel.from) * share) * 100}%`;
  }

  reveal() {
    this.find('.late')?.classList.add('on');
  }

  reward({ kind, title, text }) {
    const what = { paint: 'New paint', horn: 'New horn', trail: 'New boost trail', hat: 'New hat', gadget: 'New gadget' }[kind];
    return `<div class="sheet gift"><em>${what}</em><h2>${plain(title)}</h2><p>${plain(text)}</p><p><kbd>G</kbd> opens the garage any time</p></div>${this.skip()}`;
  }

  rank({ title, text, gift }) {
    return `<div class="sheet"><div class="badge"><i></i><b>${STAR}</b></div><em>Promoted to</em><h2>${plain(title)}</h2><p>${plain(text)}</p><p class="gift">${plain(gift)}</p></div>${this.skip()}`;
  }

  saved(line, record, title = 'Parcel saved!') {
    return `<h2>${plain(title)}</h2><p>${plain(line)}</p>${record ? `<strong>${plain(record)}</strong>` : ''}`;
  }

  region(name, news) {
    return `<div><h2>${plain(name)}</h2><p>${plain(news)}</p></div>${this.skip()}`;
  }
}
