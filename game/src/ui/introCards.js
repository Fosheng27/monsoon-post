// Three picture postcards before the first round: drive with style, beat the gang, relight the lights.
const sky = '<rect width="240" height="150" fill="#bfe3ea"/><circle cx="204" cy="28" r="13" fill="#ffd45e"/>';
const parcel = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-14" y="-12" width="28" height="24" rx="2" fill="#c79257"/><path d="M0-12v24M-14 0h28" stroke="#d8432f" stroke-width="4"/></g>`;

const van = (x, y, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt})"><path d="M-44-12h66l14 17v17h-80z" fill="#ee5a36"/><path d="M-42-30h52l14 20h-66z" fill="#fff1d2"/><path d="M-6-26h14l11 15h-25z" fill="#23445a"/><circle cx="-26" cy="23" r="10" fill="#222"/><circle cx="20" cy="23" r="10" fill="#222"/></g>`;
const gull = (x, y, coat, paint) => `<g transform="translate(${x} ${y})"><path d="M-20 12h38l6-26" fill="none" stroke="${paint}" stroke-width="8"/><circle cx="-18" cy="20" r="8" fill="#222"/><circle cx="20" cy="20" r="8" fill="#222"/><rect x="-16" y="-20" width="20" height="28" rx="6" fill="${coat}"/><circle cx="-4" cy="-32" r="14" fill="#fdfdf8"/><path d="M6-36l20 5-20 6z" fill="#ff9d2e"/><circle cx="2" cy="-41" r="5" fill="#fff" stroke="#1d2f45"/><circle cx="3" cy="-41" r="2" fill="#1d2f45"/></g>`;

const PICTURES = [
  `${sky}<path d="M0 118h240v32H0z" fill="#8fae62"/><path d="M0 124h240v18H0z" fill="#6b6b66"/><path d="M22 124l72-30v30z" fill="#ee5a36"/><path d="M40 116l12-5v13H40zM66 105l12-5v24H66z" fill="#fff1d2"/><path d="M34 74l-26 10M40 58L6 66M52 88l-20 10" stroke="#ff8a2e" stroke-width="6" stroke-linecap="round"/>${van(104, 58, -14)}<text x="196" y="98" text-anchor="middle" font-size="26" font-weight="700" fill="#d8432f">x3</text>`,
  `${sky}<path d="M0 92q60-26 120 0t120 0v58H0z" fill="#8fae62"/><path d="M0 124h240v18H0z" fill="#6b6b66"/>${van(56, 104)}${gull(150, 106, '#5b6f8c', '#7fd6c2')}${gull(210, 106, '#7a3f8c', '#9a88bd')}${parcel(128, 72, 0.7)}`,
  '<rect width="240" height="150" fill="#1b3560"/><path d="M128 40L0 6v52zM136 40l104-30v56z" fill="#ffe28a" opacity=".55"/><path d="M0 118q70-20 130-6t110 2v36H0z" fill="#2f5d4c"/><path d="M0 134q60-8 120 0t120 0v16H0z" fill="#2b6fa3"/><path d="M118 118l5-68h18l5 68z" fill="#fff4de"/><path d="M122 62h20l1 14h-22zM120 90h24l1 14h-26z" fill="#d9483b"/><rect x="122" y="34" width="20" height="16" fill="#ffd45e"/><path d="M118 34l14-14 14 14z" fill="#d9483b"/>',
];
const CAPTIONS = [['Drive with style', 'Jumps and drifts fill the boost'], ['Beat the Gull Gang', 'Ram them, or honk with H'], ['Relight the lighthouses', 'Every parcel earns lamp oil']];

export class IntroCards {
  constructor(parent) {
    this.root = document.createElement('section');
    this.root.className = 'intro hidden';
    parent.append(this.root);
    addEventListener('keydown', (e) => this.key(e));
  }

  /** Calls back with true to be taught the first round, false to be left alone. */
  open(onChoice) {
    this.onChoice = onChoice;
    this.openedAt = performance.now();
    this.root.innerHTML = `<h1>Light all 7 lighthouses before the monsoon</h1>
      <ol>${PICTURES.map((art, i) => `<li class="airmail"><svg viewBox="0 0 240 150" aria-hidden="true">${art}</svg><b>${i + 1}. ${CAPTIONS[i][0]}</b><span>${CAPTIONS[i][1]}</span></li>`).join('')}</ol>
      <nav><button data-teach="yes">Show me how <kbd>Enter</kbd></button><button class="plain" data-teach="">Skip the lesson <kbd>Esc</kbd></button></nav>`;
    this.root.querySelectorAll('button').forEach((b) => (b.onclick = () => this.choose(!!b.dataset.teach)));
    this.root.classList.remove('hidden');
  }

  choose(teach) {
    const { onChoice } = this;
    if (!onChoice) return;
    this.onChoice = null;
    this.root.classList.add('hidden');
    onChoice(teach);
  }

  key(e) {
    if (!this.onChoice || performance.now() - this.openedAt < 300) return;
    if (e.code === 'Escape') this.choose(false);
    else if (['Enter', 'KeyE', 'Space'].includes(e.code)) {
      e.preventDefault();
      this.choose(true);
    }
  }
}
