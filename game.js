// ClapFables: hear a two-bar rhythm, pick the score that matches. Built on FablesCore: this file
// supplies the settings, the drawing of each puzzle (with the core's music pick-the-score cards
// on a one-line percussion staff) and the checker. The rhythms come from gen/clap.js, which also
// makes Unlimited puzzles on demand.

(function () {
  const G = window.ClapFablesGen;
  const M = window.FablesMusic;
  const loaded = new Map();
  const load = (puzzle) => {
    if (!loaded.has(puzzle.id)) loaded.set(puzzle.id, G.load(puzzle));
    return loaded.get(puzzle.id);
  };
  const answerOf = (puzzle) => G.answerOf(puzzle, puzzle.of ?? puzzle.id);
  const listens = (puzzle) => M.listensFor(puzzle.id);
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

  Fables.start({
    game: {
      id: 'clapfables',
      name: 'ClapFables',
      tagline: 'Hear the rhythm, find the score',
      icon: 'icons/icon.svg',
      color: '#b45309',
      colorDark: '#fcd34d',
      year: 2026,
      maxAttempts: 4,
      url: 'https://collegeville.github.io/ClapFables/',
      feedbackUrl: 'https://github.com/Collegeville/ClapFables/issues/new?title=Puzzle%20{id}%20({serial})', // problem reports, from every puzzle
      version: window.CLAPFABLES_BANK.version, // stamped by the publish; none when opened from disk
      levelLabels: G.LEVEL_NAMES,
      // Skills in Stats, and Unlimited's heading (every Unlimited puzzle's concept is 'rhythm').
      conceptLabels: { ...G.CONCEPT_LABELS, rhythm: 'Rhythm' },
      help: `
        <h2>How to play</h2>
        <p>Press <strong>Play</strong> to hear a two-bar rhythm, clapped on a woodblock after a one-bar count-in. Below it are a few rhythms written on a one-line staff. One is what you heard; each of the others changes one thing. Choose the matching rhythm and press <strong>Check</strong>.</p>
        <ul>
          <li>Listen as often as you like. Fewer listens is better, and your count shows in your result.</li>
          <li>A wrong guess rules that rhythm out, and you can try again. You have one try fewer than there are rhythms, so the last one is never a free win.</li>
          <li><strong>Click the beat underneath</strong> plays a soft tick on every beat. It is on early in the week and off from Thursday; you can switch it either way.</li>
          <li>After you finish, you can hear every choice and turn on <strong>Show each note as it plays</strong> to see how the wrong ones differ.</li>
        </ul>
        <p>Keyboard: <kbd>Space</kbd> plays or replays, <kbd>1</kbd> to <kbd>5</kbd> or the arrow keys choose a rhythm, <kbd>Enter</kbd> checks.</p>
        <p>The week climbs: Monday is quarters and halves in 4/4, with three choices. Tuesday adds rests, Wednesday eighth notes and 3/4, Thursday dotted notes and 2/4, Friday offbeats and syncopation, and Saturday ties over the barline, with five choices. Sunday is the capstone: sixteenths, dotted eighths and 6/8.</p>
        <p>Pitch never matters here: every note is the same click. Every rhythm is generated, and every puzzle is checked by machine: exactly one choice matches, and every wrong choice <em>sounds</em> different, not just looks different. A tie and a longer note sound the same, so they are never offered as different answers.</p>`,
      about: `
        <h2>Why these puzzles</h2>
        <p>ClapFables is a daily puzzle about reading rhythm. You hear two bars clapped and pick the written rhythm that matches, from a few that differ in one rest, one dot, one tie or one offbeat.</p>
        <h2>Why now</h2>
        <p>AI can now write, arrange and transcribe music in seconds. Whether the written rhythm says what the music does is still something a person has to judge, and rhythm is where transcriptions most often go wrong. Musicians who feel the beat and read it can check that work and fix it.</p>
        <p>Count the beats; the rests count too.</p>
        <h2>What you'll learn</h2>
        <ol>
          <li><strong>Beat and meter:</strong> feeling the pulse in 2/4, 3/4, 4/4 and 6/8.</li>
          <li><strong>Note values:</strong> wholes to sixteenths, and how they fill a beat.</li>
          <li><strong>Rests:</strong> silence with a length, counted like notes.</li>
          <li><strong>Dots and ties:</strong> when a sound is held and when it starts again.</li>
          <li><strong>Offbeats and syncopation:</strong> the notes between the numbers.</li>
        </ol>
        <h2>You need to hear it</h2>
        <p>ClapFables is a listening game. A player who can't hear the audio can't play it, and there is no way around that which would not give the answer away. The rhythms themselves are described in words for screen readers once a puzzle is finished.</p>`,
    },

    bank: window.CLAPFABLES_BANK,

    // Skills in Stats: each puzzle's most distinctive feature (gen).
    conceptOf: G.conceptOf,

    unlimitedGenerator: {
      levels: [1, 2, 3, 4, 5, 6, 7],
      levelOf: G.levelOf,
      idOf: G.idOf,
      serialOf: G.serialOf,
      make: G.unlimited,
    },

    render(puzzle, area, play) {
      const p = load(puzzle);
      const answer = answerOf(puzzle);
      M.pickTheScore(area, {
        id: puzzle.id,
        choices: p.choices,
        piece: p.choices[answer],
        answer,
        play,
        percussion: true,
        barsPerLine: 2,
        sound: { countIn: true, metronome: puzzle.metronome },
        metronomeToggle: true,
        prompt: 'Listen, then choose the rhythm you heard.',
      });
    },

    check(puzzle, answer) {
      return answer === answerOf(puzzle) ? { correct: true, mark: 'hit' } : { correct: false, mark: 'miss' };
    },

    resultNote(puzzle, { screen }) {
      const n = listens(puzzle);
      return [
        Fables.el('p', { class: 'cl-listens' }, n ? `You listened ${times(n)}.` : 'You answered without listening.'),
        screen === 'results' && Fables.el('p', { class: 'cl-hear' }, 'Open the puzzle to hear each choice and how it differs.'),
      ].filter(Boolean);
    },

    shareNote(puzzle) {
      return `🎧 ${listens(puzzle)}`;
    },
  });
})();
