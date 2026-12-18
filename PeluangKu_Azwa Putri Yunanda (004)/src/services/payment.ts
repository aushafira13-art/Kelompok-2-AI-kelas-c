/**
 * Part C: PaymentProvider layer
 *
 * Abstraction layer untuk proses pembayaran.
 * Provider yang tersedia:
 *   - "simulasi": mode demo, membuat pesanan di D1 tanpa webhook asli
 *   - "midtrans": provider resmi Midtrans (belum diaktifkan/dummy)
 *
 * Semua tampilan berlabel "Mode simulasi, bukan transaksi sungguhan".
 */

export interface Order {
  id: string;
  plan: string;
  amount: number;
  status: 'pending' | 'paid' | 'failed';
  provider: 'simulasi' | 'midtrans';
  created_at: string;
  paid_at: string | null;
}

export interface PaymentProvider {
  /** Create a new order (tesis only, returns order with id) */
  createOrder(plan: string, amount: number): Promise<Order>;
  /** Verify webhook signature, then mark order as paid */
  handleWebhook(rawBody: string, signature: string): Promise<{ ok: boolean; status?: number; error?: string }>;
}

// ---------- Simulasi provider (demo mode) ----------

const PAYMENT_WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET ?? 'SIMULASI-DEMO-SECRET';

// Simple HMAC-SHA256 signer (unused in simulate but kept for structure)
async function signHMAC(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export class SimulationPaymentProvider implements PaymentProvider {
  async createOrder(plan: string, amount: number): Promise<Order> {
    const id = `ord-sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    return {
      id,
      plan,
      amount,
      status: 'pending',
      provider: 'simulasi',
      created_at: now,
      paid_at: null,
    };
  }

  async handleWebhook(rawBody: string, signature: string): Promise<{ ok: boolean; status?: number; error?: string }> {
    const expected = await signHMAC(rawBody, PAYMENT_WEBHOOK_SECRET);
    if (signature !== expected) {
      return { ok: false, status: 401, error: 'Invalid signature' };
    }
    // Simulate webhook processing
    return { ok: true };
  }
}

// ---------- Midtrans provider (dummy, not activated) ----------

export class MidtransPaymentProvider implements PaymentProvider {
  // Secret keys are injected from Cloudflare secrets (not committed)
  // In production: env.MIDTRANS_SERVER_KEY, env.MIDTRANS_CLIENT_KEY, env.MIDTRANS_COMPANY_ACCOUNT

  async createOrder(plan: string, amount: number): Promise<Order> {
    const id = `ord-mid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return {
      id,
      plan,
      amount,
      status: 'pending',
      provider: 'midtrans',
      created_at: new Date().toISOString(),
      paid_at: null,
    };
  }

  async handleWebhook(rawBody: string, signature: string): Promise<{ ok: boolean; status?: number; error?: string }> {
    // Midtrans signature: HMAC_SHA256(anon_client_key, rawBody) → uppercase hex
    // Placeholder: verify without actually connecting to Midtrans API
    // (Complete integration would call Midtrans Snap & webhook endpoints here.)
    const expected = await signHMAC(rawBody, process.env.PAYMENT_WEBHOOK_SECRET ?? 'SIMULASI-DEMO-SECRET');
    if (signature !== expected) {
      return { ok: false, status: 401, error: 'Invalid signature' };
    }
    return { ok: true };
  }
}

// Factory: returns the active provider based on config
export function createPaymentProvider(provider: 'simulasi' | 'midtrans' = 'simulasi'): PaymentProvider {
  if (provider === 'midtrans') {
    return new MidtransPaymentProvider();
  }
  return new SimulationPaymentProvider();
}
