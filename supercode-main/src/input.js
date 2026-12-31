// input.js — remember when the user was last typing into a session, so the
// busy/idle detector can tell user echo apart from real agent output.
const last = new Map();

/** Mark recent user input on `name` for `ms` milliseconds. */
export function markInput(name, ms = 600) {
  last.set(name, Date.now() + ms);
}

/** True if the user typed into `name` within the last `ms` window. */
export function recentInput(name) {
  const until = last.get(name);
  if (!until) return false;
  if (Date.now() > until) {
    last.delete(name);
    return false;
  }
  return true;
}

export function clearInput(name) {
  last.delete(name);
}
