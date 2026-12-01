/* G13 API client — communicates with FastAPI (/api) and marks offline static hosting cleanly. */
(() => {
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

    checkout: (email, edition) => request('/checkout', {
      method: 'POST',
      body: JSON.stringify({ email, edition }),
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

    getPilgrimageOptions: () => request('/pilgrimage/options', { method: 'GET', timeoutMs: 2500 }),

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
