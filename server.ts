import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const candidates = [process.env.SYLTOUR_GEMINI_API_KEY, process.env.GEMINI_API_KEY];
  const apiKey = candidates.find(
    (k) => typeof k === 'string' && k.trim().length > 0 && k.trim() !== 'MY_GEMINI_API_KEY'
  )?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientGeminiError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err || '');
  return (
    text.includes('503') ||
    text.includes('UNAVAILABLE') ||
    text.includes('high demand') ||
    text.includes('429') ||
    text.includes('RESOURCE_EXHAUSTED')
  );
}

function formatGeminiError(err: unknown, fallbackMessage: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) return parsed.error.message;
  } catch {
    // Not a JSON string
  }
  return raw || fallbackMessage;
}

async function generateWithResilience(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseMimeType?: string;
    responseSchema?: unknown;
  }
) {
  const attempts: Array<{ model: string; useLowThinking: boolean; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 0 },
    { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 700 },
    { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayMs: 300 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    try {
      const config: Record<string, unknown> = {
        systemInstruction: params.systemInstruction,
      };
      if (attempt.useLowThinking) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      if (params.responseMimeType) {
        config.responseMimeType = params.responseMimeType;
      }
      if (params.responseSchema) {
        config.responseSchema = params.responseSchema;
      }
      return await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientGeminiError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(getGeminiClient()) });
  });

  app.get('/api/config/maps', (_req, res) => {
    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({ apiKey });
  });

  app.post('/api/payments/sslcommerz/init', async (req, res) => {
    const {
      bookingId = '',
      amountBdt = 0,
      customerName = '',
      customerEmail = '',
      customerPhone = '',
      productName = 'SylTour Eco Reservation',
    } = req.body ?? {};

    const cleanBookingId = String(bookingId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const numericAmount = Number(amountBdt);
    if (
      !cleanBookingId ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      numericAmount > 10000000
    ) {
      res.status(400).json({ error: 'Invalid booking ID or payment amount.' });
      return;
    }

    const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
    const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWD?.trim();
    const isLive = process.env.SSLCOMMERZ_IS_LIVE === 'true';

    if (!storeId || !storePasswd) {
      res.json({
        configured: false,
        mode: 'merchant_wallet_fallback',
        merchantWallet: {
          bkash: '01700-795868',
          nagad: '01700-795868',
        },
        message:
          'Online card gateway (SSLCommerz) is awaiting merchant store credentials. Complete instant confirmation via bKash / Nagad TrxID or Pay on Arrival.',
      });
      return;
    }

    const baseAppUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL.replace(/\/+$/, '')
        : `http://127.0.0.1:${PORT}`;

    const endpoint = isLive
      ? 'https://securepay.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php';

    const tranId = `SYL-${cleanBookingId}-${Date.now()}`;
    const bodyParams = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePasswd,
      total_amount: String(Math.round(numericAmount)),
      currency: 'BDT',
      tran_id: tranId,
      success_url: `${baseAppUrl}/api/payments/sslcommerz/callback?status=success&tran_id=${encodeURIComponent(tranId)}`,
      fail_url: `${baseAppUrl}/api/payments/sslcommerz/callback?status=fail&tran_id=${encodeURIComponent(tranId)}`,
      cancel_url: `${baseAppUrl}/api/payments/sslcommerz/callback?status=cancel&tran_id=${encodeURIComponent(tranId)}`,
      shipping_method: 'NO',
      product_name: String(productName).slice(0, 120),
      product_category: 'EcoTourism',
      product_profile: 'general',
      cus_name: String(customerName || 'SylTour Guest').slice(0, 80),
      cus_email: String(customerEmail || 'guest@syltour.com').slice(0, 100),
      cus_add1: 'Sylhet Division',
      cus_city: 'Sylhet',
      cus_country: 'Bangladesh',
      cus_phone: String(customerPhone || '01700795868').slice(0, 32),
    });

    try {
      const gwResp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: bodyParams.toString(),
      });
      const gwData = (await gwResp.json()) as {
        status?: string;
        GatewayPageURL?: string;
        sessionkey?: string;
        failedreason?: string;
      };
      if (gwData.status === 'SUCCESS' && gwData.GatewayPageURL) {
        res.json({
          configured: true,
          gatewayUrl: gwData.GatewayPageURL,
          sessionKey: gwData.sessionkey || '',
          tranId,
        });
        return;
      }
      res.status(502).json({
        configured: true,
        error: gwData.failedreason || 'SSLCommerz session initialization declined.',
      });
    } catch {
      res.status(502).json({
        configured: true,
        error: 'Unable to reach SSLCommerz payment gateway right now.',
      });
    }
  });

  app.post('/api/payments/sslcommerz/callback', (req, res) => {
    const rawStatus = String(req.query.status || 'success').replace(/[^a-z]/g, '');
    const rawTran = String(req.query.tran_id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    res.redirect(`/?payment=${encodeURIComponent(rawStatus)}&tran_id=${encodeURIComponent(rawTran)}`);
  });

  app.post('/api/gemini/plan', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Please add SYLTOUR_GEMINI_API_KEY in Settings > Secrets to generate live itineraries.',
      });
      return;
    }

    const {
      hub = 'Osmani Airport (ZYL)',
      districts = ['Sylhet Sadar', 'Sunamganj', 'Moulvibazar'],
      days = 4,
      party = 'Couple (2 Adults)',
      budgetTier = 'Balanced Eco',
      interests = ['Rainforest & Wildlife', 'Tea Estate Serenity', 'Haor Boat Cruise'],
      pace = 'Balanced',
      focusDestination = '',
      catalogDestinations = [],
      catalogHotels = [],
    } = req.body ?? {};

    const clampedDays = Math.min(7, Math.max(2, Number(days) || 4));
    const districtList = Array.isArray(districts) && districts.length > 0 ? districts : ['Sylhet Sadar', 'Moulvibazar'];
    const interestList = Array.isArray(interests) && interests.length > 0 ? interests : ['Tea Estate Serenity'];
    const liveDestText =
      Array.isArray(catalogDestinations) && catalogDestinations.length > 0
        ? catalogDestinations.slice(0, 24).map(String).join('; ')
        : 'Ratargul Swamp Forest, Lalakhal, Jaflong, Bichanakandi, Tanguar Haor, Barek Tila, Jadukata River, Shimul Bagan, Sreemangal, Lawachara National Park, Madhabkunda Waterfall, Rema-Kalenga, Satchari National Park';
    const liveHotelText =
      Array.isArray(catalogHotels) && catalogHotels.length > 0
        ? catalogHotels.slice(0, 24).map(String).join('; ')
        : 'Dusai Resort & Spa, Grand Sultan Tea Resort, Nazimgarh Wilderness Resort, Balishira Resort, Sreemangal Tea Resort, Jalalabad Eco Houseboat';

    const prompt = `Create a deeply authentic, geographically accurate ${clampedDays}-day eco-tourism itinerary for Greater Sylhet, Bangladesh.
Parameters:
- Arrival Hub: ${String(hub)}
- Focal Districts: ${districtList.join(', ')}
- Party Format: ${String(party)}
- Budget Category: ${String(budgetTier)}
- Themes & Interests: ${interestList.join(', ')}
- Daily Pace: ${String(pace)}
${focusDestination ? `- Must prominently feature destination: ${String(focusDestination)}` : ''}

Available verified Sylhet locations from SylTour live catalog: ${liveDestText}.
Available certified eco-stays from SylTour live catalog: ${liveHotelText}.
Authentic Sylheti cuisine options: Beef with Wild Shatkora at Pansi/Woondaal, Akhni Polao, Seven-Layer Tea at Nilkantha, Haor Boal curry.
Ensure realistic travel logistics between districts and realistic BDT pricing matching the budget tier.`;

    try {
      const response = await generateWithResilience(ai, {
        contents: prompt,
        systemInstruction:
          'You are the SylTour Lead Naturalist & Eco-Tourism Planner for Greater Sylhet, Bangladesh. Produce structured, realistic, conservation-first itineraries with zero plastic waste practices and community-owned local experiences.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            totalCostBdt: { type: Type.INTEGER },
            perPersonBdt: { type: Type.INTEGER },
            transitKm: { type: Type.INTEGER },
            haorWaterKm: { type: Type.INTEGER },
            breakdown: {
              type: Type.OBJECT,
              properties: {
                ecoBungalowsPct: { type: Type.INTEGER },
                ecoBungalowsBdt: { type: Type.INTEGER },
                guidesPct: { type: Type.INTEGER },
                guidesBdt: { type: Type.INTEGER },
                cuisinePct: { type: Type.INTEGER },
                cuisineBdt: { type: Type.INTEGER },
                boatsFeesPct: { type: Type.INTEGER },
                boatsFeesBdt: { type: Type.INTEGER },
              },
              required: [
                'ecoBungalowsPct',
                'ecoBungalowsBdt',
                'guidesPct',
                'guidesBdt',
                'cuisinePct',
                'cuisineBdt',
                'boatsFeesPct',
                'boatsFeesBdt',
              ],
            },
            days: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  dayNumber: { type: Type.INTEGER },
                  regionLabel: { type: Type.STRING },
                  title: { type: Type.STRING },
                  bannerCaption: { type: Type.STRING },
                  stayName: { type: Type.STRING },
                  staySubtitle: { type: Type.STRING },
                  activities: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        time: { type: Type.STRING },
                        title: { type: Type.STRING },
                        badge: { type: Type.STRING },
                        description: { type: Type.STRING },
                        accent: { type: Type.STRING },
                      },
                      required: ['time', 'title', 'badge', 'description', 'accent'],
                    },
                  },
                },
                required: [
                  'dayNumber',
                  'regionLabel',
                  'title',
                  'bannerCaption',
                  'stayName',
                  'staySubtitle',
                  'activities',
                ],
              },
            },
          },
          required: [
            'title',
            'summary',
            'totalCostBdt',
            'perPersonBdt',
            'transitKm',
            'haorWaterKm',
            'breakdown',
            'days',
          ],
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }
      const plan = JSON.parse(rawText);
      res.json({ plan });
    } catch (error) {
      const errMessage = formatGeminiError(error, 'Failed to generate itinerary');
      const status = isTransientGeminiError(error) ? 503 : 500;
      res.status(status).json({ error: errMessage });
    }
  });

  app.post('/api/gemini/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Please add SYLTOUR_GEMINI_API_KEY in Settings > Secrets to chat with SylTour Naturalist AI.',
      });
      return;
    }

    const { message, itineraryContext } = req.body ?? {};
    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    try {
      const contextPrefix = itineraryContext
        ? `Current traveler itinerary context: ${String(itineraryContext)}\n\n`
        : '';

      const response = await generateWithResilience(ai, {
        contents: `${contextPrefix}Traveler question: ${message.trim()}`,
        systemInstruction:
          'You are SylTour Naturalist AI, a knowledgeable local conservationist and travel concierge for Greater Sylhet, Bangladesh (Sylhet Sadar, Sunamganj, Moulvibazar, Habiganj). Give concise, practical, accurate advice on seasonal water levels, monsoon gear, Khasi/Manipuri cultural etiquette, wildlife safety (Lawachara/Satchari), licensed guides, and regional food. Keep answers under 120 words and plain prose.',
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Empty response from SylTour AI.' });
        return;
      }
      res.json({ reply });
    } catch (error) {
      const errMessage = formatGeminiError(error, 'Failed to reach SylTour AI');
      const status = isTransientGeminiError(error) ? 503 : 500;
      res.status(status).json({ error: errMessage });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Requested API endpoint does not exist.' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api/')) {
        const message = err instanceof Error ? err.message : 'Unexpected API server error.';
        res.status(500).json({ error: message });
        return;
      }
      next(err);
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SylTour server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SylTour server:', err);
  process.exit(1);
});
