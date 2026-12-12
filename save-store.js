"use strict";

const MistSaves = (() => {
  const G = typeof MistGame !== "undefined" ? MistGame : require("./game.js");
  const KEY = "mistcape.adventure.1";
  const previous = KEY + ".previous";
  const rollback = KEY + ".rollback";
  const original = KEY + ".v1";
  const damaged = KEY + ".invalid";

  function decode(raw) {
    if (typeof raw !== "string") return null;
    try {
      const parsed = JSON.parse(raw.replace(/^\uFEFF/, ""), (key, value) => {
        if (["__proto__", "prototype", "constructor"].includes(key) || /[<>]/.test(key) ||
            (typeof value === "string" && /[<>]/.test(value))) {
          throw new Error("Invalid save field");
        }
        return value;
      });
      const version = parsed?.version;
      const state = G.loadSave(parsed);
      return state ? {state, version} : null;
    } catch {
      return null;
    }
  }
  const preview = raw => decode(raw)?.state ?? null;

  // The snapshot belongs to one open game. Keep its revision outside the game
  // data so offline exports and old saves stay interchangeable.
  function create(storage) {
    const local = () => storage ?? globalThis.localStorage;
    let expected;
    let readable = false;
    let preserveOriginal = false;

    function backup() {
      try {
        return preview(local().getItem(rollback)) || preview(local().getItem(previous)) ||
          preview(local().getItem(original));
      } catch {
        return null;
      }
    }

    function read() {
      try {
        const db = local();
        expected = db.getItem(KEY);
        const current = decode(expected);
        readable = !!current;
        preserveOriginal = current?.version === 1;
        if (current) return {state:current.state, status:"ok"};

        // Keep the raw bytes, even when JSON parsing or migration failed.
        // If storage is full we can still play from the last readable copy.
        if (expected !== null) {
          try { db.setItem(damaged, expected); } catch { /* retry before writing */ }
        }
        const recovered = preview(db.getItem(previous)) || backup();
        if (recovered) return {state:recovered, status:"recovered"};
        return {state:null, status:expected === null ? "empty" : "invalid"};
      } catch {
        expected = undefined;
        return {state:null, status:"unavailable"};
      }
    }

    function changed() {
      try {
        return expected !== undefined && local().getItem(KEY) !== expected;
      } catch {
        return false;
      }
    }

    function commit(state, replace) {
      if (expected === undefined) return "unavailable";
      let raw;
      try {
        if (!G.valid(state)) return "invalid";
        raw = JSON.stringify(state);
        if (/[<>]/.test(raw)) return "invalid";
      } catch {
        return "invalid";
      }
      let oldBackup;
      const slot = replace ? rollback : previous;
      try {
        const db = local();
        if (db.getItem(KEY) !== expected) return "conflict";
        if (raw === expected) return "ok";
        if (expected !== null) {
          if (!readable) {
            if (db.getItem(damaged) !== expected) db.setItem(damaged, expected);
          } else {
            if (preserveOriginal && db.getItem(original) === null) db.setItem(original, expected);
            // A deliberate replacement gets an undo point that walking and
            // battle autosaves cannot rotate away.
            oldBackup = db.getItem(slot);
            db.setItem(slot, expected);
          }
        }
        if (db.getItem(KEY) !== expected) return "conflict";
        db.setItem(KEY, raw);
        expected = raw;
        readable = true;
        preserveOriginal = false;
        return "ok";
      } catch {
        // A failed primary write must not consume an existing undo point.
        if (oldBackup != null && oldBackup !== expected) {
          try {
            const db = local();
            if (db.getItem(KEY) === expected && db.getItem(slot) === expected) {
              db.setItem(slot, oldBackup);
            }
          } catch { /* the original primary remains readable */ }
        }
        return "unavailable";
      }
    }

    return {read, preview, changed, backup, write:state=>commit(state, false), replace:state=>commit(state, true)};
  }
  return {KEY, create, preview};
})();
if (typeof module !== "undefined") module.exports = MistSaves;
