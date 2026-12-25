// The strip at the foot of the screen: your rank, the next reward, and how close it is.
export class RankBar {
  constructor(parent) {
    this.root = document.createElement('section');
    this.root.className = 'rankbar';
    this.root.innerHTML = '<b></b><i><u></u></i><span></span><em></em>';
    parent.append(this.root);
    [this.rank, this.fill, this.next, this.gains] = this.root.querySelectorAll('b, u, span, em');
  }

  /** Points come up out of the bar with the reason for them. */
  gain(points, why) {
    if (!why) return;
    this.gains.textContent = `+${points} ${why}`;
    this.gains.classList.remove('on');
    void this.gains.offsetWidth;
    this.gains.classList.add('on');
  }

  update(rewards) {
    const { next, share, left } = rewards.progress;
    const text = next ? left ? `${next.title}: ${left} to go` : `${next.title}: with your next delivery` : 'Every reward earned';
    const key = `${rewards.rank}/${text}`;
    if (key === this.key) return;
    this.key = key;
    this.rank.textContent = rewards.rank;
    this.next.textContent = text;
    this.fill.style.width = `${Math.min(1, share) * 100}%`;
  }
}
