// Conversations, shop lists and the closing letter. Keys 1 to 9 choose, Esc leaves, or says the only thing there is to say.
export class DialogBox {
  constructor(parent, game) {
    this.game = game;
    this.root = document.createElement('section');
    this.root.className = 'dialog airmail hidden';
    this.root.innerHTML = '<header><b></b><em></em></header><p class="said"></p><p class="stars"></p><p class="reward"></p><ol></ol>';
    parent.append(this.root);
    this.ending = document.createElement('section');
    this.ending.className = 'ending hidden';
    parent.append(this.ending);
    this.isOpen = false;
    this.openedAt = 0;
    addEventListener('keydown', (e) => this.key(e));
  }

  open({ speaker, role = '', text, reward = '', stars = null, choices }) {
    this.isOpen = true;
    this.openedAt = performance.now();
    this.choices = choices;
    this.game.input.release();
    const find = (s) => this.root.querySelector(s);
    find('b').textContent = speaker;
    find('em').textContent = role;
    find('.said').textContent = text;
    find('.reward').textContent = reward;
    find('.stars').innerHTML = stars ? `<b>${'\u2605'.repeat(stars.stars)}<i>${'\u2605'.repeat(3 - stars.stars)}</i></b>${['speed', 'care', 'style'].map((k) => `<span class="${stars[k] ? 'won' : ''}">${stars[k] ? '\u2713' : '\u2717'} ${k}</span>`).join('')}<em>${stars.next}</em>` : '';
    find('ol').replaceChildren(...choices.map((c, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<kbd>${i + 1}</kbd><div><b></b><em></em><span></span></div>`;
      li.querySelector('b').textContent = c.label;
      li.querySelector('em').textContent = c.star ? `\u2605 ${c.star}` : '';
      li.querySelector('span').textContent = c.note ?? '';
      li.classList.toggle('disabled', !!c.disabled);
      li.onclick = () => this.choose(i);
      return li;
    }));
    this.root.classList.remove('hidden');
  }

  choose(i) {
    const c = this.choices?.[i];
    if (!c || c.disabled || !this.isOpen) return;
    this.close();
    c.pick();
  }

  /** The key that closed the talk must not also start the next one. */
  close() {
    this.game.input.pressed.clear();
    this.isOpen = false;
    this.root.classList.add('hidden');
    this.game.input.grab();
  }

  key(e) {
    if (!this.isOpen || e.repeat || performance.now() - this.openedAt < 220) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (digit) this.choose(Number(digit[1]) - 1);
    else if ((e.code === 'KeyE' || e.code === 'Enter') && this.choices.length === 1) this.choose(0);
    else if (e.code === 'Escape' && this.choices.length === 1) this.choose(0);
    else if (e.code === 'Escape') this.close();
  }

  openEnding({ title, text, stats, close }) {
    this.isOpen = true;
    this.choices = [];
    this.openedAt = performance.now();
    this.game.input.release();
    this.ending.innerHTML = `<article class="airmail"><em>Pelita Isles Postal Service</em><h1></h1><p></p><dl>${stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><button>Keep wandering</button></article>`;
    this.ending.querySelector('h1').textContent = title;
    this.ending.querySelector('p').textContent = text;
    this.ending.classList.remove('hidden');
    this.ending.querySelector('button').onclick = () => {
      this.isOpen = false;
      this.ending.classList.add('hidden');
      this.game.input.grab();
      close();
    };
  }
}
