(() => {
  const colors = ['#f5a982','#ffd36b','#7fd0b5','#8bcbe4','#b1a6e8','#f2a0a9','#a8cf72','#7bb7dc'];
  const rainbowColors = ['#ff9b9b','#ffd166','#a5deba','#87cfeb','#aaa1ef','#f1a4c4','#ffbd82'];
  const defaults = [];
  const wheel = document.querySelector('#wheel');
  const ctx = wheel.getContext('2d');
  const wheelStage = document.querySelector('.wheel-stage');
  const list = document.querySelector('#choice-list');
  const form = document.querySelector('#choice-form');
  const input = document.querySelector('#choice-input');
  const count = document.querySelector('#choice-count');
  const spinButton = document.querySelector('#spin-button');
  const hint = document.querySelector('#spin-hint');
  const pepTalkText = document.querySelector('#pep-talk-text');
  const modal = document.querySelector('#result-modal');
  const resultChoice = document.querySelector('#result-choice');
  const retryButton = document.querySelector('#retry-button');
  const toast = document.querySelector('#easter-toast');
  const legendModal = document.querySelector('#legend-modal');
  let choices = [...defaults];
  let rotation = 0;
  let spinning = false;

  // Easter eggs are session-only and each message is shown once.
  const eggState = {
    completedSpins: 0, retryAttempts: 0, sameChoiceStreak: 0, previousChoice: '', wheelTaps: 0,
    spinMessageShown: false, retryMessageShown: false, romanticMessageShown: false,
    favoriteMessageShown: false, capriciousMessageShown: false, rainbowUnlocked: false,
    fortuneMessageShown: false, celebrationShown: false, championMessageShown: false,
    legendUnlocked: false, titleTaps: 0
  };
  const spinMessages = [
    'Amore, ma vuoi decidere o no?',
    'Sono tre volte che ci proviamo...',
    'Forse dovremmo chiedere a qualcun altro.'
  ];
  const encouragements = [
    'Qualunque cosa scegli, può essere quella giusta.',
    'Non serve pensarci all’infinito: scegli ciò che ti fa sorridere.',
    'Fidati di te. La ruota ti dà solo una mano.',
    'Una scelta fatta vale più di mille dubbi.'
  ];
  let previousEncouragement = -1;
  const toastQueue = [];
  let toastTimer = null;

  function showEggToast(message, kind = 'default') {
    toastQueue.push({ message, kind });
    if (!toastTimer) showNextToast();
  }

  function showNextToast() {
    const next = toastQueue.shift();
    if (!next) { toastTimer = null; return; }
    toast.textContent = next.message;
    toast.dataset.kind = next.kind;
    toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible');
      toastTimer = window.setTimeout(() => {
        toastTimer = null;
        showNextToast();
      }, 260);
    }, 3500);
  }

  function openLegend() {
    legendModal.classList.add('open');
    legendModal.setAttribute('aria-hidden', 'false');
    legendModal.querySelector('.legend-close-button').focus();
  }

  function closeLegend() {
    legendModal.classList.remove('open');
    legendModal.setAttribute('aria-hidden', 'true');
    document.querySelector('.brand').focus();
  }

  function updateEncouragement() {
    const options = encouragements.map((_, index) => index).filter(index => index !== previousEncouragement);
    previousEncouragement = options[Math.floor(Math.random() * options.length)];
    pepTalkText.textContent = encouragements[previousEncouragement];
  }

  function drawWheel() {
    const size = wheel.width;
    const center = size / 2;
    const radius = center - 12;
    ctx.clearRect(0, 0, size, size);
    if (!choices.length) {
      ctx.beginPath(); ctx.arc(center, center, radius, 0, Math.PI * 2); ctx.fillStyle = '#f0edf5'; ctx.fill();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#75888a'; ctx.font = '700 38px "Trebuchet MS", sans-serif'; ctx.fillText('Inserisci almeno', center, center - 42);
      ctx.fillStyle = '#45ad9c'; ctx.font = '900 60px "Trebuchet MS", sans-serif'; ctx.fillText('2 opzioni!', center, center + 3);
      ctx.fillStyle = '#75888a'; ctx.font = '600 32px "Trebuchet MS", sans-serif'; ctx.fillText('e facciamo girare!', center, center + 48);
      return;
    }
    const slice = Math.PI * 2 / choices.length;
    const wheelColors = eggState.rainbowUnlocked ? rainbowColors : colors;
    choices.forEach((choice, index) => {
      const start = -Math.PI / 2 + index * slice;
      const end = start + slice;
      ctx.beginPath(); ctx.moveTo(center, center); ctx.arc(center, center, radius, start, end); ctx.closePath();
      ctx.fillStyle = wheelColors[index % wheelColors.length]; ctx.fill();
      ctx.strokeStyle = '#fffdf8'; ctx.lineWidth = 4; ctx.stroke();
      ctx.save(); ctx.translate(center, center); ctx.rotate(start + slice / 2);
      const maxWidth = radius * .62;
      let label = choice;
      ctx.font = `700 ${choices.length > 10 ? 17 : 20}px "DM Sans", sans-serif`;
      while (ctx.measureText(label).width > maxWidth && label.length > 4) label = `${label.slice(0, -2)}…`;
      ctx.fillStyle = '#29424a'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
      ctx.fillText(label, radius - 25, 0, maxWidth); ctx.restore();
    });
    ctx.beginPath(); ctx.arc(center, center, radius, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 11; ctx.stroke();
  }

  function renderList() {
    list.replaceChildren();
    count.textContent = choices.length;
    choices.forEach((choice, index) => {
      const item = document.createElement('li'); item.className = 'choice-item';
      const label = document.createElement('span'); label.className = 'choice-label'; label.textContent = choice;
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'remove-button'; remove.textContent = '×';
      remove.setAttribute('aria-label', `Rimuovi ${choice}`);
      remove.addEventListener('click', () => { choices.splice(index, 1); render(); });
      item.append(label, remove); list.append(item);
    });
    if (!choices.length) { const empty = document.createElement('li'); empty.className = 'empty-list'; empty.textContent = 'Qui compariranno le tue idee! Aggiungine almeno due per iniziare ✨'; list.append(empty); }
    spinButton.disabled = spinning || choices.length < 2;
    hint.textContent = choices.length < 2 ? 'Aggiungi almeno 2 alternative per iniziare.' : 'La fortuna ama le opzioni!';
    wheelStage.classList.toggle('is-empty', choices.length === 0);
    wheel.setAttribute('aria-label', choices.length ? `Ruota con ${choices.length} alternative` : 'Ruota vuota');
    drawWheel();
  }
  function render() { renderList(); }
  function openResult(index) {
    resultChoice.textContent = choices[index];
    const isFortune = choices[index].trim().toLocaleLowerCase('it') === 'fortuna';
    modal.classList.toggle('fortune-win', isFortune);
    if (isFortune && !eggState.fortuneMessageShown) {
      eggState.fortuneMessageShown = true;
      showEggToast('Colpo di fortuna! 🍀', 'fortune');
    }
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
    retryButton.focus();
  }
  function closeResult() { modal.classList.remove('open', 'fortune-win'); modal.setAttribute('aria-hidden', 'true'); spinButton.focus(); }
  function spin() {
    if (spinning || choices.length < 2) return;
    spinning = true; spinButton.disabled = true;
    const index = Math.floor(Math.random() * choices.length);
    const slice = 360 / choices.length;
    const centerAngle = index * slice + slice / 2;
    const current = ((rotation % 360) + 360) % 360;
    // Canvas segment zero starts at -90°; align the selected segment's center with the top pointer.
    const desired = ((360 - centerAngle) % 360 + 360) % 360;
    const delta = (desired - current + 360) % 360;
    rotation += 360 * 6 + delta;
    wheel.style.transform = `rotate(${rotation}deg)`;
    wheel.addEventListener('transitionend', function done(event) {
      if (event.propertyName !== 'transform') return;
      wheel.removeEventListener('transitionend', done);
      spinning = false;
      eggState.completedSpins += 1;
      const selectedChoice = choices[index].trim().toLocaleLowerCase('it');
      eggState.sameChoiceStreak = selectedChoice === eggState.previousChoice ? eggState.sameChoiceStreak + 1 : 1;
      eggState.previousChoice = selectedChoice;
      if (eggState.sameChoiceStreak >= 3 && !eggState.favoriteMessageShown) {
        eggState.favoriteMessageShown = true;
        showEggToast('Ok, ho capito: vuoi proprio questo!', 'favorite');
      }
      if (eggState.completedSpins >= 3 && !eggState.spinMessageShown) {
        eggState.spinMessageShown = true;
        const message = spinMessages[Math.floor(Math.random() * spinMessages.length)];
        showEggToast(message, 'tease');
      }
      if (eggState.completedSpins >= 10 && !eggState.championMessageShown) {
        eggState.championMessageShown = true;
        showEggToast('Campionessa olimpica di indecisione! 🏅', 'champion');
      }
      updateEncouragement();
      render(); openResult(index);
    });
  }
  form.addEventListener('submit', event => {
    event.preventDefault(); const value = input.value.trim();
    if (!value) { input.focus(); return; }
    if (value.toLocaleLowerCase('it') === 'ti amo') {
      input.value = '';
      if (!eggState.romanticMessageShown) {
        eggState.romanticMessageShown = true;
        showEggToast('Comunque la scelta migliore sono sempre io ❤️', 'romantic');
      }
      return;
    }
    if (choices.some(choice => choice.toLocaleLowerCase('it') === value.toLocaleLowerCase('it'))) {
      input.setCustomValidity('Questa alternativa è già presente.'); input.reportValidity(); input.addEventListener('input', () => input.setCustomValidity(''), { once: true }); return;
    }
    choices.push(value); input.value = ''; render(); input.focus();
  });
  spinButton.addEventListener('click', spin);
  retryButton.addEventListener('click', () => {
    eggState.retryAttempts += 1;
    if (eggState.retryAttempts >= 5 && !eggState.retryMessageShown) {
      eggState.retryMessageShown = true;
      showEggToast('Il problema non è la ruota. Sei tu.', 'tease');
    }
    if (eggState.retryAttempts >= 10 && !eggState.capriciousMessageShown) {
      eggState.capriciousMessageShown = true;
      showEggToast('La ruota ha perso la pazienza… 😤', 'capricious');
    }
    closeResult(); spin();
  });
  document.querySelector('#accept-button').addEventListener('click', () => {
    showEggToast('Grande, scelta fatta! 🎉', 'celebration');
    closeResult();
  });
  modal.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', closeResult));
  legendModal.querySelectorAll('[data-legend-close]').forEach(button => button.addEventListener('click', closeLegend));
  document.querySelector('.brand').addEventListener('click', event => {
    event.preventDefault();
    if (eggState.legendUnlocked) return;
    eggState.titleTaps += 1;
    if (eggState.titleTaps === 7) {
      eggState.legendUnlocked = true;
      openLegend();
    }
  });
  wheelStage.addEventListener('click', () => {
    if (spinning || choices.length < 2 || eggState.rainbowUnlocked) return;
    eggState.wheelTaps += 1;
    if (eggState.wheelTaps >= 4) {
      eggState.rainbowUnlocked = true;
      wheelStage.classList.add('rainbow-mode');
      render();
      showEggToast('Modalità arcobaleno sbloccata! 🌈', 'rainbow');
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (legendModal.classList.contains('open')) closeLegend();
    else if (modal.classList.contains('open')) closeResult();
  });
  updateEncouragement();
  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(error => {
        console.error('Registrazione PWA non riuscita:', error);
      });
    }, { once: true });
  }
})();
