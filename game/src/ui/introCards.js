// Three picture postcards before the first round: take a parcel, deliver it for lamp oil, relight the lights.
const sky = '<rect width="240" height="150" fill="#bfe3ea"/><circle cx="204" cy="28" r="13" fill="#ffd45e"/>';
const courier = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-7 0v24M7 0v24" stroke="#2b5a7c" stroke-width="8"/><rect x="-13" y="-26" width="26" height="31" rx="7" fill="#f4b52e"/><circle cy="-37" r="11" fill="#c98a5e"/><path d="M-12-41a12 10 0 0 1 24 0z" fill="#2f6fa3"/></g>`;
const parcel = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-14" y="-12" width="28" height="24" rx="2" fill="#c79257"/><path d="M0-12v24M-14 0h28" stroke="#d8432f" stroke-width="4"/></g>`;
const oilCan = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-13 14v-22h20v22zM7-4l16-11" fill="#ffd45e" stroke="#1d2f45" stroke-width="3"/><path d="M-3 9c-6 0-6-6 0-13 6 7 6 13 0 13z" fill="#d8432f"/></g>`;

const PICTURES = [
  `${sky}<path d="M0 118h240v32H0z" fill="#8fae62"/><path d="M118 52h104v68H118z" fill="#fff1d2"/><path d="M108 56l62-34 62 34z" fill="#ee5a36"/><rect x="133" y="68" width="74" height="16" fill="#23446b"/><text x="170" y="81" text-anchor="middle" font-size="12" font-weight="700" fill="#fff6e4">POST</text><rect x="152" y="90" width="36" height="30" fill="#8c4b32"/>${courier(48, 104)}${parcel(86, 92)}`,
  `${sky}<path d="M0 92q60-26 120 0t120 0v58H0z" fill="#8fae62"/><path d="M0 128h240v22H0z" fill="#6b6b66"/><path d="M8 139h34M62 139h34M116 139h34M170 139h34" stroke="#2f9bff" stroke-width="5"/><path d="M22 88h66l12 20v20H14V96z" fill="#ee5a36"/><path d="M22 84h64l9 18H18z" fill="#fff1d2"/><path d="M68 88h14l7 13H68z" fill="#23445a"/><circle cx="34" cy="129" r="10" fill="#222"/><circle cx="82" cy="129" r="10" fill="#222"/>${parcel(44, 74, 0.9)}<path d="M116 98h30m-9-8l9 8-9 8" fill="none" stroke="#1d2f45" stroke-width="5"/>${oilCan(188, 96)}`,
  '<rect width="240" height="150" fill="#1b3560"/><path d="M128 40L0 6v52zM136 40l104-30v56z" fill="#ffe28a" opacity=".55"/><path d="M0 118q70-20 130-6t110 2v36H0z" fill="#2f5d4c"/><path d="M0 134q60-8 120 0t120 0v16H0z" fill="#2b6fa3"/><path d="M118 118l5-68h18l5 68z" fill="#fff4de"/><path d="M122 62h20l1 14h-22zM120 90h24l1 14h-26z" fill="#d9483b"/><rect x="122" y="34" width="20" height="16" fill="#ffd45e"/><path d="M118 34l14-14 14 14z" fill="#d9483b"/>',
];
const CAPTIONS = [['Take a parcel', 'Talk to people at the counters'], ['Deliver for lamp oil', 'Follow the blue line in the van'], ['Relight the lighthouse', 'One can of oil wakes most lamps']];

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
