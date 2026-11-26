import { emitKeypressEvents } from 'node:readline';

export function select(title, labels, initial, multiple = false, io = process) {
  const { stdin: input, stdout: output } = io;
  const selected = new Set(initial);
  let cursor = initial[0] ?? 0;
  let rendered = false;

  function draw() {
    if (rendered) output.write(`\x1b[${labels.length + 1}A`);
    const hint = multiple ? '↑/↓ Move · Space Toggle · Enter Continue · Esc Cancel' : '↑/↓ Move · Enter Confirm · Esc Cancel';
    output.write(`\x1b[2K${title}  (${hint})\n`);
    for (const [index, label] of labels.entries()) {
      const marker = multiple ? (selected.has(index) ? '[x]' : '[ ]') : (index === cursor ? '(*)' : '( )');
      output.write(`\x1b[2K${index === cursor ? '>' : ' '} ${marker} ${label}\n`);
    }
    rendered = true;
  }

  emitKeypressEvents(input);
  const wasRaw = Boolean(input.isRaw);
  input.setRawMode(true);
  input.resume();
  draw();
  return new Promise((done) => {
    function finish(value) {
      input.off('keypress', onKey);
      input.setRawMode(wasRaw);
      input.pause();
      done(value);
    }
    function onKey(_, key = {}) {
      if (key.name === 'escape' || (key.ctrl && key.name === 'c')) return finish(null);
      if (key.name === 'down') cursor = (cursor + 1) % labels.length;
      if (key.name === 'up') cursor = (cursor + labels.length - 1) % labels.length;
      if (multiple && key.name === 'space') {
        if (selected.has(cursor)) selected.delete(cursor);
        else selected.add(cursor);
      }
      if (key.name === 'return') return finish(multiple ? [...selected] : [cursor]);
      draw();
    }
    input.on('keypress', onKey);
  });
}
