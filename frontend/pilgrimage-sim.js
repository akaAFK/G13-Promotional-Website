/* G13 "The Pilgrimage" ML Survival Simulator + Static GitHub Pages Client Fallback. */
(() => {
  const root = document.getElementById('pilgrimageSim');
  if (!root) return;

  const CHARACTERS = {
    captain: {
      id: 'captain',
      name: 'THE CAPTAIN',
      role: 'Brawler / Lead',
      specialty: 'Dirty hand-to-hand, dodges, improvised weapons, spark of magic',
      melee: 9, engineering: 3, stealth: 5, magic: 3, logistics: 6, noise: 6,
    },
    tim: {
      id: 'tim',
      name: 'TIM',
      role: 'Engineer / Tactician',
      specialty: 'Carpentry, steam traps, scrap artifacts, molotovs & grenades',
      melee: 4, engineering: 10, stealth: 6, magic: 5, logistics: 6, noise: 5,
    },
    pistachio: {
      id: 'pistachio',
      name: 'PISTACHIO (ФИСТАШКА)',
      role: 'Fallen Noble / Mage',
      specialty: 'Ranged magic, crystal processors, corpse & tech dissection',
      melee: 3, engineering: 7, stealth: 5, magic: 10, logistics: 4, noise: 4,
    },
    kevin: {
      id: 'kevin',
      name: 'KEVIN',
      role: 'Scout / Saboteur',
      specialty: 'Knife, bow, stealth, sabotage, demolition & recon',
      melee: 6, engineering: 5, stealth: 10, magic: 2, logistics: 5, noise: 1,
    },
    pete: {
      id: 'pete',
      name: 'PETE (ПИТ)',
      role: 'Heavy / Quartermaster',
      specialty: 'Two-handed greatsword, trade, supplies & loud anchor',
      melee: 9, engineering: 3, stealth: 2, magic: 1, logistics: 10, noise: 8,
    },
    dusya: {
      id: 'dusya',
      name: 'GRANDMA DUSYA',
      role: 'Pyromancer / Steam Vet',
      specialty: 'Fearless arson, fire magic & unstable steam instincts',
      melee: 4, engineering: 6, stealth: 2, magic: 10, logistics: 5, noise: 9,
    },
  };

  const ROUTES = {
    cavern_exit: { label: 'Sanctuary Breach', baseSurvival: 68, baseInjury: 28 },
    ash_settlements: { label: 'Ash Settlements', baseSurvival: 60, baseInjury: 35 },
    steam_viaduct: { label: 'Steam Viaduct', baseSurvival: 52, baseInjury: 44 },
    slaver_convoy: { label: 'Slaver & Corp Convoy', baseSurvival: 45, baseInjury: 51 },
  };

  const TACTICS = {
    assault: 'Open Assault',
    stealth: 'Stealth & Sabotage',
    extortion: 'Extortion & Deals',
    vigilante: 'Brutal Justice',
  };

  const THREATS = {
    patrols: 'Armed Patrols',
    traps: 'Steam Traps & Mines',
    slavers: 'Slaver Raiders',
    adaptive_armor: 'Adaptive Enforcers',
  };

  const OUTCOMES = {
    BREAKTHROUGH: {
      title: 'CLEAN BREAKTHROUGH',
      summary: 'The squad punches through the surface perimeter intact, claiming salvage and keeping initiative.',
    },
    BLOODY_SURVIVAL: {
      title: 'BLOODY SURVIVAL',
      summary: 'You reach the next sector battered and short on mercy, leaving scorched earth behind.',
    },
    CRIPPLED_RETREAT: {
      title: 'CRIPPLED RETREAT',
      summary: 'Heavy resistance forces a desperate pullback; injuries mount and supplies bleed dry.',
    },
    WIPEOUT: {
      title: 'SWALLOWED BY THE SURFACE',
      summary: 'The raid collapses under crossfire and attrition — few if any crawl back to the dark.',
    },
  };

  const clamp = (v, min = 0, max = 100) => Math.max(min, Math.min(max, v));

  function computeSquadStats(members, focus, supply, ruthless) {
    const picked = members.length ? members : ['captain', 'tim', 'kevin'];
    const profiles = picked.map((id) => CHARACTERS[id]).filter(Boolean);
    const count = profiles.length;
    const stats = {};

    ['melee', 'engineering', 'stealth', 'magic', 'logistics'].forEach((axis) => {
      const vals = profiles.map((p) => p[axis]);
      const specialist = Math.max(...vals) * 6.0;
      const average = (vals.reduce((acc, v) => acc + v, 0) / count) * 3.4;
      const depthBonus = Math.min(count, 4) * 2.2;
      let raw = specialist + average + depthBonus;
      if (focus === axis) raw += 12.0;
      else if (focus !== 'balanced') raw -= 2.5;
      if (axis === 'logistics') raw = raw * 0.78 + supply * 0.25;
      stats[axis] = Number(clamp(raw, 8, 99).toFixed(1));
    });

    const noises = profiles.map((p) => p.noise);
    let noise = Math.max(...noises) * 5.8 + (noises.reduce((a, b) => a + b, 0) / count) * 3.8 + Math.max(0, count - 3) * 3.5;
    if (focus === 'stealth') noise -= 10;
    if (picked.includes('kevin')) noise -= 6.5;
    stats.noise = Number(clamp(noise, 5, 98).toFixed(1));

    return {
      members: picked,
      count,
      stats,
      supply,
      ruthless,
    };
  }

  function clientFallbackPredict(payload) {
    const { members, count, stats, supply, ruthless } = computeSquadStats(
      payload.members,
      payload.focus,
      payload.supply_reserve,
      payload.ruthlessness
    );
    const has = (id) => members.includes(id);
    const tactic = payload.tactic;
    const route = payload.route;
    const threat = payload.threat;

    const routeMeta = ROUTES[route] || ROUTES.ash_settlements;
    let surv = routeMeta.baseSurvival;
    let injury = routeMeta.baseInjury;

    if (count === 1) { surv -= 18; injury += 14; }
    else if (count === 2) { surv -= 5; injury += 4; }
    else if (count === 3 || count === 4) { surv += 5.5; }
    else {
      surv += 7.5;
      if (supply < 45) { surv -= (45 - supply) * 0.25; injury += 6; }
    }

    if (tactic === 'assault') {
      surv += (stats.melee - 55) * 0.34 + (stats.magic - 50) * 0.24;
      injury += 10 - (stats.melee - 50) * 0.14;
      if (has('captain') && has('pete')) surv += 5.5;
      if (has('dusya')) { surv += 4.5; injury += 3.5; }
    } else if (tactic === 'stealth') {
      surv += (stats.stealth - 50) * 0.44 + (stats.engineering - 50) * 0.16 - (stats.noise - 42) * 0.34;
      injury -= (stats.stealth - 50) * 0.22;
      if (has('kevin')) { surv += 8; injury -= 6; }
      if (has('dusya') && route !== 'slaver_convoy') { surv -= 9.5; injury += 7; }
      if (has('pete')) surv -= 4.5;
    } else if (tactic === 'extortion') {
      surv += (stats.logistics - 50) * 0.36 + (stats.melee - 50) * 0.14;
      if (route === 'ash_settlements') surv += 9.5;
      else if (route === 'steam_viaduct') surv -= 7;
      if (has('pete') && has('captain')) surv += 7;
      if (supply < 30) { surv -= 11; injury += 8; }
      injury -= 4.5;
    } else if (tactic === 'vigilante') {
      surv += (stats.melee - 50) * 0.22 + (stats.magic - 50) * 0.22 + (ruthless - 50) * 0.22;
      injury += 8.5;
      if (has('captain') && has('pistachio')) surv += 5;
      if (ruthless < 35) surv -= 8.5;
    }

    if (threat === 'patrols') {
      surv += (stats.stealth - 50) * 0.18 + (stats.melee - 50) * 0.16;
      if (tactic === 'stealth' && has('kevin')) surv += 5;
    } else if (threat === 'traps') {
      surv += (stats.engineering - 50) * 0.42 + (stats.stealth - 50) * 0.14;
      if (has('tim')) { surv += 8.5; injury -= 7.5; }
      if (stats.engineering < 42) { surv -= 11; injury += 12; }
    } else if (threat === 'slavers') {
      surv += (stats.melee - 50) * 0.2 + (stats.logistics - 50) * 0.14;
      if (tactic === 'extortion') surv += 4.5;
      if (has('pete')) surv += 4.5;
      if (ruthless > 65) surv += 4;
    } else if (threat === 'adaptive_armor') {
      const armorBreak = Math.max(stats.magic, stats.engineering);
      surv += (armorBreak - 55) * 0.42;
      if (has('pistachio')) surv += 7.5;
      if (has('tim')) surv += 5.5;
      if (tactic === 'assault' && armorBreak < 58) { surv -= 14; injury += 13; }
    }

    surv += (supply - 50) * 0.18;
    injury -= (supply - 50) * 0.16;
    if (has('tim') && has('dusya')) surv += 4.5;
    if (has('pistachio') && has('tim')) surv += 4;

    surv = Number(clamp(surv, 4, 96).toFixed(1));
    injury = Number(clamp(injury + (65 - surv) * 0.42, 6, 95).toFixed(1));
    const lossRisk = Number(clamp((100 - surv) * 0.72 + injury * 0.18 - count * 1.5, 3, 94).toFixed(1));

    let verdictCode = 'WIPEOUT';
    if (surv >= 74) verdictCode = 'BREAKTHROUGH';
    else if (surv >= 52) verdictCode = 'BLOODY_SURVIVAL';
    else if (surv >= 30) verdictCode = 'CRIPPLED_RETREAT';

    const factors = [];
    if (tactic === 'stealth' && has('kevin') && stats.noise <= 56) {
      factors.push({ label: 'Kevin scouts traps & silent lanes', delta: '+12%', tone: 'positive' });
    }
    if (tactic === 'stealth' && has('dusya') && route !== 'slaver_convoy') {
      factors.push({ label: "Grandma Dusya's fire chaos draws patrols", delta: '-10%', tone: 'risk' });
    }
    if (threat === 'traps') {
      if (has('tim') || stats.engineering >= 68) {
        factors.push({ label: "Tim's field engineering disarms steam traps", delta: '+11%', tone: 'positive' });
      } else {
        factors.push({ label: 'Low engineering leaves boiler mines lethal', delta: '-12%', tone: 'risk' });
      }
    }
    if (threat === 'adaptive_armor') {
      if (has('pistachio') || stats.magic >= 68) {
        factors.push({ label: "Pistachio's crystal arcana cracks adaptive plates", delta: '+10%', tone: 'positive' });
      } else if (tactic === 'assault') {
        factors.push({ label: 'Adaptive patrols counter pure melee assault', delta: '-14%', tone: 'risk' });
      }
    }
    if (tactic === 'extortion' && has('pete') && route === 'ash_settlements') {
      factors.push({ label: 'Pete leverages trade & intimidation in settlements', delta: '+11%', tone: 'positive' });
    }
    if (has('tim') && has('dusya')) {
      factors.push({ label: 'Tim + Dusya steam-ignition combo', delta: '+6%', tone: 'positive' });
    }
    if (has('captain') && (tactic === 'assault' || tactic === 'vigilante')) {
      factors.push({ label: 'Captain improvises room weapons & finishing strikes', delta: '+7%', tone: 'positive' });
    }
    if (count === 1) {
      factors.push({ label: 'Lone operative lacks flank support', delta: '-18%', tone: 'risk' });
    } else if (supply < 35) {
      factors.push({ label: 'Scarce scrap, bandages & crystal reserves', delta: '-9%', tone: 'risk' });
    }
    if (!factors.length) {
      factors.push({ label: 'Balanced crew footing across surface perils', delta: '+4%', tone: 'positive' });
    }

    const s1Detail = has('kevin') && tactic === 'stealth'
      ? 'Kevin slips ahead of the lantern line, marking rusted grates and silencing the outer sentry.'
      : has('tim')
        ? 'Tim rigs a scrap pressure bypass on the shaft gate, opening a side crawl into the dark.'
        : 'The crew climbs out of the old sanctuary shaft with weapons drawn and oil lamps shuttered.';

    let s2Detail;
    if (threat === 'adaptive_armor' && (has('pistachio') || has('tim'))) {
      s2Detail = `${THREATS[threat]} close in along ${routeMeta.label}. ${has('pistachio') ? 'Pistachio' : 'Tim'} shatters their helmeted formation with crystal and blast charges.`;
    } else if (tactic === 'extortion' && has('pete')) {
      s2Detail = `Pete slams his greatsword onto the barter table in ${routeMeta.label}, forcing smugglers to yield safe passage.`;
    } else if (has('dusya')) {
      s2Detail = `Under ${TACTICS[tactic]}, Grandma Dusya turns ${routeMeta.label} into an inferno, scattering ${THREATS[threat].toLowerCase()}.`;
    } else {
      s2Detail = `Clashing with ${THREATS[threat].toLowerCase()} along ${routeMeta.label} under ${TACTICS[tactic].toLowerCase()}, every broken bottle and blade counts.`;
    }

    const s3Map = {
      BREAKTHROUGH: { status: 'SUCCESS', detail: `Breach secured (${surv}% survival). Salvage recovered and crew cohesion intact.` },
      BLOODY_SURVIVAL: { status: 'COSTLY', detail: `Scraped through (${surv}% survival). Wounds need stitching and mercy stayed buried.` },
      CRIPPLED_RETREAT: { status: 'CRITICAL', detail: `Pinned under crossfire (${surv}% survival). The crew drags casualties back toward the tunnels.` },
      WIPEOUT: { status: 'FAILED', detail: `Overwhelmed (${surv}% survival). Surface patrols and traps seal the exit above the sanctuary.` },
    };

    return {
      survival_probability: surv,
      injury_risk: injury,
      loss_risk: lossRisk,
      verdict_code: verdictCode,
      verdict_title: OUTCOMES[verdictCode].title,
      verdict_summary: OUTCOMES[verdictCode].summary,
      squad: { members: members.map((id) => CHARACTERS[id]), stats },
      factors: factors.slice(0, 5),
      stages: [
        { stage: '01 / ASCENT', title: 'LEAVING THE SANCTUARY', status: 'CLEARED', detail: s1Detail },
        { stage: '02 / CONTACT', title: routeMeta.label.toUpperCase(), status: 'ENGAGED', detail: s2Detail },
        { stage: '03 / VERDICT', title: OUTCOMES[verdictCode].title, status: s3Map[verdictCode].status, detail: s3Map[verdictCode].detail },
      ],
      model_info: { source: 'client-surrogate-fallback' },
    };
  }

  // --- DOM references ---
  const squadButtons = Array.from(root.querySelectorAll('[data-sim-member]'));
  const tacticButtons = Array.from(root.querySelectorAll('[data-sim-tactic]'));
  const routeSelect = document.getElementById('simRoute');
  const threatSelect = document.getElementById('simThreat');
  const focusSelect = document.getElementById('simFocus');
  const supplyInput = document.getElementById('simSupply');
  const ruthlessInput = document.getElementById('simRuthless');
  const supplyVal = document.getElementById('simSupplyVal');
  const ruthlessVal = document.getElementById('simRuthlessVal');
  const runBtn = document.getElementById('simRunBtn');
  const memberHint = document.getElementById('simMemberHint');

  const meterMelee = document.getElementById('meterMelee');
  const meterEng = document.getElementById('meterEng');
  const meterStealth = document.getElementById('meterStealth');
  const meterMagic = document.getElementById('meterMagic');
  const meterLogistics = document.getElementById('meterLogistics');

  const modelBadge = document.getElementById('simModelBadge');
  const survivalEl = document.getElementById('simSurvivalScore');
  const survivalBar = document.getElementById('simSurvivalBar');
  const injuryEl = document.getElementById('simInjuryRisk');
  const lossEl = document.getElementById('simLossRisk');
  const verdictEl = document.getElementById('simVerdictTitle');
  const summaryEl = document.getElementById('simVerdictSummary');
  const factorsEl = document.getElementById('simFactors');
  const stagesEl = document.getElementById('simStages');

  const simState = {
    members: ['captain', 'tim', 'kevin'],
    tactic: 'stealth',
    route: 'ash_settlements',
    threat: 'patrols',
    focus: 'balanced',
    supply_reserve: 65,
    ruthlessness: 55,
  };

  function updateMeters() {
    const { stats } = computeSquadStats(
      simState.members,
      simState.focus,
      simState.supply_reserve,
      simState.ruthlessness
    );
    const bindMeter = (el, val) => {
      if (!el) return;
      el.style.width = `${Math.round(val)}%`;
      el.parentElement?.previousElementSibling?.querySelector('b')?.replaceChildren(
        document.createTextNode(`${Math.round(val)}`)
      );
    };
    bindMeter(meterMelee, stats.melee);
    bindMeter(meterEng, stats.engineering);
    bindMeter(meterStealth, stats.stealth);
    bindMeter(meterMagic, stats.magic);
    bindMeter(meterLogistics, stats.logistics);
  }

  function renderPrediction(result) {
    const surv = Math.round(result.survival_probability);
    const inj = Math.round(result.injury_risk);
    const loss = Math.round(result.loss_risk);

    survivalEl.textContent = `${surv}%`;
    survivalEl.dataset.tier = surv >= 74 ? 'high' : surv >= 52 ? 'mid' : 'low';
    if (survivalBar) {
      survivalBar.style.width = `${surv}%`;
      survivalBar.dataset.tier = survivalEl.dataset.tier;
    }
    injuryEl.textContent = `${inj}%`;
    lossEl.textContent = `${loss}%`;
    verdictEl.textContent = result.verdict_title;
    summaryEl.textContent = result.verdict_summary;

    const isLive = result.model_info?.source === 'scikit-learn-api';
    modelBadge.textContent = isLive
      ? 'LIVE ML API · SCIKIT-LEARN'
      : 'OFFLINE SURROGATE MODEL · STATIC DEMO';
    modelBadge.classList.toggle('is-live', isLive);

    factorsEl.innerHTML = '';
    (result.factors || []).forEach((factor) => {
      const item = document.createElement('li');
      item.className = `sim-factor sim-factor--${factor.tone === 'risk' ? 'risk' : 'positive'}`;
      const label = document.createElement('span');
      label.textContent = factor.label;
      const delta = document.createElement('strong');
      delta.textContent = factor.delta;
      item.append(label, delta);
      factorsEl.appendChild(item);
    });

    stagesEl.innerHTML = '';
    (result.stages || []).forEach((st) => {
      const card = document.createElement('div');
      card.className = 'sim-stage';
      const head = document.createElement('div');
      head.className = 'sim-stage__head';
      const num = document.createElement('span');
      num.textContent = st.stage;
      const status = document.createElement('em');
      status.className = `sim-stage__status is-${String(st.status || '').toLowerCase()}`;
      status.textContent = st.status;
      head.append(num, status);

      const title = document.createElement('strong');
      title.textContent = st.title;
      const detail = document.createElement('p');
      detail.textContent = st.detail;
      card.append(head, title, detail);
      stagesEl.appendChild(card);
    });
  }

  async function executeForecast(preferNetwork = true) {
    const payload = { ...simState };
    runBtn.disabled = true;
    runBtn.dataset.loading = 'true';

    if (preferNetwork && window.G13Api?.predictPilgrimage) {
      try {
        const live = await window.G13Api.predictPilgrimage(payload);
        renderPrediction(live);
        runBtn.disabled = false;
        delete runBtn.dataset.loading;
        return;
      } catch (err) {
        if (!err.isUnavailable) {
          summaryEl.textContent = `ML forecast fallback activated (${err.message}).`;
        }
      }
    }

    const fallback = clientFallbackPredict(payload);
    renderPrediction(fallback);
    runBtn.disabled = false;
    delete runBtn.dataset.loading;
  }

  squadButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.simMember;
      const exists = simState.members.includes(id);
      if (exists && simState.members.length === 1) {
        if (memberHint) memberHint.textContent = 'AT LEAST ONE SURVIVOR MUST LEAD THE PILGRIMAGE.';
        return;
      }
      if (memberHint) memberHint.textContent = 'PICK 1 TO 6 SURVIVORS TO SHAPE SQUAD CAPABILITIES.';
      simState.members = exists
        ? simState.members.filter((m) => m !== id)
        : [...simState.members, id];
      btn.classList.toggle('is-selected', !exists);
      btn.setAttribute('aria-pressed', String(!exists));
      updateMeters();
    });
  });

  tacticButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      simState.tactic = btn.dataset.simTactic;
      tacticButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-selected', active);
        b.setAttribute('aria-pressed', String(active));
      });
    });
  });

  if (routeSelect) routeSelect.addEventListener('change', () => { simState.route = routeSelect.value; });
  if (threatSelect) threatSelect.addEventListener('change', () => { simState.threat = threatSelect.value; });
  if (focusSelect) focusSelect.addEventListener('change', () => { simState.focus = focusSelect.value; updateMeters(); });

  if (supplyInput) {
    supplyInput.addEventListener('input', () => {
      simState.supply_reserve = Number(supplyInput.value);
      if (supplyVal) supplyVal.textContent = `${simState.supply_reserve}%`;
      updateMeters();
    });
  }

  if (ruthlessInput) {
    ruthlessInput.addEventListener('input', () => {
      simState.ruthlessness = Number(ruthlessInput.value);
      if (ruthlessVal) ruthlessVal.textContent = `${simState.ruthlessness}%`;
    });
  }

  runBtn.addEventListener('click', () => executeForecast(true));

  updateMeters();
  renderPrediction(clientFallbackPredict({ ...simState }));
  executeForecast(true);
})();
