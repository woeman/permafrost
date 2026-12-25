// Torn-paper printed strips for Permafrost.
// At most 3 items on screen while roaming (action, errand <= 6 words, carved sun/moon).
// Fades cleanly after 3 seconds of driving; every menu works by W/S, E, and Esc.

const PAT_LINES = [
  'Biscuit leans into your glove.',
  'Admiral lets you do it once.',
  'Mum steadies her shoulder against your knee.',
  'Second Biscuit kicks snow onto your boot.',
  'Ledger watches the trees, never the hill.',
  'Gav thumps his tail twice and waits.',
];

const TIP_LINES = [
  'Admiral pretends he does not know you.',
  'Second Biscuit considers the snow satisfactory.',
  'Gav has already turned back towards the track.',
  'Mum waits without comment.',
];

export function createStrips() {
  const elErrand = document.getElementById('strip-errand');
  const elTime = document.getElementById('strip-time');
  const elAction = document.getElementById('strip-action');
  const elSpeech = document.getElementById('strip-speech');
  const elSpeechName = document.getElementById('speech-name');
  const elSpeechText = document.getElementById('speech-text');
  const elMenu = document.getElementById('strip-menu');
  const elMenuItems = [...document.querySelectorAll('#menu-list .menu-item')];

  let drivingQuiet = 0;
  let speechTimer = 0;
  let lastTipped = false;
  let lastPatTimer = 0;
  let lastFinished = false;
  let menuOpen = false;
  let menuIndex = 0;
  let tipCount = 0;

  function showSpeech(name, line, secs = 3.2) {
    elSpeechName.textContent = name;
    elSpeechText.textContent = line;
    elSpeech.hidden = false;
    speechTimer = secs;
  }

  function hideSpeech() {
    elSpeech.hidden = true;
    speechTimer = 0;
  }

  function setMenuOpen(open) {
    menuOpen = open;
    elMenu.hidden = !open;
    if (open) renderMenu();
  }

  function renderMenu() {
    elMenuItems.forEach((btn, i) => {
      btn.classList.toggle('selected', i === menuIndex);
      btn.setAttribute('aria-current', i === menuIndex ? 'true' : 'false');
    });
  }

  function moveMenu(dir) {
    menuIndex = (menuIndex + dir + elMenuItems.length) % elMenuItems.length;
    renderMenu();
  }

  function getSelectedAction() {
    return elMenuItems[menuIndex]?.dataset.action || 'resume';
  }

  function update(player, auto, dt, opts = {}) {
    // Tip-over dry husky remark (happens once on hitting a tree)
    if (player.tipped > 0 && !lastTipped) {
      const line = TIP_LINES[tipCount % TIP_LINES.length];
      tipCount++;
      showSpeech('The Team', line, 2.2);
    }
    lastTipped = player.tipped > 0;

    // Patting a husky
    if (player.patTimer > lastPatTimer) {
      const dog = player.dogs[player.patDogIndex];
      const line = PAT_LINES[player.patDogIndex % PAT_LINES.length];
      showSpeech(dog.displayName, line, 2.6);
    }
    lastPatTimer = player.patTimer;

    // Reaching the Gate at the end of the Long Run
    if (player.finished && !lastFinished && !auto.active) {
      showSpeech('The Gate', `Down the Long Run in ${player.finishTime.toFixed(1)} seconds. Press R to run again.`, 6.0);
    }
    lastFinished = player.finished;

    if (speechTimer > 0) {
      speechTimer = Math.max(0, speechTimer - dt);
      if (speechTimer === 0) hideSpeech();
    }

    // Driving fade: all roaming HUD fades out smoothly after 3 seconds of driving (Section 3.6)
    const driving = player.speed > 5.0 && !menuOpen && !player.finished;
    if (driving) drivingQuiet += dt;
    else drivingQuiet = 0;

    const fadeOut = auto.active || drivingQuiet > 3.0;

    // Errand strip (<= 6 words)
    if (auto.active) {
      elErrand.textContent = 'Watch me play';
      elErrand.classList.toggle('faded', drivingQuiet > 2.2);
    } else if (player.finished) {
      elErrand.textContent = 'The gate stays shut';
      elErrand.classList.remove('faded');
    } else {
      elErrand.textContent = 'Down the Long Run';
      elErrand.classList.toggle('faded', fadeOut);
    }

    // Time strip (carved sun + label)
    elTime.classList.toggle('faded', fadeOut);

    // Contextual action strip (at most 1 action, hidden while driving fast or in watch-me-play)
    if (!auto.active && !menuOpen && player.speed < 3.2 && player.tipped <= 0) {
      const nextDog = player.dogs[(player.patDogIndex + 1) % player.dogs.length];
      elAction.textContent = player.finished ? 'R  Run again' : `E  Pat ${nextDog.displayName}`;
      elAction.hidden = false;
      elAction.classList.remove('faded');
    } else {
      elAction.hidden = true;
    }

    // Sync menu labels (e.g. Watch me play toggle, Softer print / No lines)
    if (menuOpen && opts.printModeLabel) {
      const pBtn = document.querySelector('#menu-list [data-action="lines"]');
      if (pBtn) pBtn.textContent = `Print lines: ${opts.printModeLabel}`;
      const aBtn = document.querySelector('#menu-list [data-action="auto"]');
      if (aBtn) aBtn.textContent = auto.active ? 'Stop watching' : 'Watch me play (P)';
    }
  }

  return {
    update,
    showSpeech,
    hideSpeech,
    setMenuOpen,
    moveMenu,
    getSelectedAction,
    isMenuOpen: () => menuOpen,
    isSpeechOpen: () => !elSpeech.hidden,
  };
}
