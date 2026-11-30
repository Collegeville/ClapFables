/*!
 * ClapFables: the rhythm and distractor generator. The same code builds the daily bank (Node)
 * and makes Unlimited puzzles on demand in the browser, so a seed always gives the same puzzle.
 * © 2026 Michael A. Heroux. MIT License (code).
 *
 * A rhythm is two bars on one percussive sound. Bars are built from cells (a beat or two of
 * standard rhythm), so every choice is written the usual way. Choices are judged by onsets only:
 * a click has no length a listener can hear, so a quarter and an eighth plus an eighth rest are
 * the same rhythm to the ear, and never offered as different choices.
 */
(function (root, factory) {
  const M = typeof module === 'object' && module.exports ? require('../fables-core/music/model.js') : root.FablesMusic;
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ClapFablesGen = api;
})(typeof window !== 'undefined' ? window : globalThis, function (M) {
  'use strict';

  const GEN_VERSION = 1; // bump when a change to this file changes puzzles; Unlimited puzzles restart
  const SALT = 'clapfables-key-1';
  const X = (dur) => ({ dur });
  const R = (dur) => ({ dur, rest: true });

  // ---------------------------------------------------------------- cells
  // Each cell fills `beats` quarters; `ok(start, barLength)` says where it may begin.
  const CELLS = {
    q: { beats: 1, ev: [X(1)] },
    qr: { beats: 1, ev: [R(1)] },
    h: { beats: 2, ev: [X(2)], ok: (s, len) => (len === 4 ? s % 2 === 0 : true) },
    hr: { beats: 2, ev: [R(2)], ok: (s, len) => len === 4 && s % 2 === 0 },
    hd: { beats: 3, ev: [X(3)], ok: (s, len) => s === 0 || (len === 4 && s === 1) },
    w: { beats: 4, ev: [X(4)], ok: (s) => s === 0 },
    ee: { beats: 1, ev: [X(0.5), X(0.5)] },
    qde: { beats: 2, ev: [X(1.5), X(0.5)], ok: (s, len) => !(len === 4 && s === 1) },
    ere: { beats: 1, ev: [R(0.5), X(0.5)] }, // an offbeat
    eer: { beats: 1, ev: [X(0.5), R(0.5)] },
    eqe: { beats: 2, ev: [X(0.5), X(1), X(0.5)], ok: (s, len) => !(len === 4 && s === 1) }, // syncopation
    ssss: { beats: 1, ev: [X(0.25), X(0.25), X(0.25), X(0.25)] },
    eds: { beats: 1, ev: [X(0.75), X(0.25)] },
    sse: { beats: 1, ev: [X(0.25), X(0.25), X(0.5)] },
    ess: { beats: 1, ev: [X(0.5), X(0.25), X(0.25)] },
  };
  // 6/8: cells fill a dotted-quarter beat (1.5 quarters), or the whole bar.
  const CELLS68 = {
    dq: { beats: 1.5, ev: [X(1.5)] },
    dqr: { beats: 1.5, ev: [R(1.5)] },
    qe: { beats: 1.5, ev: [X(1), X(0.5)] },
    eq: { beats: 1.5, ev: [X(0.5), X(1)] },
    eee: { beats: 1.5, ev: [X(0.5), X(0.5), X(0.5)] },
    ree: { beats: 1.5, ev: [R(0.5), X(0.5), X(0.5)] },
    ssee: { beats: 1.5, ev: [X(0.25), X(0.25), X(0.5), X(0.5)] },
    edse: { beats: 1.5, ev: [X(0.75), X(0.25), X(0.5)] },
    hd: { beats: 3, ev: [X(3)], ok: (s) => s === 0 },
  };

  // ---------------------------------------------------------------- the weekly climb
  // Level 1 is Monday, 6 Saturday, 7 the Sunday capstone. A starting point, to tune with data.
  const LEVELS = {
    1: { meters: [[4, 4]], cells: { q: 6, h: 3 }, choices: 3, tempo: 80, metronome: true, span: [2, 4], kinds: { bar2: 2, refill: 3 } },
    2: { meters: [[4, 4]], cells: { q: 5, h: 2, w: 1, qr: 2 }, choices: 3, tempo: 84, metronome: true, span: [1, 2], kinds: { bar2: 1, refill: 3 } },
    3: { meters: [[4, 4], [3, 4]], cells: { q: 4, h: 2, qr: 1, ee: 4 }, choices: 4, tempo: 84, metronome: true, span: [1, 2], kinds: { refill: 4, swap: 2, bar2: 1 } },
    4: { meters: [[4, 4], [3, 4], [2, 4]], cells: { q: 4, h: 1, qr: 1, ee: 3, qde: 3, hd: 1 }, choices: 4, tempo: 88, metronome: false, span: [1, 2], kinds: { refill: 4, swap: 2 } },
    5: { meters: [[4, 4], [3, 4]], cells: { q: 3, h: 1, qr: 1, ee: 3, qde: 2, ere: 3, eer: 1, eqe: 3 }, choices: 4, tempo: 88, metronome: false, span: [1, 2], kinds: { refill: 4, swap: 3 } },
    6: { meters: [[4, 4], [3, 4], [2, 4]], cells: { q: 3, h: 1, qr: 1, ee: 3, qde: 2, ere: 2, eqe: 2, hd: 1 }, ties: true, choices: 5, tempo: 92, metronome: false, span: [1, 1], kinds: { refill: 5, swap: 2, tie: 1 } },
    7: { meters: [[4, 4], [3, 4], [6, 8]], cells: { q: 2, ee: 2, qde: 1, ere: 1, eqe: 1, ssss: 2, eds: 3, sse: 2, ess: 2, dq: 2, qe: 2, eq: 1, eee: 2, ree: 1, ssee: 2, edse: 2 }, ties: true, choices: 5, tempo: 84, metronome: false, span: [1, 1], kinds: { refill: 5, swap: 2, tie: 1 } },
  };
  const LEVEL_NAMES = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 7: 'Sunday capstone' };

  const tableFor = (time) => (M.compound(time) ? CELLS68 : CELLS);
  const cellsFor = (lv, time) => Object.entries(lv.cells).filter(([c]) => tableFor(time)[c]);

  // Fills `beats` quarters from position `from` with level cells, or null.
  function fill(r, lv, time, from, beats) {
    const table = tableFor(time);
    const len = M.barLength(time);
    for (let t = 0; t < 40; t++) {
      const out = [];
      let s = from;
      while (s < from + beats - 1e-9) {
        const fits = cellsFor(lv, time).filter(([c]) => table[c].beats <= from + beats - s + 1e-9 && (!table[c].ok || table[c].ok(s, len)));
        if (!fits.length) break;
        const c = r.weighted(fits);
        out.push({ cell: c, start: s });
        s += table[c].beats;
      }
      if (Math.abs(s - from - beats) < 1e-9) return out;
    }
    return null;
  }

  // Cells to a written bar of events (start within the bar), with the standard-notation check.
  function barOf(cells, time) {
    const table = tableFor(time);
    const bar = [];
    for (const { cell, start } of cells) {
      let at = start;
      for (const e of table[cell].ev) {
        bar.push(e.rest ? { rest: true, start: at, dur: e.dur } : { name: 'x', midi: 0, start: at, dur: e.dur, tie: false });
        at += e.dur;
      }
    }
    // Two quarter rests in the first or second half of 4/4 are written as one half rest; a bar of
    // rests is one whole-bar rest.
    return tidyRests(bar, time);
  }
  function tidyRests(bar, time) {
    const len = M.barLength(time);
    if (bar.every((e) => e.rest)) return [{ rest: true, start: 0, dur: len }];
    const out = [];
    for (const e of bar) {
      const prev = out[out.length - 1];
      if (e.rest && prev?.rest && prev.dur === 1 && e.dur === 1 && len === 4 && prev.start % 2 === 0) { prev.dur = 2; continue; }
      if (e.rest && prev?.rest && prev.dur === 0.5 && e.dur === 0.5 && Math.floor(prev.start) === prev.start) { prev.dur = 1; continue; }
      out.push({ ...e });
    }
    return out;
  }

  // ---------------------------------------------------------------- a rhythm
  // Two bars that belong together: the second repeats the first, varies it, or answers it.
  function rhythm(r, level) {
    const lv = LEVELS[level];
    const time = r.pick(lv.meters);
    const len = M.barLength(time);
    const a = fill(r, lv, time, 0, len);
    if (!a) return null;
    let b;
    const how = r.weighted([['repeat', 2], ['vary', 4], ['answer', 3]]);
    if (how === 'repeat') b = a.map((c) => ({ ...c }));
    else if (how === 'vary') {
      // Change one beat-sized stretch of the first bar.
      const i = r.int(0, a.length - 1);
      const span = tableFor(time)[a[i].cell].beats;
      const repl = fill(r, lv, time, a[i].start, span);
      if (!repl) return null;
      b = [...a.slice(0, i), ...repl, ...a.slice(i + 1)];
    } else b = fill(r, lv, time, 0, len);
    if (!b) return null;
    // Endings land: the second bar ends with a note rather than a rest at the easier levels.
    const piece = { key: M.makeKey('C'), time, tempo: lv.tempo, bars: [barOf(a, time), barOf(b, time)] };
    let cells = [a, b];
    // Saturday and Sunday: sometimes a note held over the barline.
    if (lv.ties && r.chance(0.35)) {
      const t = tieAcross(piece);
      if (t) return { piece: t, cells, how, level, tie: true };
    }
    return { piece, cells, how, level, tie: false };
  }

  // Ties the last note of bar 1 to the first of bar 2, when both are notes (and bar 2 starts on a
  // note that the tie can hold).
  function tieAcross(piece) {
    const p = M.clone(piece);
    const last = p.bars[0][p.bars[0].length - 1];
    const first = p.bars[1][0];
    if (last.rest || first.rest || last.dur > 1 || first.dur > 1) return null;
    last.tie = true;
    return p;
  }

  // What a rhythm must be: standard notation, at least three clicks, not more than one bar of
  // rest, and (below Saturday) a click on the first beat.
  function rhythmProblems(piece, level) {
    const p = [];
    for (const [i, bar] of piece.bars.entries()) p.push(...M.notationProblems(bar, piece.time).map((x) => `bar ${i + 1}: ${x}`));
    const onsets = M.audible(piece, { onsets: true });
    if (onsets.length < 3) p.push('fewer than three clicks');
    if (piece.bars.filter((bar) => bar.length === 1 && bar[0].rest).length > 1) p.push('more than one bar of rest');
    if (level < 6 && onsets[0] !== 0) p.push('no click on the first beat');
    return p;
  }

  // ---------------------------------------------------------------- distractors
  // Each changes one thing a listener can hear: a stretch of a bar re-filled (a rest becomes a
  // note, a dotted rhythm goes straight, two notes merge or one splits, a note moves), two cells
  // trade places (the syncopation shifts), the whole second bar changes, or a tie appears.
  function distract(r, base, kind) {
    const lv = LEVELS[base.level];
    const time = base.piece.time;
    const len = M.barLength(time);
    if (kind === 'bar2') {
      const b = fill(r, lv, time, 0, len);
      return b && { cells: [base.cells[0], b], bar: 1 };
    }
    if (kind === 'tie') {
      if (base.tie) return null;
      const t = tieAcross({ ...base.piece });
      return t && { piece: t, cells: base.cells, bar: 0, tie: true };
    }
    const which = r.int(0, 1);
    const cells = base.cells[which];
    if (kind === 'swap') {
      const pairs = cells.map((c, i) => i).filter((i) => i + 1 < cells.length && cells[i].cell !== cells[i + 1].cell);
      if (!pairs.length) return null;
      const i = r.pick(pairs);
      const table = tableFor(time);
      const A = cells[i];
      const B = cells[i + 1];
      const swapped = [{ cell: B.cell, start: A.start }, { cell: A.cell, start: A.start + table[B.cell].beats }];
      if (swapped.some((c) => table[c.cell].ok && !table[c.cell].ok(c.start, len))) return null;
      const next = [...cells.slice(0, i), ...swapped, ...cells.slice(i + 2)];
      return { cells: which ? [base.cells[0], next] : [next, base.cells[1]], bar: which };
    }
    // refill: one to `span` beats of one bar, written another way
    const [lo, hi] = lv.span;
    const table = tableFor(time);
    const i = r.int(0, cells.length - 1);
    let j = i;
    let beats = table[cells[i].cell].beats;
    while (beats < lo - 1e-9 && j + 1 < cells.length) beats += table[cells[++j].cell].beats;
    while (beats < hi - 1e-9 && j + 1 < cells.length && r.chance(0.4)) beats += table[cells[++j].cell].beats;
    const repl = fill(r, lv, time, cells[i].start, beats);
    if (!repl) return null;
    const next = [...cells.slice(0, i), ...repl, ...cells.slice(j + 1)];
    return { cells: which ? [base.cells[0], next] : [next, base.cells[1]], bar: which };
  }

  // Names what a distractor changed, for the explanation and the moral.
  function kindOf(base, v) {
    if (v.tie) return 'tie';
    const a = base.piece;
    const b = v.piece;
    const bar = v.bar;
    const ea = a.bars[bar];
    const eb = b.bars[bar];
    const notes = (bar2) => bar2.filter((e) => !e.rest).length;
    const rests = (bar2) => bar2.filter((e) => e.rest).length;
    const dotted = (bar2) => bar2.filter((e) => !e.rest && [0.75, 1.5, 3].includes(e.dur)).length;
    if (v.whole) return 'bar2';
    if (rests(ea) !== rests(eb) && notes(ea) !== notes(eb) && Math.abs(notes(ea) - notes(eb)) === Math.abs(rests(ea) - rests(eb))) return 'rest';
    if (dotted(ea) > dotted(eb) && notes(ea) === notes(eb)) return 'dotted';
    if (dotted(ea) < dotted(eb) && notes(ea) === notes(eb)) return 'dotted';
    if (notes(eb) < notes(ea)) return 'merge';
    if (notes(eb) > notes(ea)) return 'split';
    return 'move';
  }
  const WHAT = {
    rest: (b) => `in bar ${b + 1}, a rest and a note traded places`,
    dotted: (b) => `in bar ${b + 1}, a dotted rhythm and an even one traded`,
    merge: (b) => `in bar ${b + 1}, two notes became one longer note`,
    split: (b) => `in bar ${b + 1}, one note split into two`,
    move: (b) => `in bar ${b + 1}, a note moved to a different beat`,
    bar2: () => 'the second bar was a different rhythm',
    tie: () => 'a note was held over the barline',
  };

  // ---------------------------------------------------------------- the morals
  const MORALS = {
    rest: ['Count the beats; the rests count too.', 'Silence has a length. Feel it the way you feel a note.', 'A rest is a beat you keep without a sound.', 'When a click goes missing, look for the rest that took its place.'],
    dotted: ['A dot adds half.', 'Long-short is not short-short. Feel the dot pull the next note late.', 'A dotted rhythm limps on purpose. Listen for the limp.', 'Even eighths walk; dotted ones skip.'],
    merge: ['One long note or two short ones: count the clicks.', 'Hear every attack. Two notes that run together are still two.', 'A half note fills two beats with one sound.'],
    split: ['Count the clicks in each beat.', 'Two eighths fit in one beat. Tap them to be sure.', 'More notes in the same time means shorter notes.'],
    move: ['Offbeats live between the numbers.', 'Say "one and two and": the "and" is where the offbeats live.', 'A note on the offbeat leans; a note on the beat stands.', 'Syncopation moves the accent. Find where it lands.'],
    bar2: ['Listen to the whole phrase, not just the start.', 'Rhythms often repeat. Check whether the second bar does.'],
    tie: ['A tie means hold, not play again.', 'A note held over the barline starts no new sound on the downbeat.'],
    general: ['Tap along. Your hand reads rhythm faster than your eyes.', 'Feel the beat first, then fit the notes to it.', 'Fewer listens means the rhythm stayed in your body. That is the skill.'],
  };
  const HARDNESS = ['move', 'dotted', 'tie', 'rest', 'split', 'merge', 'bar2'];

  // ---------------------------------------------------------------- a puzzle
  function puzzle(seed, level) {
    const lv = LEVELS[level];
    const checks = {
      ...M.choiceChecks({ onsets: true }),
      rhythm: (c) => {
        for (const p of c.choices) { const probs = rhythmProblems(p, level); if (probs.length) return probs[0]; }
        return null;
      },
    };
    return M.generate(`${seed}`, (r) => {
      const base = rhythm(r, level);
      if (!base || rhythmProblems(base.piece, level).length) return null;
      const versions = [];
      const kinds = [];
      const onsets = (p) => JSON.stringify(M.audible(p, { onsets: true }));
      const seen = new Set([onsets(base.piece)]);
      for (let t = 0; t < 60 && versions.length < lv.choices - 1; t++) {
        const kind = r.weighted(Object.entries(lv.kinds));
        const v = distract(r, base, kind);
        if (!v) continue;
        const piece = v.piece ?? { ...base.piece, bars: v.cells.map((cs) => barOf(cs, base.piece.time)) };
        if (!v.piece && base.tie) {
          // Keep the base's tie where it still fits, so a tie is never the only difference by accident.
          const t2 = tieAcross(piece);
          if (t2) piece.bars = t2.bars;
        }
        const k = onsets(piece);
        if (seen.has(k) || rhythmProblems(piece, level).length) continue;
        const named = kind === 'bar2' ? 'bar2' : kindOf(base, { ...v, piece });
        // Spread the changes: no two distractors of the same kind in the same bar.
        if (kinds.some((x) => x.type === named && x.bar === v.bar)) continue;
        seen.add(k);
        versions.push(piece);
        kinds.push({ type: named, bar: v.bar });
      }
      if (versions.length < lv.choices - 1) return null;
      const order = r.shuffle([...Array(lv.choices).keys()]);
      const all = [base.piece, ...versions];
      return { level, time: base.piece.time, tempo: lv.tempo, metronome: lv.metronome, choices: order.map((i) => all[i]), answer: order.indexOf(0), distractors: order.filter((i) => i > 0).map((i) => kinds[i - 1]) };
    }, checks);
  }

  const pickLine = (list, id) => list[M.hashText(`${id}:moral`) % list.length];
  function moralFor(distractors, id) {
    const types = distractors.map((d) => d.type).sort((a, b) => HARDNESS.indexOf(a) - HARDNESS.indexOf(b));
    const pool = M.hashText(`${id}:general`) % 5 === 0 ? MORALS.general : MORALS[types[0]];
    return pickLine(pool, id);
  }
  function explanationFor(distractors) {
    const parts = distractors.map((d) => WHAT[d.type](d.bar));
    return `Each wrong choice changed one thing: ${parts.length > 1 ? `${parts.slice(0, -1).join('; ')}; and ${parts.at(-1)}` : parts[0]}.`;
  }
  function features(p) {
    const f = new Set([M.timeName(p.time)]);
    for (const e of p.choices[p.answer].bars.flat()) {
      if (e.rest) f.add('rests');
      if (e.tie) f.add('tie');
      if (e.dur === 0.5 && !e.rest) f.add('eighths');
      if (e.dur === 0.25) f.add('sixteenths');
      if ([0.75, 1.5, 3].includes(e.dur)) f.add('dots');
      if (!e.rest && e.start % 1 === 0.5 && !M.compound(p.time)) f.add('offbeats');
    }
    return [...f];
  }

  function stored(p, id) {
    return {
      level: p.level,
      time: p.time,
      tempo: p.tempo,
      metronome: p.metronome,
      maxAttempts: p.choices.length - 1,
      choices: p.choices.map(M.encode),
      k: M.hideAnswer(p.answer, p.choices.length, id, SALT),
      meta: { distractors: p.distractors.map((d) => `${d.type}:${d.bar + 1}`), features: features(p) },
      explanation: explanationFor(p.distractors),
      moral: moralFor(p.distractors, id),
    };
  }
  function load(s) {
    const key = M.makeKey('C');
    return { time: s.time, tempo: s.tempo, choices: s.choices.map((t) => M.decode(t, { key, time: s.time, tempo: s.tempo })) };
  }
  const answerOf = (s, id) => M.revealAnswer(s.k, s.choices.length, id, SALT);

  // ---------------------------------------------------------------- Unlimited, on demand
  const UNLIMITED_SEED = 'clapfables-unlimited-1';
  const levelOf = (n) => ((n - 1) % 7) + 1;
  const idOf = (n) => `cl-u-${n}`;
  const serialOf = (id) => { const m = /^cl-u-(\d+)$/.exec(id); return m ? Number(m[1]) : null; };
  function unlimited(n) {
    const id = idOf(n);
    const level = levelOf(n);
    return { id, serial: n, concept: 'rhythm', level, difficulty: level, puzzleVersion: GEN_VERSION, ...stored(puzzle(`${UNLIMITED_SEED}:${n}`, level), id) };
  }

  // Skills (FablesCore's Stats) group puzzles by the most distinctive thing in them to hear and
  // read, taken from each puzzle's features: the rarer, more telling ones first.
  const CONCEPTS = [
    ['compound', '6/8 time', (f) => f.includes('6/8')],
    ['sixteenths', 'Sixteenths', (f) => f.includes('sixteenths')],
    ['ties', 'Ties', (f) => f.includes('tie')],
    ['dots', 'Dotted rhythms', (f) => f.includes('dots')],
    ['rests', 'Rests', (f) => f.includes('rests')],
    ['offbeats', 'Off-beats', (f) => f.includes('offbeats')],
    ['eighths', 'Eighth notes', (f) => f.includes('eighths')],
    ['basics', 'Quarters and halves', () => true],
  ];
  const CONCEPT_LABELS = Object.fromEntries(CONCEPTS.map(([id, label]) => [id, label]));
  const conceptOf = (p) => (p?.meta?.features ? CONCEPTS.find(([, , has]) => has(p.meta.features))[0] : null);

  return { GEN_VERSION, LEVELS, LEVEL_NAMES, MORALS, CONCEPT_LABELS, conceptOf, CELLS, CELLS68, rhythm, puzzle, stored, load, answerOf, rhythmProblems, unlimited, levelOf, idOf, serialOf };
});
