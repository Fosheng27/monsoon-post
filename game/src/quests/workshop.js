// The two workshops, and what coins can change about how you travel.
export const UPGRADES = [
  { id: 'rack', name: 'Long roof rack', cost: 35, note: 'Carry four parcels instead of two' },
  { id: 'tyres', name: 'Mud tyres', cost: 45, note: 'Keep your speed off the road and on the valley trail' },
  { id: 'engine', name: 'Tuned engine', cost: 60, note: 'Faster, and far happier on the pass' },
  { id: 'propeller', name: 'Brass propeller', cost: 45, note: 'The mail boat runs a third quicker' },
  { id: 'boots', name: 'Trail boots', cost: 30, note: 'Walk and run a quarter faster' },
  { id: 'kite', name: 'Mail kite', cost: 70, note: 'Jump from high ground and hold jump to glide' },
];

export class Workshop {
  constructor(game) {
    this.game = game;
  }

  open() {
    const { game } = this;
    const { journey } = game;
    const choices = UPGRADES.filter((u) => !journey.owned.includes(u.id)).map((u) => ({
      label: `${u.name}, ${u.cost} coins`,
      note: u.note,
      disabled: journey.coins < u.cost,
      pick: () => this.buy(u),
    }));
    choices.push({ label: 'Just looking', pick: () => {} });
    const text = choices.length > 1 ? `You have ${journey.coins} coins. What shall we bolt on?` : 'Nothing left to improve but the driver.';
    game.ui.dialog.open({ speaker: 'Rusk and Daughter', role: 'Workshop', text, choices });
  }

  buy(upgrade) {
    const { game } = this;
    game.journey.coins -= upgrade.cost;
    game.journey.owned.push(upgrade.id);
    game.applyUpgrades();
    game.audio.chime('take');
    game.ui.hud.toast(`${upgrade.name} fitted`, 'good');
    game.save();
    this.open();
  }
}
