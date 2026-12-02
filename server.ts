import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { appointmentService } from './server/services/appointment.service.js';
import { sessionLimitsService } from './server/services/session-limits.service.js';
import { voiceOrchestratorService } from './server/services/voice-orchestrator.service.js';
import { benchmarkService } from './server/services/benchmark.service.js';
import { voximplantService } from './server/services/voximplant.service.js';
import { ProviderType } from './server/types.js';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Request logger
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) {
      console.log(`[API] ${req.method} ${req.path}`);
    }
    next();
  });

  // --- HEALTH & STATUS ---
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'VoxScheduler Voice AI Backend',
      activeMaster: appointmentService.getProfile().name,
      appUrl: process.env.APP_URL || `${req.protocol}://${req.get('host')}`,
      time: new Date().toISOString()
    });
  });

  // --- MASTER PROFILE & SERVICES ---
  app.get('/api/profile', (req: Request, res: Response) => {
    res.json(appointmentService.getProfile());
  });

  app.get('/api/services', (req: Request, res: Response) => {
    res.json(appointmentService.getServices());
  });

  // --- SCHEDULE & APPOINTMENTS ---
  app.get('/api/schedule', (req: Request, res: Response) => {
    const date = (req.query.date as string) || new Date().toISOString().split('T')[0];
    const schedule = appointmentService.getScheduleForDate(date);
    res.json(schedule);
  });

  app.get('/api/appointments', (req: Request, res: Response) => {
    const date = req.query.date as string | undefined;
    const appointments = appointmentService.getAppointments(date);
    res.json(appointments);
  });

  app.post('/api/appointments/check', (req: Request, res: Response) => {
    const { date, durationMinutes } = req.body;
    const targetDate = date || new Date().toISOString().split('T')[0];
    const avail = appointmentService.checkAvailability(targetDate, durationMinutes || 60);
    res.json(avail);
  });

  app.post('/api/appointments/book', (req: Request, res: Response) => {
    const { clientName, clientPhone, serviceId, date, time, notes, bookedVia } = req.body;
    if (!clientName || !date || !time) {
      return res.status(400).json({ error: 'Missing required fields: clientName, date, time' });
    }

    const result = appointmentService.bookAppointment({
      clientName,
      clientPhone: clientPhone || '+1 (415) 555-0199',
      serviceId: serviceId || 'swedish-60',
      date,
      time,
      notes,
      bookedVia: bookedVia || 'manual'
    });

    if (!result.success) {
      return res.status(409).json({ error: result.error });
    }

    res.json({
      success: true,
      appointment: result.appointment
    });
  });

  app.delete('/api/appointments/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const { reason } = req.body;
    const result = appointmentService.cancelAppointment(id, reason);
    if (!result.success) {
      return res.status(404).json({ error: result.message });
    }
    res.json(result);
  });

  app.post('/api/appointments/:id/reschedule', (req: Request, res: Response) => {
    const { id } = req.params;
    const { newDate, newTime } = req.body;
    if (!newDate || !newTime) {
      return res.status(400).json({ error: 'Missing newDate or newTime' });
    }
    const result = appointmentService.rescheduleAppointment(id, newDate, newTime);
    if (!result.success) {
      return res.status(409).json({ error: result.message });
    }
    res.json(result);
  });

  // --- CALL SESSION & LIMITS (VAPI / VOXIMPLANT) ---
  app.get('/api/calls/limits', (req: Request, res: Response) => {
    const limits = sessionLimitsService.getLimits();
    res.json(limits);
  });

  // Start call - creates call on backend, checks session limits, returns WebRTC credentials
  app.post('/api/calls/start', (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const provider: ProviderType = (req.body.provider === 'vapi') ? 'vapi' : 'voximplant';
    const callerId = req.body.callerId;
    const callerPhone = req.body.callerPhone;

    const result = voiceOrchestratorService.createCallSession({
      provider,
      clientIp,
      callerId,
      callerPhone
    });

    if (!result.success) {
      return res.status(429).json({
        error: result.error,
        limits: sessionLimitsService.getLimits()
      });
    }

    res.json({
      success: true,
      call: result.session,
      limits: sessionLimitsService.getLimits()
    });
  });

  // Speech utterance interaction during live call (voice dialogue + appointment tool calling)
  app.post('/api/calls/:id/interact', async (req: Request, res: Response) => {
    const { id } = req.params;
    const text = req.body.text || req.body.utterance;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text utterance required' });
    }

    try {
      const interaction = await voiceOrchestratorService.handleSpeechInteraction(id, text);
      res.json(interaction);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Interaction failed' });
    }
  });

  // End call
  app.post('/api/calls/:id/end', (req: Request, res: Response) => {
    const { id } = req.params;
    const endedSession = voiceOrchestratorService.endCall(id);
    if (!endedSession) {
      return res.status(404).json({ error: `Call ${id} not found` });
    }

    res.json({
      success: true,
      call: endedSession,
      limits: sessionLimitsService.getLimits()
    });
  });

  // Hang up tool invocation (e.g. 20s silence timeout or explicit goodbye)
  app.post('/api/calls/:id/hang-up', async (req: Request, res: Response) => {
    const { id } = req.params;
    const reason = req.body.reason || 'caller_silent_20s';

    try {
      const interaction = await voiceOrchestratorService.handleSpeechInteraction(id, `[SILENCE_TIMEOUT_20S: ${reason}]`);
      res.json(interaction);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Hangup tool execution failed' });
    }
  });

  // Call history & transcripts
  app.get('/api/calls/history', (req: Request, res: Response) => {
    const history = voiceOrchestratorService.getCallHistory();
    res.json(history);
  });

  // --- VOXIMPLANT ACCOUNT, APPS & RULES MANAGEMENT ---
  app.get('/api/voximplant/config', (req: Request, res: Response) => {
    const cfg = voximplantService.getConfig();
    // Mask API key for security
    const maskedKey = cfg.apiKey ? `${cfg.apiKey.substring(0, 4)}...${cfg.apiKey.slice(-4)}` : '';
    res.json({
      accountId: cfg.accountId,
      hasApiKey: !!cfg.apiKey,
      maskedApiKey: maskedKey,
      appName: cfg.appName,
      ruleId: cfg.ruleId
    });
  });

  app.post('/api/voximplant/config', (req: Request, res: Response) => {
    const { accountId, apiKey, appName, ruleId } = req.body;
    voximplantService.updateConfig({
      accountId: accountId !== undefined ? accountId : undefined,
      apiKey: apiKey !== undefined ? apiKey : undefined,
      appName: appName !== undefined ? appName : undefined,
      ruleId: ruleId !== undefined ? ruleId : undefined
    });
    res.json({ success: true, message: 'Voximplant configuration updated' });
  });

  // Verify account credentials with Voximplant HTTP Management API
  app.post('/api/voximplant/verify', async (req: Request, res: Response) => {
    const { accountId, apiKey } = req.body;
    const result = await voximplantService.verifyCredentials(accountId, apiKey);
    res.json(result);
  });

  // List existing rules in application
  app.get('/api/voximplant/rules', async (req: Request, res: Response) => {
    const result = await voximplantService.getRules();
    res.json(result);
  });

  // 1-Click Auto Provisioning of Scenario + Rule
  app.post('/api/voximplant/auto-setup', async (req: Request, res: Response) => {
    const { appName } = req.body;
    const result = await voximplantService.setupRuleAutomatically(appName);
    res.json(result);
  });

  // --- VOXIMPLANT VS VAPI BENCHMARK & CALCULATOR ---
  app.get('/api/benchmark', (req: Request, res: Response) => {
    const minutes = req.query.minutes ? parseInt(req.query.minutes as string, 10) : 5000;
    const comparison = benchmarkService.getComparisonData();
    const calculation = benchmarkService.calculateMonthlyCost(minutes);

    res.json({
      comparison,
      calculation
    });
  });

  // --- ASSISTANT TOOL WEBHOOK (for VoxEngine / External AI) ---
  app.post('/api/assistant/tools', (req: Request, res: Response) => {
    const { name, arguments: args = {}, callId } = req.body || {};
    if (name === 'check_availability') {
      const targetDate = args.date || new Date().toISOString().split('T')[0];
      return res.json(appointmentService.checkAvailability(targetDate, args.durationMinutes || 60));
    }
    if (name === 'book_appointment') {
      const result = appointmentService.bookAppointment({
        clientName: args.clientName || 'Voice Guest',
        clientPhone: args.clientPhone || '+1 (415) 555-0199',
        serviceId: args.serviceId || 'swedish-60',
        date: args.date || new Date().toISOString().split('T')[0],
        time: args.time || '10:00',
        notes: args.notes || 'Booked via VoxEngine tool webhook',
        bookedVia: 'voice_ai_voximplant',
        callId
      });
      return res.status(result.success ? 200 : 409).json(result);
    }
    if (name === 'get_services_and_pricing') {
      const services = appointmentService.getServices();
      return res.json({ count: services.length, services });
    }
    if (name === 'hang_up') {
      return res.json({ success: true, status: 'disconnected', reason: args.reason || 'farewell' });
    }
    return res.status(400).json({ error: `Unknown tool: ${String(name || '')}` });
  });

  // Guarantee /api/* routes always return JSON and never fall through to SPA HTML
  app.use('/api', (req: Request, res: Response) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
  });

  // Global JSON error handler for API requests
  app.use((err: any, req: Request, res: Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api')) {
      console.error('[API Error]', err);
      return res.status(err?.status || 500).json({
        error: err?.message || 'Internal server error'
      });
    }
    return next(err);
  });

  // --- VITE MIDDLEWARE SETUP ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[VoxScheduler] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
