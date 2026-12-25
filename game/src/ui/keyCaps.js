// Turns "[E]" inside a sentence into a drawn key cap.
const safe = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export const withKeyCaps = (text) => safe(text).replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>');
