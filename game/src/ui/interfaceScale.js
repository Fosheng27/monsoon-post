// Fits the whole interface to the window: every panel is laid out for about 1280 x 720 and scaled as one sheet.
export const sheet = { scale: 1, width: 1280, height: 720 };

const SMALLEST = 0.78;
const LARGEST = 1.7;

export function fitInterface(root) {
  sheet.scale = Math.min(LARGEST, Math.max(SMALLEST, Math.min(innerWidth / 1280, innerHeight / 720)));
  sheet.width = innerWidth / sheet.scale;
  sheet.height = innerHeight / sheet.scale;
  root.style.width = `${sheet.width}px`;
  root.style.height = `${sheet.height}px`;
  root.style.transform = `scale(${sheet.scale})`;
  root.classList.toggle('narrow', sheet.width < 1180);
}
