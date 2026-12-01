/* G13 Stripe Checkout & PaymentIntent flow handler (with static GitHub Pages fallback). */
(() => {
  const api = window.G13Api;
  const catalog = window.G13Catalog || { EDITION_PRICES: {}, formatPrice: (c) => `$${(c / 100).toFixed(2)}` };
  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('order_id');
  const sessionIdParam = params.get('session_id');
  const returnStatus = params.get('status');
  const modeParam = params.get('mode') || 'auto';
  const flowParam = params.get('flow') || 'checkout_session';
  const editionParam = params.get('edition') || 'STANDARD';
  const fallbackPrice = catalog.EDITION_PRICES[editionParam] || 1999;
  const amountParam = Number(params.get('amount') || fallbackPrice);

  const message = document.getElementById('payMessage');
  const form = document.getElementById('payForm');
  const successBox = document.getElementById('checkoutSuccess');
  const cancelBox = document.getElementById('checkoutCancelled');
  const modeBadge = document.getElementById('checkoutModeBadge');
  const payButton = document.getElementById('payButton');
  const cancelButton = document.getElementById('cancelPayButton');
  const retryButton = document.getElementById('retryPayButton');
  const stripeMountWrap = document.getElementById('stripeElementWrap');
  const demoFields = document.getElementById('demoCardFields');

  let activeMode = modeParam;
  let stripeClient = null;
  let stripeCard = null;
  let paymentIntentSecret = null;
  let paymentIntentId = null;

  const setMsg = (text, cls = '') => (
    catalog.setMessage ? catalog.setMessage(message, text, cls) : (message.textContent = text)
  );

  function showSuccess(order) {
    form.hidden = true;
    cancelBox.hidden = true;
    successBox.hidden = false;
    document.getElementById('orderStatus').textContent = 'PAID';
    if (order && order.id) {
      document.getElementById('returnSuccessLink').href = `./index.html?payment=success&order_id=${encodeURIComponent(order.id)}#signup`;
    }
  }

  function showCancelled() {
    form.hidden = true;
    successBox.hidden = true;
    cancelBox.hidden = false;
    document.getElementById('orderStatus').textContent = 'CANCELLED';
  }

  function showForm() {
    cancelBox.hidden = true;
    successBox.hidden = true;
    form.hidden = false;
    payButton.disabled = false;
    setMsg('');
  }

  function renderOrderFields(info) {
    document.getElementById('orderId').textContent = info.id ? info.id.slice(0, 10).toUpperCase() : '—';
    document.getElementById('sessionId').textContent = info.session_id ? info.session_id.slice(0, 16) : '—';
    document.getElementById('orderEdition').textContent = info.edition || editionParam;
    document.getElementById('orderProvider').textContent = String(info.provider || activeMode).toUpperCase();
    document.getElementById('orderStatus').textContent = String(info.status || 'PENDING').toUpperCase();
    const amt = Number(info.amount_cents || amountParam || 0);
    const formatted = catalog.formatPrice(amt);
    document.getElementById('orderAmount').textContent = formatted;
    document.getElementById('payAmount').textContent = formatted;
  }

  renderOrderFields({
    id: orderId,
    session_id: sessionIdParam,
    edition: editionParam,
    provider: modeParam === 'static-demo' ? 'static-demo' : 'demo',
    status: returnStatus === 'cancel' ? 'cancelled' : 'pending',
    amount_cents: amountParam,
  });

  document.getElementById('payHeadFlow').textContent =
    flowParam === 'payment_intent' ? 'PAYMENT INTENT' : 'CHECKOUT SESSION';

  if (!orderId && !sessionIdParam) {
    setMsg('NO ORDER ID IN LINK. START FROM THE EDITION SELECTOR.', 'error');
    payButton.disabled = true;
    cancelButton.disabled = true;
    return;
  }

  async function mountRealStripeIfConfigured(order) {
    if (!api) return;
    try {
      const cfg = await api.getPaymentConfig();
      if (cfg.mode === 'stripe' && cfg.publishable_key && flowParam === 'payment_intent') {
        await new Promise((resolve, reject) => {
          if (window.Stripe) return resolve();
          const script = document.createElement('script');
          script.src = 'https://js.stripe.com/v3/';
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
        const intent = await api.createPaymentIntent(order.email, order.edition);
        paymentIntentSecret = intent.client_secret;
        paymentIntentId = intent.payment_intent_id;
        stripeClient = window.Stripe(cfg.publishable_key);
        const elements = stripeClient.elements({ appearance: { theme: 'night' } });
        stripeCard = elements.create('card', {
          style: { base: { color: '#e8e0d0', fontFamily: 'Inter, sans-serif', fontSize: '13px' } },
        });
        demoFields.hidden = true;
        stripeMountWrap.hidden = false;
        stripeCard.mount('#stripeCardElement');
        modeBadge.textContent = '◆ STRIPE.JS LIVE/TEST ELEMENT';
      }
    } catch (_ignored) {
      // Fall back to demo card fields when Stripe.js or publishable key is unavailable
    }
  }

  async function init() {
    if (modeParam === 'static-demo') {
      activeMode = 'static-demo';
      modeBadge.textContent = '◆ STATIC DEMO SANDBOX (GITHUB PAGES)';
      const raw = orderId ? sessionStorage.getItem(`g13_static_order_${orderId}`) : null;
      const stored = raw ? JSON.parse(raw) : {
        id: orderId,
        session_id: sessionIdParam,
        edition: editionParam,
        amount_cents: amountParam,
        status: returnStatus === 'cancel' ? 'cancelled' : 'pending',
        provider: 'static-demo',
      };
      renderOrderFields(stored);
      if (returnStatus === 'cancel' || stored.status === 'cancelled') showCancelled();
      else if (stored.status === 'paid') showSuccess(stored);
      return;
    }

    if (returnStatus === 'cancel') {
      if (orderId && api) await api.cancelOrder(orderId).catch(() => null);
      showCancelled();
      return;
    }

    try {
      const order = sessionIdParam && returnStatus === 'success'
        ? await api.getPaymentSession(sessionIdParam)
        : await api.getOrder(orderId);
      renderOrderFields({
        ...order,
        session_id: order.stripe_session_id || sessionIdParam,
        provider: order.payment_provider,
      });
      if (order.status === 'paid') showSuccess(order);
      else if (order.status === 'cancelled') showCancelled();
      else await mountRealStripeIfConfigured(order);
    } catch (error) {
      if (error.isUnavailable) {
        activeMode = 'static-demo';
        modeBadge.textContent = '◆ STATIC DEMO SANDBOX';
        setMsg('BACKEND OFFLINE — RUNNING LOCAL DEMO CHECKOUT.', '');
      } else {
        setMsg(error.message, 'error');
      }
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    payButton.disabled = true;
    setMsg('PROCESSING STRIPE PAYMENT...');

    if (activeMode === 'static-demo') {
      const digits = document.getElementById('cardNumber').value.replace(/\D/g, '');
      if (digits !== '4242424242424242') {
        document.getElementById('orderStatus').textContent = 'FAILED';
        setMsg('CARD DECLINED — USE TEST CARD 4242 4242 4242 4242.', 'error');
        payButton.disabled = false;
        return;
      }
      const updated = {
        id: orderId,
        session_id: sessionIdParam,
        edition: editionParam,
        amount_cents: amountParam,
        status: 'paid',
        provider: 'static-demo',
      };
      sessionStorage.setItem(`g13_static_order_${orderId}`, JSON.stringify(updated));
      showSuccess(updated);
      return;
    }

    try {
      if (stripeClient && stripeCard && paymentIntentSecret) {
        const res = await stripeClient.confirmCardPayment(paymentIntentSecret, {
          payment_method: { card: stripeCard },
        });
        if (res.error) throw new Error(res.error.message || 'Stripe payment declined');
      }
      const result = await api.confirmPayment(
        orderId,
        document.getElementById('cardNumber').value,
        paymentIntentId
      );
      if (result.status === 'paid') showSuccess(result);
    } catch (error) {
      document.getElementById('orderStatus').textContent = 'FAILED';
      setMsg(error.message, 'error');
      payButton.disabled = false;
    }
  });

  cancelButton.addEventListener('click', async () => {
    if (activeMode === 'static-demo') {
      const raw = orderId ? sessionStorage.getItem(`g13_static_order_${orderId}`) : null;
      if (raw) {
        const stored = JSON.parse(raw);
        stored.status = 'cancelled';
        sessionStorage.setItem(`g13_static_order_${orderId}`, JSON.stringify(stored));
      }
      showCancelled();
      return;
    }
    if (api) await api.cancelOrder(orderId).catch(() => null);
    showCancelled();
  });

  retryButton.addEventListener('click', () => {
    showForm();
    document.getElementById('orderStatus').textContent = 'PENDING';
  });

  init();
})();
