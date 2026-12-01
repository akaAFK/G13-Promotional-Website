/* G13 MVP wiring: signup, Stripe checkout flow, ML squad recommender (with static fallback), streaming lore chat. */
(() => {
  const api = window.G13Api;
  const catalog = window.G13Catalog || { EDITION_PRICES: {}, ROSTER: [], formatPrice: (c) => `$${(c / 100).toFixed(2)}` };
  if (!api) return;

  const setMessage = catalog.setMessage || ((el, text, state) => {
    if (!el) return;
    el.textContent = text;
    el.className = `form-message${state ? ` ${state}` : ''}`;
  });

  // --- Playtest signup -> PostgreSQL + welcome email (graceful static fallback) ---
  const signupForm = document.getElementById('signupForm');
  const emailInput = document.getElementById('emailInput');
  const formMessage = document.getElementById('formMessage');

  if (signupForm && emailInput && formMessage) {
    signupForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!emailInput.checkValidity()) {
        setMessage(formMessage, 'ENTER A VALID EMAIL ADDRESS TO JOIN THE LIST.', 'error');
        emailInput.focus();
        return;
      }
      setMessage(formMessage, 'SENDING SIGNAL...');
      try {
        await api.subscribe(emailInput.value.trim());
        setMessage(formMessage, 'YOU ARE ON THE LIST. WATCH THE DARK FOR A SIGNAL.', 'success');
        signupForm.reset();
      } catch (error) {
        if (error.isUnavailable) {
          const saved = JSON.parse(localStorage.getItem('g13_playtest_demo') || '[]');
          saved.push({ email: emailInput.value.trim(), ts: new Date().toISOString() });
          localStorage.setItem('g13_playtest_demo', JSON.stringify(saved.slice(-10)));
          setMessage(formMessage, 'STATIC DEMO MODE: EMAIL QUEUED LOCALLY (START BACKEND FOR DB SYNC).', 'success');
          signupForm.reset();
        } else {
          setMessage(formMessage, `SIGNAL FAILED: ${error.message}`, 'error');
        }
      }
    });
  }

  // --- Stripe Pre-order / Editions / Merch / Support ---
  const preorderForm = document.getElementById('preorderForm');
  const preorderEmail = document.getElementById('preorderEmail');
  const preorderEdition = document.getElementById('preorderEdition');
  const preorderFlow = document.getElementById('preorderFlow');
  const preorderSubmitBtn = document.getElementById('preorderSubmitBtn');
  const preorderMessage = document.getElementById('preorderMessage');
  const catalogCards = Array.from(document.querySelectorAll('#preorderCatalog .edition-card'));
  const stripeModeBadge = document.getElementById('stripeModeBadge');
  const returnBanner = document.getElementById('paymentReturnBanner');

  const EDITION_PRICES = catalog.EDITION_PRICES;
  let activeEdition = (preorderEdition && preorderEdition.value) || 'STANDARD';

  function updateEditionUI(code, priceCents) {
    activeEdition = code;
    if (preorderEdition) preorderEdition.value = code;
    const cents = Number(priceCents || EDITION_PRICES[code] || 1999);
    if (preorderSubmitBtn) {
      preorderSubmitBtn.innerHTML = `PAY WITH STRIPE — ${catalog.formatPrice(cents)} <span>↗</span>`;
    }
    catalogCards.forEach((card) => {
      const selected = card.dataset.edition === code;
      card.classList.toggle('is-selected', selected);
      card.setAttribute('aria-checked', String(selected));
    });
  }

  catalogCards.forEach((card) => {
    card.addEventListener('click', () => {
      updateEditionUI(card.dataset.edition, card.dataset.price);
    });
  });

  // Show clear feedback when returning from Stripe checkout (?payment=success|cancel|error)
  (function checkReturnStatus() {
    if (!returnBanner) return;
    const params = new URLSearchParams(window.location.search);
    const paymentState = params.get('payment');
    const orderId = params.get('order_id');
    if (!paymentState) return;

    returnBanner.hidden = false;
    if (paymentState === 'success') {
      returnBanner.className = 'payment-return-banner is-success';
      returnBanner.textContent = `PAYMENT CONFIRMED${orderId ? ` (ORDER ${orderId.slice(0, 8).toUpperCase()})` : ''}. YOUR DESCENT IS BOOKED.`;
    } else if (paymentState === 'cancel') {
      returnBanner.className = 'payment-return-banner is-cancel';
      returnBanner.textContent = 'CHECKOUT CANCELLED — NO CHARGE WAS MADE. PICK A PACK BELOW TO RETRY.';
    } else {
      returnBanner.className = 'payment-return-banner is-error';
      returnBanner.textContent = 'PAYMENT DID NOT COMPLETE. PLEASE TRY AGAIN OR USE TEST CARD 4242 4242 4242 4242.';
    }
  })();

  // Probe backend payment mode silently so static GitHub Pages shows accurate status
  if (stripeModeBadge && api.getPaymentConfig) {
    api.getPaymentConfig()
      .then((cfg) => {
        if (cfg.catalog && catalog.syncCatalogPrices) {
          catalog.syncCatalogPrices(cfg.catalog);
          catalogCards.forEach((card) => {
            const code = card.dataset.edition;
            const cents = EDITION_PRICES[code];
            if (!cents) return;
            card.dataset.price = String(cents);
            const priceLabel = card.querySelector('.edition-card__top strong');
            if (priceLabel) priceLabel.textContent = catalog.formatPrice(cents);
          });
          updateEditionUI(activeEdition, EDITION_PRICES[activeEdition]);
        }
        if (cfg.mode === 'stripe') {
          stripeModeBadge.textContent = 'STRIPE API ACTIVE';
          stripeModeBadge.classList.add('is-live');
        } else {
          stripeModeBadge.textContent = 'STRIPE DEMO BACKEND';
        }
      })
      .catch(() => {
        stripeModeBadge.textContent = 'STATIC SANDBOX · GITHUB PAGES';
      });
  }

  if (preorderForm && preorderEmail) {
    preorderForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!preorderEmail.checkValidity()) {
        setMessage(preorderMessage, 'ENTER A VALID EMAIL ADDRESS FOR YOUR RECEIPT.', 'error');
        preorderEmail.focus();
        return;
      }

      const email = preorderEmail.value.trim();
      const edition = activeEdition;
      const flow = (preorderFlow && preorderFlow.value) || 'checkout_session';
      const amount = EDITION_PRICES[edition] || 1999;

      if (preorderSubmitBtn) preorderSubmitBtn.disabled = true;
      setMessage(preorderMessage, 'CREATING STRIPE SESSION...');

      const baseDir = window.location.href.split('#')[0].split('?')[0].replace(/\/[^/]*$/, '/');
      const successUrl = `${baseDir}checkout.html?status=success&session_id={CHECKOUT_SESSION_ID}&order_id={ORDER_ID}`;
      const cancelUrl = `${baseDir}checkout.html?status=cancel&order_id={ORDER_ID}`;

      try {
        const session = await api.createCheckoutSession(email, edition, flow, {
          success_url: successUrl,
          cancel_url: cancelUrl,
        });
        window.location.href = session.checkout_url;
      } catch (error) {
        if (error.isUnavailable) {
          const orderId = `ghp_${Math.random().toString(36).slice(2, 10)}`;
          const sessionId = `cs_static_${Math.random().toString(36).slice(2, 12)}`;
          sessionStorage.setItem(`g13_static_order_${orderId}`, JSON.stringify({
            id: orderId,
            session_id: sessionId,
            email,
            edition,
            amount_cents: amount,
            status: 'pending',
            provider: 'static-demo',
          }));
          const qs = new URLSearchParams({
            order_id: orderId,
            session_id: sessionId,
            edition,
            amount: String(amount),
            mode: 'static-demo',
            flow,
            email,
          });
          window.location.href = `./checkout.html?${qs.toString()}`;
          return;
        }
        setMessage(preorderMessage, `CHECKOUT FAILED: ${error.message}`, 'error');
        if (preorderSubmitBtn) preorderSubmitBtn.disabled = false;
      }
    });
  }

  // --- ML recommender quiz (API primary + shared catalog fallback) ---
  function localRecommend(query, topK = 2) {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    const scored = catalog.ROSTER.map((char) => {
      const hits = tokens.filter((t) => char.keywords.includes(t)).length;
      const ratio = tokens.length ? Math.min(0.96, 0.28 + (hits / Math.max(4, tokens.length * 0.45)) * 0.65) : 0.5;
      return { character: char, match: Number(ratio.toFixed(3)) };
    });
    scored.sort((a, b) => b.match - a.match);
    return { results: scored.slice(0, topK) };
  }

  const quiz = document.getElementById('recoQuiz');
  const results = document.getElementById('recoResults');
  const recoSubmit = document.getElementById('recoSubmit');
  const choices = new Map();

  if (quiz && results && recoSubmit) {
    quiz.querySelectorAll('.reco-question').forEach((question) => {
      question.querySelectorAll('.reco-options button').forEach((button) => {
        button.addEventListener('click', () => {
          question.querySelectorAll('button').forEach((item) => item.classList.remove('selected'));
          button.classList.add('selected');
          choices.set(question.dataset.question, button.dataset.keywords);
        });
      });
    });

    recoSubmit.addEventListener('click', async () => {
      if (choices.size < 2) {
        results.innerHTML = '<p class="reco-hint">PICK AT LEAST TWO ANSWERS TO RUN THE ANALYSIS.</p>';
        return;
      }
      results.innerHTML = '<p class="reco-hint">READING THE CREW...</p>';
      const queryText = [...choices.values()].join(' ');
      let data;
      try {
        data = await api.recommend(queryText, 2);
      } catch (error) {
        if (error.isUnavailable) {
          data = localRecommend(queryText, 2);
        } else {
          results.innerHTML = `<p class="reco-hint reco-error">ANALYSIS FAILED: ${error.message}</p>`;
          return;
        }
      }

      results.innerHTML = '';
      data.results.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'reco-card';
        const label = document.createElement('span');
        label.textContent = `MATCH 0${index + 1} · ${Math.round(item.match * 100)}%`;
        const name = document.createElement('strong');
        name.textContent = item.character.name;
        const role = document.createElement('small');
        role.textContent = item.character.role;
        const bio = document.createElement('p');
        bio.textContent = item.character.bio;
        card.append(label, name, role, bio);
        results.appendChild(card);
      });
    });
  }

  // --- Streaming AI lore consultant (OpenRouter + offline lore fallback) ---
  const widget = document.getElementById('loreWidget');
  const panel = document.getElementById('lorePanel');
  const toggle = document.getElementById('loreToggle');
  const close = document.getElementById('loreClose');
  const messages = document.getElementById('loreMessages');
  const chatForm = document.getElementById('loreForm');
  const chatInput = document.getElementById('loreInput');

  if (widget && panel && toggle && close && messages && chatForm && chatInput) {
    const history = [];
    const sessionId = sessionStorage.getItem('g13-lore-session') || Math.random().toString(36).slice(2);
    sessionStorage.setItem('g13-lore-session', sessionId);

    function setPanel(open) {
      panel.setAttribute('aria-hidden', String(!open));
      widget.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (open) chatInput.focus();
    }

    toggle.addEventListener('click', () => setPanel(!widget.classList.contains('open')));
    close.addEventListener('click', () => setPanel(false));

    function addBubble(text, role) {
      const bubble = document.createElement('div');
      bubble.className = `lore-bubble ${role}`;
      bubble.textContent = text;
      messages.appendChild(bubble);
      messages.scrollTop = messages.scrollHeight;
      return bubble;
    }

    const LORE_MATCHERS = [
      [['tim', 'тим'], 'tim'],
      [['pistach', 'фисташ'], 'pistachio'],
      [['kevin', 'кевин'], 'kevin'],
      [['pete', 'пит'], 'pete'],
      [['dusya', 'дус'], 'dusya'],
      [['captain', 'капитан'], 'captain'],
    ];

    function offlineLoreReply(q) {
      const text = q.toLowerCase();
      for (const [tokens, id] of LORE_MATCHERS) {
        if (tokens.some((tok) => text.includes(tok))) {
          const char = catalog.rosterById && catalog.rosterById[id];
          if (char) return `${char.name}: ${char.specialty}. ${char.bio}`;
        }
      }
      return '[OFFLINE LORE] Six orphans raised beneath the surface embark on The Pilgrimage. No saints, no mercy — use the simulator above or ask about any crew member.';
    }

    chatForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;
      chatInput.value = '';
      addBubble(text, 'user');
      const answer = addBubble('...', 'bot');
      const recent = history.slice(-6);
      history.push({ role: 'user', content: text });

      try {
        const full = await api.chat(text, recent, sessionId, (_chunk, accumulated) => {
          answer.textContent = accumulated;
          messages.scrollTop = messages.scrollHeight;
        });
        answer.textContent = full || 'NO ANSWER FROM BELOW.';
        history.push({ role: 'assistant', content: answer.textContent });
      } catch (_error) {
        answer.textContent = offlineLoreReply(text);
        history.push({ role: 'assistant', content: answer.textContent });
      }
    });
  }
})();
