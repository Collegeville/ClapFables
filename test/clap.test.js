'use strict';
// ClapFables: every puzzle the generator can make passes every check, level by level; the bank is
// exactly what the builder makes and hides its answers; Unlimited is endless and repeatable.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const Fables = require('../fables-core/fables.js');
const M = require('../fables-core/music/model.js');
const G = require('../gen/clap.js');
const { build } = require('../tools/build-bank.js');

const ROOT = join(__dirname, '..');
const PER_LEVEL = Number(process.env.PUZZLES_PER_LEVEL ?? 1000);

// What each level may use, from the spec's table.
const ALLOWED = {
  1: { durs: [1, 2, 4], rests: [], meters: ['4/4'], ties: false },
  2: { durs: [1, 2, 4], rests: [1, 2, 4], meters: ['4/4'], ties: false },
  3: { durs: [0.5, 1, 2, 4], rests: [1, 2, 3, 4], meters: ['4/4', '3/4'], ties: false },
  4: { durs: [0.5, 1, 1.5, 2, 3, 4], rests: [1, 2, 3, 4], meters: ['4/4', '3/4', '2/4'], ties: false },
  5: { durs: [0.5, 1, 1.5, 2, 4], rests: [0.5, 1, 2, 3, 4], meters: ['4/4', '3/4'], ties: false },
  6: { durs: [0.5, 1, 1.5, 2, 3, 4], rests: [0.5, 1, 2, 3, 4], meters: ['4/4', '3/4', '2/4'], ties: true },
  7: { durs: [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4], rests: [0.5, 1, 1.5, 2, 3, 4], meters: ['4/4', '3/4', '6/8'], ties: true },
};

for (let level = 1; level <= 7; level++) {
  test(`level ${level}: ${PER_LEVEL} generated puzzles all pass every check`, () => {
    const lv = G.LEVELS[level];
    const ok = ALLOWED[level];
    const checks = M.choiceChecks({ onsets: true });
    const seen = { meters: new Set(), answers: new Set(), types: new Set(), ties: 0 };
    for (let k = 0; k < PER_LEVEL; k++) {
      const p = G.puzzle(`property:${level}:${k}`, level);
      const where = `level ${level} puzzle ${k}`;
      assert.equal(p.choices.length, lv.choices, where);
      for (const [name, check] of Object.entries(checks)) assert.equal(check(p), null, `${where}: ${name}`);
      for (const c of p.choices) {
        assert.equal(c.bars.length, 2, where);
        assert.deepEqual(G.rhythmProblems(c, level), [], where);
        assert.deepEqual(c.time, p.time, where);
        for (const e of c.bars.flat()) {
          assert.equal(e.rest ? undefined : e.name, e.rest ? undefined : 'x', `${where}: pitch is fixed`);
          if (e.rest) assert.ok(ok.rests.includes(e.dur) || e.dur === M.barLength(p.time), `${where}: a ${e.dur} rest`);
          else assert.ok(ok.durs.includes(e.dur), `${where}: a ${e.dur} note`);
          if (e.tie) assert.ok(ok.ties, `${where}: a tie`);
        }
      }
      // No two choices that sound the same, written differently (ties, rests at the end, …).
      const onsets = p.choices.map((c) => JSON.stringify(M.audible(c, { onsets: true })));
      assert.equal(new Set(onsets).size, onsets.length, where);
      assert.ok(ok.meters.includes(M.timeName(p.time)), `${where}: ${M.timeName(p.time)}`);
      const id = `t-${level}-${k}`;
      const s = G.stored(p, id);
      assert.deepEqual(G.load(s).choices.map(M.encode), p.choices.map(M.encode), where);
      assert.equal(G.answerOf(s, id), p.answer, where);
      seen.meters.add(M.timeName(p.time));
      seen.answers.add(p.answer);
      for (const d of p.distractors) seen.types.add(d.type);
      if (p.choices[p.answer].bars[0].at(-1).tie) seen.ties++;
    }
    assert.equal(seen.answers.size, lv.choices, 'the answer lands in every position');
    assert.equal(seen.meters.size, ok.meters.length, 'every meter of the level appears');
    assert.ok(seen.types.size >= 3, `several kinds of change: ${[...seen.types]}`);
    if (lv.ties) assert.ok(seen.ties > 0, 'ties appear');
  });
}

test('a rest at the end of a bar, or a tie, never makes two choices that sound alike', () => {
  const C = M.makeKey('C');
  const a = M.decode('x:q x:q x:h | x:w', { key: C, time: [4, 4] });
  const b = M.decode('x:q x:q x:q r:q | x:w', { key: C, time: [4, 4] });
  const c = M.decode('x:q x:q x:q x:q~ | x:q x:q x:h', { key: C, time: [4, 4] });
  const d = M.decode('x:q x:q x:q x:q | x:q x:q x:q x:q', { key: C, time: [4, 4] });
  const check = M.choiceChecks({ onsets: true }).audible;
  assert.ok(check({ choices: [a, b] }), 'a half note and a quarter plus a rest sound the same');
  const tied = M.decode('x:q x:q x:q x:e~ x:e | x:w', { key: C, time: [4, 4] });
  const plain = M.decode('x:q x:q x:q x:q | x:w', { key: C, time: [4, 4] });
  assert.ok(check({ choices: [tied, plain] }), 'two tied eighths and a quarter sound the same');
  assert.equal(check({ choices: [c, d] }), null, 'a tie removes a click, so these differ');
});

test('the same seed always makes the same puzzle', () => {
  for (let level = 1; level <= 7; level++) {
    const a = G.puzzle(`again:${level}`, level);
    const b = G.puzzle(`again:${level}`, level);
    assert.deepEqual(a.choices.map(M.encode), b.choices.map(M.encode));
    assert.equal(a.answer, b.answer);
  }
});

test('the committed bank is exactly what the builder makes, and passes the core checks', () => {
  const sandbox = {};
  new Function('window', readFileSync(join(ROOT, 'puzzles/bank.js'), 'utf8'))(sandbox);
  const bank = sandbox.CLAPFABLES_BANK;
  assert.deepEqual(bank, JSON.parse(JSON.stringify(build())));
  assert.ok(Fables.validateBank(bank).ok, Fables.validateBank(bank).errors.join('\n'));
  assert.equal(bank.daily.length, 366);
  assert.deepEqual([bank.daily[0].date, bank.daily[0].level, bank.daily[1].capstone, bank.daily.at(-1).date], ['2026-11-28', 6, true, '2027-11-28']);
  for (const p of bank.daily) {
    const level = Fables.weekday(p.date) === 0 ? 7 : Fables.weekday(p.date);
    assert.equal(p.level, level, p.id);
    assert.equal(p.capstone, level === 7, p.id);
    assert.equal(p.maxAttempts, p.choices.length - 1, p.id);
    assert.ok(p.moral && p.explanation && !/choice \d/i.test(p.explanation), p.id);
  }
});

test('answers are not readable from the bank at a glance', () => {
  const bank = build();
  const same = bank.daily.filter((p) => p.k === G.answerOf(p, p.id)).length;
  assert.ok(same < bank.daily.length * 0.5, `the stored key equals the answer in ${same} of ${bank.daily.length}`);
  assert.ok(!JSON.stringify(bank).includes('"answer"'));
});

test('Unlimited: numbered without end, the same puzzle for the same number, levels in turn', () => {
  const a = G.unlimited(77);
  assert.deepEqual(a, G.unlimited(77));
  assert.equal(a.id, 'cl-u-77');
  assert.equal(G.serialOf(a.id), 77);
  assert.equal(a.level, G.levelOf(77));
  assert.ok(Fables.validateBank({ unlimited: [a] }).ok);
});

test('at least twenty morals, all different', () => {
  const all = Object.values(G.MORALS).flat();
  assert.ok(all.length >= 20, `${all.length} morals`);
  assert.equal(new Set(all).size, all.length);
});

test('every puzzle has a kind for Skills, with a label', () => {
  const bank = (() => { const s = {}; new Function('window', readFileSync(join(__dirname, '..', 'puzzles', 'bank.js'), 'utf8'))(s); return Object.values(s)[0]; })();
  const kinds = new Set();
  for (const p of [...bank.daily, ...Array.from({ length: 40 }, (_, i) => G.unlimited(i + 1))]) {
    const kind = G.conceptOf(p);
    assert.ok(G.CONCEPT_LABELS[kind], `${p.id}: ${kind}`);
    kinds.add(kind);
  }
  assert.ok(kinds.size >= 5, [...kinds].join());
});
