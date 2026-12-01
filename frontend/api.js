/* G13 shared frontend catalog & API client (/api proxy with static-host detection). */
(() => {
  const EDITION_PRICES = {
    STANDARD: 1999,
    SUPPORTER: 3499,
    DELUXE: 3999,
    MERCH: 4999,
    COLLECTOR: 7999,
    PATRON: 1499,
  };

  const ROSTER = [
    {
      id: 'captain',
      name: 'THE CAPTAIN',
      role: 'PLAYER CHARACTER / BRAWLER',
      simRole: 'Brawler / Lead',
      bio: 'Violent, magnetic, and never short of a bad idea. Fights like the rules were written for someone else.',
      specialty: 'Dirty hand-to-hand, dodges, improvised weapons, spark of magic',
      keywords: ['brawler', 'fists', 'brutal', 'close', 'combat', 'aggressive', 'leader', 'improvisation'],
      melee: 9, engineering: 3, stealth: 5, magic: 3, logistics: 6, noise: 6,
    },
    {
      id: 'tim',
      name: 'TIM',
      role: 'ENGINEER / TACTICIAN',
      simRole: 'Engineer / Tactician',
      bio: 'Pragmatic carpenter turning scrap into shelter or fire. Carries more explosives than patience.',
      specialty: 'Carpentry, steam traps, scrap artifacts, molotovs & grenades',
      keywords: ['engineer', 'traps', 'demolition', 'explosives', 'tactics', 'scrap', 'calculating'],
      melee: 4, engineering: 10, stealth: 6, magic: 5, logistics: 6, noise: 5,
    },
    {
      id: 'pistachio',
      name: 'PISTACHIO (ФИСТАШКА)',
      role: 'FORMER NOBLE / MAGE',
      simRole: 'Fallen Noble / Mage',
      bio: 'Fallen noble with a scholar’s curiosity. Dissects corpses, calibrates crystals, asks no permission.',
      specialty: 'Ranged magic, crystal processors, corpse & tech dissection',
      keywords: ['mage', 'magic', 'crystals', 'ranged', 'study', 'quiet', 'scholar', 'experiments', 'calm'],
      melee: 3, engineering: 7, stealth: 5, magic: 10, logistics: 4, noise: 4,
    },
    {
      id: 'kevin',
      name: 'KEVIN',
      role: 'SCOUT / ASSASSIN',
      simRole: 'Scout / Saboteur',
      bio: 'Quiet feet, steady hands, and a talent for making problems disappear unseen.',
      specialty: 'Knife, bow, stealth, sabotage, demolition & recon',
      keywords: ['stealth', 'archery', 'sabotage', 'quiet', 'assassin', 'calm'],
      melee: 6, engineering: 5, stealth: 10, magic: 2, logistics: 5, noise: 1,
    },
    {
      id: 'pete',
      name: 'PETE (ПИТ)',
      role: 'HEAVY WARRIOR / QUARTERMASTER',
      simRole: 'Heavy / Quartermaster',
      bio: 'A walking barricade with a giant sword and a bigger mouth. Keeps supplies moving.',
      specialty: 'Two-handed greatsword, trade, supplies & loud anchor',
      keywords: ['heavy', 'warrior', 'sword', 'defense', 'tank', 'steel', 'loud'],
      melee: 9, engineering: 3, stealth: 2, magic: 1, logistics: 10, noise: 8,
    },
    {
      id: 'dusya',
      name: 'GRANDMA DUSYA',
      role: 'PYROMANCER / GRANDMOTHER',
      simRole: 'Pyromancer / Steam Vet',
      bio: 'Sweet as tea until something moves. Then the room is on fire and she offers you a biscuit.',
      specialty: 'Fearless arson, fire magic & unstable steam instincts',
      keywords: ['fire', 'pyromancer', 'burn', 'arson', 'chaos', 'unstable', 'grandmother', 'unpredictable'],
      melee: 4, engineering: 6, stealth: 2, magic: 10, logistics: 5, noise: 9,
    },
  ];

  const rosterById = Object.fromEntries(ROSTER.map((item) => [item.id, item]));

  function formatPrice(cents) {
    return `$${(Number(cents || 0) / 100).toFixed(2)}`;
  }

  function setMessage(el, text, state = '') {
    if (!el) return;
    el.textContent = text;
    el.className = `form-message${state ? ` ${state}` : ''}`;
  }

  function syncCatalogPrices(catalogItems) {
    if (!Array.isArray(catalogItems)) return;
    for (const item of catalogItems) {
      if (item && item.code && Number.isFinite(Number(item.amount_cents))) {
        EDITION_PRICES[item.code] = Number(item.amount_cents);
      }
    }
  }

  window.G13Catalog = {
    EDITION_PRICES,
    ROSTER,
    rosterById,
    formatPrice,
    setMessage,
    syncCatalogPrices,
  };

  const metaBase = document.querySelector('meta[name="g13-api-base"]');
  const BASE = (window.G13_API_BASE || (metaBase && metaBase.content) || '/api').replace(/\/$/, '');

  async function request(path, options = {}) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutMs = options.timeoutMs || 5000;
    const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

    let response;
    try {
      const fetchOpts = {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options,
      };
      if (controller && !fetchOpts.signal) {
        fetchOpts.signal = controller.signal;
      }
      response = await fetch(`${BASE}${path}`, fetchOpts);
    } catch (networkErr) {
      const err = new Error(networkErr.name === 'AbortError' ? 'API request timed out' : 'API unreachable');
      err.isUnavailable = true;
      throw err;
    } finally {
      if (timer) window.clearTimeout(timer);
    }

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok) {
      const err = new Error(data.detail || `Request failed (${response.status})`);
      err.status = response.status;
      if ([404, 405, 502, 503, 504].includes(response.status) || !isJson) {
        err.isUnavailable = true;
      }
      throw err;
    }
    return data;
  }

  const api = {
    subscribe: (email) => request('/subscribe', {
      method: 'POST',
      body: JSON.stringify({ email, source: 'landing' }),
    }),

    getPaymentConfig: () => request('/payments/config', { method: 'GET', timeoutMs: 2500 }),

    createCheckoutSession: (email, edition, flow = 'checkout_session', urls = {}) =>
      request('/payments/checkout-session', {
        method: 'POST',
        body: JSON.stringify({
          email,
          edition,
          flow,
          ...(urls.success_url ? { success_url: urls.success_url } : {}),
          ...(urls.cancel_url ? { cancel_url: urls.cancel_url } : {}),
        }),
      }),

    createPaymentIntent: (email, edition) => request('/payments/payment-intent', {
      method: 'POST',
      body: JSON.stringify({ email, edition }),
    }),

    confirmPayment: (orderId, cardNumber, paymentIntentId = null) => request('/payments/confirm', {
      method: 'POST',
      body: JSON.stringify({
        order_id: orderId,
        card_number: cardNumber,
        ...(paymentIntentId ? { payment_intent_id: paymentIntentId } : {}),
      }),
    }),

    cancelOrder: (orderId) => request('/payments/cancel', {
      method: 'POST',
      body: JSON.stringify({ order_id: orderId }),
    }),

    getPaymentSession: (sessionId) => request(`/payments/session/${encodeURIComponent(sessionId)}`, {
      method: 'GET',
    }),

    getOrder: (orderId) => request(`/orders/${encodeURIComponent(orderId)}`),

    recommend: (interests, topK = 2) => request('/recommend', {
      method: 'POST',
      body: JSON.stringify({ interests, top_k: topK }),
    }),

    predictPilgrimage: (payload) => request('/pilgrimage/predict', {
      method: 'POST',
      timeoutMs: 2800,
      body: JSON.stringify(payload),
    }),

    async chat(message, history, sessionId, onChunk) {
      const response = await fetch(`${BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history, session_id: sessionId }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || `Chat failed (${response.status})`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let full = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        full += chunk;
        onChunk(chunk, full);
      }
      return full;
    },
  };

  window.G13Api = api;
})();
