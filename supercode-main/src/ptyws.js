// ptyws.js — browser terminal <-> node-pty <-> `tmux attach`.
// One pty per websocket. The tmux session outlives both.
import pty from 'node-pty';
import { NAME_RE } from './tmux.js';
import { markInput } from './input.js';

const CTRL = '\u0000'; // control frames start with a NUL byte

// When a browser client disconnects, keep one `tmux attach` per session alive
// in the background. Killing it would detach the tmux session, and agents like
// FreePi treat that as going from foreground to background (which pauses their
// ad-funded work after a while, e.g. when the computer sleeps).
const keepers = new Map(); // session name -> node-pty process

export function attach(ws, name) {
  if (!NAME_RE.test(name)) {
    ws.send(`${CTRL}${JSON.stringify({ error: 'bad session name' })}\n`);
    ws.close();
    return;
  }

  // Drop any outer tmux context: nesting makes `tmux attach` refuse.
  const env = {
    ...process.env,
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor',
    SUPERCODE_SESSION: name,
  };
  delete env.TMUX;
  delete env.TMUX_PANE;

  let p;
  try {
    p = pty.spawn('tmux', ['attach-session', '-t', name], {
      name: 'xterm-256color',
      cols: 120,
      rows: 32,
      cwd: process.env.HOME || process.cwd(),
      env,
    });
  } catch (e) {
    ws.send(`${CTRL}${JSON.stringify({ error: `could not attach: ${e.message}` })}\n`);
    ws.close();
    return;
  }

  let closed = false;
  p.onData((d) => {
    if (!closed && ws.readyState === 1) ws.send(d);
  });
  p.onExit(() => {
    if (keepers.get(name) === p) keepers.delete(name);
    if (!closed && ws.readyState === 1) {
      ws.send(`${CTRL}${JSON.stringify({ detached: true })}\n`);
      ws.close();
    }
  });

  ws.on('message', (raw) => {
    const msg = raw.toString('utf8');
    if (msg.startsWith(CTRL)) {
      try {
        const c = JSON.parse(msg.slice(1));
        if (c.cols > 0 && c.rows > 0) p.resize(Math.floor(c.cols), Math.floor(c.rows));
      } catch {
        /* ignore malformed control frames */
      }
      return;
    }
    markInput(name);
    p.write(msg);
  });

  ws.on('close', () => {
    closed = true;
    // Keep this client attached so the session stays foreground. Replace an
    // older keeper for the same session instead of piling up tmux clients.
    const prev = keepers.get(name);
    if (prev && prev !== p) {
      keepers.delete(name);
      try {
        prev.kill();
      } catch {
        /* already gone */
      }
    }
    keepers.set(name, p);
  });
}
