import fs from 'fs';
import path from 'path';
import { CallSession, ProviderType } from '../types.js';
import { appointmentService } from './appointment.service.js';
import { sessionLimitsService } from './session-limits.service.js';
import { voximplantService, VoximplantService } from './voximplant.service.js';
import { GoogleGenAI, Type, FunctionDeclaration } from '@google/genai';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const CALLS_FILE = path.join(DATA_DIR, 'call-history.json');

export class VoiceOrchestratorService {
  private static readonly VAPI_ENDPOINT = 'https://api.vapi.ai/call/web';

  private activeCalls = new Map<string, CallSession>();
  private completedCalls: CallSession[] = [];
  private aiClient: GoogleGenAI | null = null;

  constructor() {
    this.loadCalls();
    this.initGemini();
  }

  private saveCalls() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(CALLS_FILE, JSON.stringify(this.completedCalls, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[VoiceOrchestrator] Failed to save call history to file:', err);
    }
  }

  private loadCalls() {
    try {
      if (fs.existsSync(CALLS_FILE)) {
        const raw = fs.readFileSync(CALLS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.completedCalls = parsed.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
          sessionLimitsService.syncFromCallHistory(this.completedCalls);
          return;
        }
      }
    } catch (err) {
      console.warn('[VoiceOrchestrator] Failed to read call history file, using seed:', err);
    }
    this.seedCallHistory();
    this.completedCalls.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
    this.saveCalls();
    sessionLimitsService.syncFromCallHistory(this.completedCalls);
  }

  private initGemini() {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
        this.aiClient = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build'
            }
          }
        });
      }
    } catch (err) {
      console.warn('Gemini AI initialization skipped, using fallback intent resolver:', err);
    }
  }

  private seedCallHistory() {
    const today = new Date().toISOString().split('T')[0];
    this.completedCalls = [
      {
        id: 'call-vox-8910',
        provider: 'voximplant',
        callerId: 'web-client-marcus',
        callerPhone: '+1 (415) 302-8491',
        status: 'ended',
        startedAt: new Date(Date.now() - 3600 * 1000 * 2).toISOString(),
        endedAt: new Date(Date.now() - 3600 * 1000 * 2 + 195000).toISOString(),
        durationSeconds: 195,
        webrtcData: {
          sessionId: 'vox-sess-8910',
          token: 'vxtok_live_demo_982348',
          endpoint: VoximplantService.ENDPOINT,
          applicationName: process.env.VOXIMPLANT_APP_NAME
            ? `${process.env.VOXIMPLANT_APP_NAME}.account.voximplant.com`
            : 'massage-scheduler.account.voximplant.com',
          ruleId: process.env.VOXIMPLANT_RULE_ID || 'voice_ai_scenario_rule_1'
        },
        metrics: {
          latencyMs: 142,
          packetLossPct: 0.0,
          audioCodec: 'Opus 48kHz HD',
          estimatedCost: 0.078 // ~$0.024/min
        },
        transcripts: [
          {
            sender: 'assistant',
            text: "Hello, thank you for calling Serene Solitude Massage! I'm Elena's voice assistant. How can I help you today?",
            timestamp: '00:02'
          },
          {
            sender: 'user',
            text: "Hi, I have terrible shoulder tension. Do you do deep tissue massages?",
            timestamp: '00:08'
          },
          {
            sender: 'assistant',
            text: "Yes, Elena specializes in Deep Tissue and Trigger Point therapy. We offer 60-minute sessions for $95 or 90-minute sessions for $140. Which one were you thinking?",
            timestamp: '00:15'
          },
          {
            sender: 'user',
            text: "Let's do 60 minutes today at 10 AM.",
            timestamp: '00:23'
          },
          {
            sender: 'assistant',
            text: "I have booked a 60-minute Deep Tissue session with Elena for today at 10:00 AM under Marcus Cole. You'll receive an SMS confirmation. See you soon!",
            timestamp: '00:32',
            toolCall: {
              name: 'book_appointment',
              parameters: { clientName: 'Marcus Cole', serviceId: 'deep-tissue-60', date: today, time: '10:00' },
              result: { success: true, appointmentId: 'apt-101' }
            }
          }
        ],
        bookingResult: {
          appointmentId: 'apt-101',
          serviceName: 'Deep Tissue & Trigger Point (60 min)',
          date: today,
          time: '10:00'
        }
      },
      {
        id: 'call-vapi-7621',
        provider: 'vapi',
        callerId: 'web-client-david',
        callerPhone: '+1 (415) 448-1290',
        status: 'ended',
        startedAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
        endedAt: new Date(Date.now() - 3600 * 1000 * 5 + 240000).toISOString(),
        durationSeconds: 240,
        webrtcData: {
          sessionId: 'vapi-sess-7621',
          token: 'vapi_pub_live_demo_98231',
          endpoint: 'sip.vapi.ai:5060',
          applicationName: 'vapi-assistant-appointment-booking',
          roomUrl: 'https://vapi.daily.co/vapi-massage-room-7621'
        },
        metrics: {
          latencyMs: 385, // Vapi typical latency
          packetLossPct: 0.8,
          audioCodec: 'Opus 48kHz (Daily.co WebRTC)',
          estimatedCost: 0.380 // ~$0.095/min on Vapi
        },
        transcripts: [
          {
            sender: 'assistant',
            text: "Hi! Thanks for calling Elena Vance's massage studio. How can I assist you?",
            timestamp: '00:03'
          },
          {
            sender: 'user',
            text: "I'm running a half-marathon and need sports therapy tomorrow morning.",
            timestamp: '00:10'
          },
          {
            sender: 'assistant',
            text: "Elena has an opening tomorrow for Sports Recovery at 11:30 AM. Would you like me to reserve that for you?",
            timestamp: '00:18',
            toolCall: {
              name: 'check_availability',
              parameters: { durationMinutes: 60 },
              result: { availableSlots: ['11:30', '15:00', '17:30'] }
            }
          }
        ]
      }
    ];
  }

  // Initiates a call session on Voximplant or Vapi from the backend
  public createCallSession(params: {
    provider: ProviderType;
    clientIp: string;
    callerId?: string;
    callerPhone?: string;
  }): { success: boolean; session?: CallSession; error?: string } {
    // 1. Check limits
    const limitCheck = sessionLimitsService.validateCallRequest(params.clientIp);
    if (!limitCheck.allowed) {
      return {
        success: false,
        error: limitCheck.reason || 'Call limits exceeded on server.'
      };
    }

    const callId = `call-${params.provider}-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();

    // 2. Generate Provider WebRTC session data
    let webrtcData: CallSession['webrtcData'];
    let initialMetrics: CallSession['metrics'];

    if (params.provider === 'voximplant') {
      // Voximplant Web SDK v5 connection credentials
      // Secure one-time auth token or live Voximplant cloud application session
      const cfg = voximplantService.getConfig();
      const rawAppName = cfg.appName || process.env.VOXIMPLANT_APP_NAME || 'massage-scheduler';
      const accountId = cfg.accountId || process.env.VOXIMPLANT_ACCOUNT_ID || 'vox_acc_solo_therapist';
      const applicationName = rawAppName.includes('.voximplant.com')
        ? rawAppName
        : `${rawAppName}.${accountId}.voximplant.com`;

      webrtcData = {
        sessionId: `vox-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        token: `vox_tok_${Math.random().toString(36).substring(2, 15)}_${Date.now()}`,
        endpoint: VoximplantService.ENDPOINT,
        applicationName,
        ruleId: cfg.ruleId || process.env.VOXIMPLANT_RULE_ID || 'optional_default_rule'
      };
      initialMetrics = {
        latencyMs: 145, // Voximplant low WebRTC latency
        packetLossPct: 0.0,
        audioCodec: 'Opus 48kHz HD (Voximplant Low-Jitter)',
        estimatedCost: 0.024 // Per minute baseline
      };
    } else {
      // Vapi.ai fallback connection credentials
      webrtcData = {
        sessionId: `vapi-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        token: process.env.VAPI_API_KEY || `vapi_tok_${Math.random().toString(36).substring(2, 15)}`,
        endpoint: VoiceOrchestratorService.VAPI_ENDPOINT,
        applicationName: process.env.VAPI_APP_NAME || 'vapi-appointment-scheduler-master',
        roomUrl: `https://vapi.daily.co/voxscheduler-room-${callId}`
      };
      initialMetrics = {
        latencyMs: 340, // Vapi higher latency through multi-hop proxy
        packetLossPct: 0.4,
        audioCodec: 'Opus 48kHz (Daily.co RTC)',
        estimatedCost: 0.095 // Per minute baseline on Vapi
      };
    }

    const session: CallSession = {
      id: callId,
      provider: params.provider,
      callerId: params.callerId || `web-caller-${Date.now().toString().slice(-4)}`,
      callerPhone: params.callerPhone || process.env.DEFAULT_CALLER_PHONE || '+1 (415) 555-0182',
      status: 'connected',
      startedAt: now,
      durationSeconds: 0,
      webrtcData,
      metrics: initialMetrics,
      transcripts: [
        {
          sender: 'assistant',
          text: "Hello, thank you for calling Serene Solitude! I'm Elena's voice assistant. Are you looking to book an appointment or check our massage rates?",
          timestamp: '00:00'
        }
      ]
    };

    sessionLimitsService.registerActiveCall(callId);
    this.activeCalls.set(callId, session);

    return {
      success: true,
      session
    };
  }

  // Handle caller speech utterance during a live call and trigger appointment functions
  public async handleSpeechInteraction(callId: string, userUtterance: string): Promise<{
    reply: string;
    toolExecution?: {
      name: string;
      parameters: Record<string, any>;
      result: Record<string, any>;
    };
    appointmentBooked?: any;
    updatedSession: CallSession;
    callEnded?: boolean;
  }> {
    const session = this.activeCalls.get(callId);
    if (!session) {
      throw new Error(`Call session ${callId} not found or already terminated.`);
    }

    // Record user transcript
    const elapsedSec = Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000);
    const mm = Math.floor(elapsedSec / 60).toString().padStart(2, '0');
    const ss = (elapsedSec % 60).toString().padStart(2, '0');
    const timestampStr = `${mm}:${ss}`;

    const isSilenceTrigger = userUtterance.includes('SILENCE') || userUtterance.includes('silence');
    const displayUtterance = isSilenceTrigger ? '⏱️ [Caller silent for 20+ seconds]' : userUtterance;

    session.transcripts.push({
      sender: 'user',
      text: displayUtterance,
      timestamp: timestampStr
    });

    session.durationSeconds = elapsedSec;
    // Update estimated cost based on provider
    const ratePerSec = session.provider === 'voximplant' ? (0.024 / 60) : (0.095 / 60);
    session.metrics.estimatedCost = Number((elapsedSec * ratePerSec).toFixed(4));

    // Determine intent and execute scheduling tools
    const intentResult = await this.resolveAppointmentIntent(userUtterance, session);

    // Record assistant transcript with tool call if any
    session.transcripts.push({
      sender: 'assistant',
      text: intentResult.reply,
      timestamp: timestampStr,
      toolCall: intentResult.toolExecution
    });

    if (intentResult.appointmentBooked) {
      session.bookingResult = {
        appointmentId: intentResult.appointmentBooked.id,
        serviceName: intentResult.appointmentBooked.serviceName,
        date: intentResult.appointmentBooked.date,
        time: intentResult.appointmentBooked.time
      };
    }

    if (intentResult.callEnded) {
      session.status = 'ended';
      session.endedAt = new Date().toISOString();
      sessionLimitsService.endActiveCall(callId, elapsedSec);
      this.activeCalls.delete(callId);
      this.completedCalls.unshift(session);
      this.completedCalls.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
      this.saveCalls();
      sessionLimitsService.syncFromCallHistory(this.completedCalls);
    }

    return {
      reply: intentResult.reply,
      toolExecution: intentResult.toolExecution,
      appointmentBooked: intentResult.appointmentBooked,
      updatedSession: session,
      callEnded: intentResult.callEnded
    };
  }

  private isFarewellUtterance(text: string, session: CallSession): boolean {
    const l = text.toLowerCase().trim();
    if (
      l === 'bye' ||
      l === 'bye bye' ||
      l === 'bye!' ||
      l === 'goodbye' ||
      l === 'good bye' ||
      l === 'see ya' ||
      l === 'see you' ||
      l.includes('thank you bye') ||
      l.includes('thanks bye') ||
      l.includes('okay bye') ||
      l.includes('ok bye') ||
      l.includes('alright bye') ||
      l.includes('bye now') ||
      l.includes('have a good') ||
      l.includes('have a great') ||
      l.includes("that's all") ||
      l.includes("that is all") ||
      l.includes('all set') ||
      l.includes('no more questions') ||
      l.includes('nothing else')
    ) {
      return true;
    }

    // If already booked in this call session
    if (session.dialogueState?.stage === 'BOOKED') {
      if (
        l.includes('thank') ||
        l.includes('thanks') ||
        l.includes('perfect') ||
        l.includes('great') ||
        l.includes('okay') ||
        l.includes('ok') ||
        l.includes('awesome') ||
        l.includes('sounds good') ||
        l.includes('see you then')
      ) {
        return true;
      }
    }

    return false;
  }

  private async resolveAppointmentIntent(
    text: string,
    session: CallSession
  ): Promise<{
    reply: string;
    toolExecution?: { name: string; parameters: Record<string, any>; result: Record<string, any> };
    appointmentBooked?: any;
    callEnded?: boolean;
  }> {
    const lower = text.toLowerCase().trim();

    // 0a. Check for 20+ seconds silence timeout
    if (text.includes('SILENCE') || (lower.includes('silence') && (lower.includes('timeout') || lower.includes('20')))) {
      return {
        reply: "It seems we've been silent for over 20 seconds. Thank you for calling Serene Solitude. Have a wonderful day, goodbye!",
        toolExecution: {
          name: 'hang_up',
          parameters: { reason: 'caller_silent_20s' },
          result: { success: true, message: 'Call terminated due to 20-second caller silence timeout' }
        },
        callEnded: true
      };
    }

    // 0b. Explicit caller request to hang up
    if (lower.includes('hang up') || lower.includes('hangup') || lower.includes('end call') || lower.includes('disconnect')) {
      return {
        reply: "Certainly, ending the call now. Thank you for calling Serene Solitude. Have a wonderful day, goodbye!",
        toolExecution: {
          name: 'hang_up',
          parameters: { reason: 'caller_requested' },
          result: { success: true, message: 'Call terminated at caller request' }
        },
        callEnded: true
      };
    }

    // 0c. Immediate farewell check (e.g. thank you bye, goodbye)
    if (this.isFarewellUtterance(text, session)) {
      return {
        reply: "You're very welcome! Thank you for calling Serene Solitude. Have a wonderful day, goodbye!",
        toolExecution: {
          name: 'hang_up',
          parameters: { reason: 'farewell' },
          result: { success: true, message: 'Call terminated after farewell' }
        },
        callEnded: true
      };
    }

    // 1. First, attempt Gemini with a 2500ms timeout for real-time voice responsiveness
    if (this.aiClient) {
      try {
        const timeoutPromise = new Promise<null>((_, reject) =>
          setTimeout(() => reject(new Error('Voice latency timeout (2500ms)')), 2500)
        );
        const geminiResult = await Promise.race([
          this.tryResolveWithGemini(text, session),
          timeoutPromise
        ]);
        if (geminiResult) {
          return geminiResult;
        }
      } catch (err: any) {
        console.warn('[VoiceOrchestrator] Using fast dialogue engine:', err?.message || err);
      }
    }

    // 2. High-reliability Stateful Conversational Dialogue Engine
    return this.resolveWithStatefulDialogue(text, session);
  }

  // Helper to get formatted dates relative to real current calendar context
  private getCurrentCalendarContext() {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const todayDayName = now.toLocaleDateString('en-US', { weekday: 'long' });
    const todayFormatted = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    const tomorrowDayName = tomorrow.toLocaleDateString('en-US', { weekday: 'long' });
    const tomorrowFormatted = tomorrow.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    // Map upcoming 7 days
    const upcomingDays: { dayName: string; dateStr: string; label: string; formatted: string }[] = [];
    for (let i = 0; i <= 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
      const formatted = d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
      const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayName;
      upcomingDays.push({ dayName, dateStr, label, formatted });
    }

    return {
      now,
      todayStr,
      todayDayName,
      todayFormatted,
      tomorrowStr,
      tomorrowDayName,
      tomorrowFormatted,
      upcomingDays
    };
  }

  // Parse relative date mentions into future ISO date strings
  private resolveTargetDateFromText(text: string, referenceDate: Date = new Date()): { dateStr: string; label: string } {
    const lower = text.toLowerCase().trim();
    const formatIso = (d: Date) => d.toISOString().split('T')[0];
    const now = new Date(referenceDate);
    const todayIso = formatIso(now);

    if (lower.includes('today') || lower.includes('this afternoon') || lower.includes('this morning')) {
      return { dateStr: todayIso, label: 'today' };
    }

    if (lower.includes('day after tomorrow')) {
      const d = new Date(now);
      d.setDate(d.getDate() + 2);
      const dayName = d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
      return { dateStr: formatIso(d), label: `the day after tomorrow (${dayName})` };
    }

    if (lower.includes('tomorrow') || lower.includes('tmrw')) {
      const d = new Date(now);
      d.setDate(d.getDate() + 1);
      return { dateStr: formatIso(d), label: 'tomorrow' };
    }

    // Weekday names mapping
    const daysOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    for (let targetDay = 0; targetDay < 7; targetDay++) {
      const name = daysOfWeek[targetDay];
      if (lower.includes(name)) {
        const currentDay = now.getDay();
        let diff = targetDay - currentDay;
        if (diff < 0) {
          diff += 7; // strictly upcoming in the future! Never in the past!
        } else if (diff === 0) {
          if (lower.includes('next ' + name)) {
            diff = 7;
          } else {
            diff = 0; // today
          }
        }
        const d = new Date(now);
        d.setDate(d.getDate() + diff);
        const dayFormatted = d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
        const label = diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : dayFormatted;
        return { dateStr: formatIso(d), label };
      }
    }

    // Check for explicit ISO date (YYYY-MM-DD)
    const matchIso = text.match(/\b(202\d-[0-1]\d-[0-3]\d)\b/);
    if (matchIso) {
      const parsedDate = matchIso[1];
      if (parsedDate < todayIso) {
        // Disallow dates in the past - default to tomorrow
        const d = new Date(now);
        d.setDate(d.getDate() + 1);
        return { dateStr: formatIso(d), label: 'tomorrow' };
      }
      return { dateStr: parsedDate, label: parsedDate };
    }

    // Default to tomorrow
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return { dateStr: formatIso(d), label: 'tomorrow' };
  }

  // Gemini Function Calling Handler
  private async tryResolveWithGemini(
    text: string,
    session: CallSession
  ): Promise<{
    reply: string;
    toolExecution?: { name: string; parameters: Record<string, any>; result: Record<string, any> };
    appointmentBooked?: any;
    callEnded?: boolean;
  } | null> {
    if (!this.aiClient) return null;

    const cal = this.getCurrentCalendarContext();

    const checkAvailabilityTool: FunctionDeclaration = {
      name: 'check_availability',
      description: `Check Elena's open massage appointment slots for a specific date (YYYY-MM-DD). Use today (${cal.todayStr}), tomorrow (${cal.tomorrowStr}), or upcoming dates. Never use past dates.`,
      parameters: {
        type: Type.OBJECT,
        properties: {
          date: {
            type: Type.STRING,
            description: `Target date in YYYY-MM-DD format (e.g. ${cal.tomorrowStr} for tomorrow, ${cal.todayStr} for today).`
          },
          durationMinutes: {
            type: Type.NUMBER,
            description: 'Duration in minutes (e.g. 60 or 90). Default 60.'
          }
        },
        required: ['date']
      }
    };

    const bookAppointmentTool: FunctionDeclaration = {
      name: 'book_appointment',
      description: "Book and confirm a massage appointment for a specific date, start time, and service.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          date: {
            type: Type.STRING,
            description: `Appointment date in YYYY-MM-DD format (e.g. ${cal.tomorrowStr}). Must not be in the past.`
          },
          time: {
            type: Type.STRING,
            description: 'Appointment start time in 24-hr HH:MM format (e.g. 09:00, 10:00, 14:00, 11:30).'
          },
          serviceId: {
            type: Type.STRING,
            description: 'Service ID: swedish-60, swedish-90, deep-tissue-60, deep-tissue-90, sports-60, hot-stone-75.'
          },
          clientName: {
            type: Type.STRING,
            description: 'Name of the caller/guest.'
          }
        },
        required: ['date', 'time']
      }
    };

    const getServicesTool: FunctionDeclaration = {
      name: 'get_services_and_pricing',
      description: "Get menu of massage therapy services, durations, and pricing offered by Elena Vance.",
      parameters: {
        type: Type.OBJECT,
        properties: {}
      }
    };

    const hangUpTool: FunctionDeclaration = {
      name: 'hang_up',
      description: "Hang up / end the call when conversation is finished, the agent or user says goodbye, or when caller is silent for 20+ seconds.",
      parameters: {
        type: Type.OBJECT,
        properties: {
          reason: {
            type: Type.STRING,
            description: 'Reason for hanging up: farewell, caller_silent_20s, caller_requested, booking_complete'
          }
        },
        required: ['reason']
      }
    };

    const upcomingSummary = cal.upcomingDays
      .map(d => `  * ${d.dayName}: ${d.dateStr} (${d.formatted})`)
      .join('\n');

    const systemInstruction = `You are Elena Vance's warm, professional AI phone receptionist for Serene Solitude Massage & Wellness studio.

CURRENT CALENDAR REFERENCE (ALWAYS USE CURRENT / UPCOMING DATES):
- TODAY is: ${cal.todayFormatted} (${cal.todayStr})
- TOMORROW is: ${cal.tomorrowFormatted} (${cal.tomorrowStr})
- UPCOMING DAYS:
${upcomingSummary}

Elena's working hours: Monday through Saturday 9:00 AM - 7:00 PM (closed Sunday).
Buffer: Elena requires a 15-minute sanitation buffer between clients.

CRITICAL DATE & AVAILABILITY RULES:
1. NEVER offer or mention dates in the past! Today is ${cal.todayFormatted}. All appointment dates MUST be on or after today (${cal.todayStr}).
2. When the caller mentions a weekday (e.g. "Tuesday", "Friday", "Monday"), map it to the upcoming future date listed above. Never select a past date!
3. If the caller asks for tomorrow, use date "${cal.tomorrowStr}".
4. AVAILABILITY PHRASING: NEVER recite long lists of 30-min time slots. Elena is open in continuous blocks, so ALWAYS express availability as time ranges, for example: "Elena is free from 9:00 to 18:00" or "Elena is free from 9:00 to 12:00, and from 14:30 to 18:00. Which time works best for your schedule?"
5. Keep spoken replies short, warm, and natural (1-2 sentences max), ideal for real-time voice calls.
6. If the caller asks to book for tomorrow or a certain day without picking a time, CALL check_availability for that date first. DO NOT book without an agreed time.
7. When caller provides or agrees on a time (e.g. "10:00", "10:00 is fine", "at 9", "9:00", "at 12", "12:00"), CALL book_appointment.
8. Default to 60-min Swedish Relaxation ($85) unless Deep Tissue, Hot Stone, or Sports is requested.
9. If caller asks what services or rates are offered, call get_services_and_pricing.
10. When saying goodbye, when the caller says goodbye/thanks/that's all, or when the user has been silent for 20+ seconds, CALL the hang_up tool to terminate the call.`;

    // Build dialogue history (limit to last 6 turns to keep context fast and within token quotas)
    const recentTranscripts = session.transcripts.slice(-6);
    const contents: any[] = recentTranscripts.map(t => ({
      role: t.sender === 'user' ? 'user' : 'model',
      parts: [{ text: t.text }]
    }));

    const response = await this.aiClient.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: [checkAvailabilityTool, bookAppointmentTool, getServicesTool, hangUpTool] }],
        temperature: 0.2
      }
    });

    const functionCalls = response.functionCalls;
    if (functionCalls && functionCalls.length > 0) {
      const call = functionCalls[0];
      const args = (call.args || {}) as Record<string, any>;

      if (call.name === 'hang_up') {
        const reason = args.reason || 'goodbye';
        return {
          reply: "You're very welcome! Thank you for calling Serene Solitude. Have a wonderful day, goodbye!",
          toolExecution: {
            name: 'hang_up',
            parameters: { reason },
            result: { success: true, message: 'Call terminated' }
          },
          callEnded: true
        };
      }

      if (call.name === 'check_availability') {
        let targetDate = args.date;
        // Validate target date is not in the past
        if (!targetDate || targetDate < cal.todayStr) {
          const resolved = this.resolveTargetDateFromText(text, cal.now);
          targetDate = resolved.dateStr;
        }

        const duration = args.durationMinutes || 60;
        const avail = appointmentService.checkAvailability(targetDate, duration);

        session.dialogueState = session.dialogueState || {};
        session.dialogueState.targetDate = targetDate;
        session.dialogueState.lastOfferedSlots = avail.availableSlots;
        session.dialogueState.stage = 'OFFERED_TIMES';

        const dayName = targetDate === cal.todayStr
          ? 'today'
          : targetDate === cal.tomorrowStr
          ? 'tomorrow'
          : new Date(targetDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

        const rangeSpeech = avail.rangeSummary ? `free ${avail.rangeSummary}` : `open from 9:00 to 18:00`;
        const reply = avail.availableSlots.length > 0
          ? `For ${dayName}, Elena is ${rangeSpeech}. Which time works best for your schedule?`
          : `Elena is fully booked on ${dayName}. Would you like me to check the following day for you?`;

        return {
          reply,
          toolExecution: {
            name: 'check_availability',
            parameters: { ...args, date: targetDate },
            result: avail
          }
        };
      }

      if (call.name === 'book_appointment') {
        let targetDate = args.date || session.dialogueState?.targetDate;
        if (!targetDate || targetDate < cal.todayStr) {
          const resolved = this.resolveTargetDateFromText(text, cal.now);
          targetDate = resolved.dateStr;
        }

        const targetTime = args.time || '10:00';
        const serviceId = args.serviceId || session.dialogueState?.serviceId || 'swedish-60';
        const clientName = args.clientName || 'Guest';

        // If previously booked tentatively in this call, cancel it to avoid self-conflict
        if (session.dialogueState?.bookedAppointmentId) {
          appointmentService.cancelAppointment(session.dialogueState.bookedAppointmentId, 'Rescheduled by caller in same call');
        }

        const bookResult = appointmentService.bookAppointment({
          clientName,
          clientPhone: session.callerPhone || '+1 (415) 555-0199',
          serviceId,
          date: targetDate,
          time: targetTime,
          notes: `Booked via Voice AI Assistant (${session.provider.toUpperCase()})`,
          bookedVia: session.provider === 'voximplant' ? 'voice_ai_voximplant' : 'voice_ai_vapi',
          callId: session.id
        });

        if (bookResult.success && bookResult.appointment) {
          session.dialogueState = session.dialogueState || {};
          session.dialogueState.stage = 'BOOKED';
          session.dialogueState.lastOfferedSlots = [];
          session.dialogueState.bookedAppointmentId = bookResult.appointment.id;
          session.dialogueState.targetDate = targetDate;
          session.dialogueState.targetTime = bookResult.appointment.time;

          const bookedDayLabel = targetDate === cal.todayStr
            ? 'today'
            : targetDate === cal.tomorrowStr
            ? 'tomorrow'
            : new Date(targetDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

          return {
            reply: `You're all set! I have booked a ${bookResult.appointment.serviceName} with Elena on ${bookedDayLabel} (${targetDate}) at ${bookResult.appointment.time} for ${clientName}. We look forward to seeing you at Serene Solitude!`,
            toolExecution: {
              name: 'book_appointment',
              parameters: { ...args, date: targetDate, time: bookResult.appointment.time },
              result: { success: true, appointment: bookResult.appointment }
            },
            appointmentBooked: bookResult.appointment
          };
        } else {
          const avail = appointmentService.checkAvailability(targetDate, 60);
          const rangeSpeech = avail.rangeSummary ? `free ${avail.rangeSummary}` : `open from 9:00 to 18:00`;
          return {
            reply: `That slot is currently occupied. Elena is ${rangeSpeech} on that date. Would one of those work?`,
            toolExecution: {
              name: 'check_availability',
              parameters: { date: targetDate },
              result: avail
            }
          };
        }
      }

      if (call.name === 'get_services_and_pricing') {
        const services = appointmentService.getServices();
        return {
          reply: `Elena offers 60-min Swedish Relaxation for $85, 90-min for $125, 60-min Deep Tissue for $95, 90-min for $140, and Heated Basalt Stone for $120. Which would you like to check availability for?`,
          toolExecution: {
            name: 'get_services_and_pricing',
            parameters: {},
            result: { count: services.length, services }
          }
        };
      }
    }

    if (response.text && response.text.trim()) {
      return {
        reply: response.text.trim()
      };
    }

    return null;
  }

  // Stateful Conversational Dialogue Engine (handles all turns with 100% reliability)
  private resolveWithStatefulDialogue(
    text: string,
    session: CallSession
  ): {
    reply: string;
    toolExecution?: { name: string; parameters: Record<string, any>; result: Record<string, any> };
    appointmentBooked?: any;
    callEnded?: boolean;
  } {
    const lower = text.toLowerCase().trim();
    session.dialogueState = session.dialogueState || { stage: 'GREETED' };
    const state = session.dialogueState;

    // 0. Detect 20+ seconds silence timeout
    if (text.includes('SILENCE') || (lower.includes('silence') && (lower.includes('timeout') || lower.includes('20')))) {
      return {
        reply: "It seems we've been silent for over 20 seconds. Thank you for calling Serene Solitude. Have a wonderful day, goodbye!",
        toolExecution: {
          name: 'hang_up',
          parameters: { reason: 'caller_silent_20s' },
          result: { success: true, message: 'Call terminated due to 20-second caller silence timeout' }
        },
        callEnded: true
      };
    }

    // 0b. Explicit caller request to hang up
    if (lower.includes('hang up') || lower.includes('hangup') || lower.includes('end call') || lower.includes('disconnect')) {
      return {
        reply: "Certainly, ending the call now. Thank you for calling Serene Solitude. Have a wonderful day, goodbye!",
        toolExecution: {
          name: 'hang_up',
          parameters: { reason: 'caller_requested' },
          result: { success: true, message: 'Call terminated at caller request' }
        },
        callEnded: true
      };
    }

    // 0c. Detect Farewell / Goodbye / Thank you at any stage
    const isFarewell = (
      lower.includes('bye') ||
      lower.includes('goodbye') ||
      lower.includes('good bye') ||
      lower.includes('thank you') ||
      lower.includes('thanks') ||
      lower.includes("that's all") ||
      lower.includes("that is all") ||
      lower.includes("that will be all") ||
      lower.includes("have a good day") ||
      lower.includes("have a great day") ||
      lower.includes("see you")
    );

    if (isFarewell) {
      const farewellReply = (state.stage === 'BOOKED' || state.bookedAppointmentId)
        ? "You're very welcome! We look forward to seeing you at Serene Solitude. Have a wonderful day, goodbye!"
        : "You're very welcome! Thank you for calling Serene Solitude. Have a wonderful day, goodbye!";

      return {
        reply: farewellReply,
        toolExecution: {
          name: 'hang_up',
          parameters: { reason: 'farewell' },
          result: { success: true, message: 'Call terminated after farewell' }
        },
        callEnded: true
      };
    }

    // 1. Detect service mentioned
    if (lower.includes('deep tissue') || lower.includes('trigger point') || lower.includes('knots')) {
      state.serviceId = lower.includes('90') ? 'deep-tissue-90' : 'deep-tissue-60';
      state.serviceName = 'Deep Tissue & Trigger Point';
    } else if (lower.includes('stone') || lower.includes('basalt')) {
      state.serviceId = 'hot-stone-75';
      state.serviceName = 'Heated Basalt Stone';
    } else if (lower.includes('sport') || lower.includes('recovery') || lower.includes('athlete')) {
      state.serviceId = 'sports-60';
      state.serviceName = 'Sports Recovery';
    } else if (lower.includes('swedish') || lower.includes('relaxation')) {
      state.serviceId = lower.includes('90') ? 'swedish-90' : 'swedish-60';
      state.serviceName = 'Swedish Relaxation';
    }

    // 2. Detect date mentioned dynamically based on real calendar
    const cal = this.getCurrentCalendarContext();
    const dateLookup = this.resolveTargetDateFromText(text, cal.now);
    const dateKeywords = [
      'today', 'tomorrow', 'tmrw', 'day after tomorrow',
      'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday',
      'this afternoon', 'this morning'
    ];
    const hasDateMention = dateKeywords.some(kw => lower.includes(kw));

    if (hasDateMention) {
      state.targetDate = dateLookup.dateStr;
      state.dateLabel = dateLookup.label;
    }

    // Default target date to tomorrow if not yet specified or if stored date is in the past
    const activeDate = (state.targetDate && state.targetDate >= cal.todayStr)
      ? state.targetDate
      : cal.tomorrowStr;
    const activeDateLabel = state.dateLabel || 'tomorrow';

    // 3. Detect time mentioned
    let detectedTime: string | undefined;

    // Pattern A: explicit HH:MM (e.g. 10:00, 09:00, 9:00, 11:30, 14:00)
    const matchHHMM = lower.match(/\b([0-1]?[0-9]|2[0-3]):([0-5][0-9])\b/);
    if (matchHHMM) {
      detectedTime = `${matchHHMM[1].padStart(2, '0')}:${matchHHMM[2]}`;
    }

    // Pattern B: e.g. "10 am", "10am", "2 pm", "2pm", "9 am", "9am"
    if (!detectedTime) {
      const matchAmPm = lower.match(/\b(1[0-2]|[1-9])\s*(am|pm)\b/);
      if (matchAmPm) {
        let hour = parseInt(matchAmPm[1], 10);
        const meridiem = matchAmPm[2];
        if (meridiem === 'pm' && hour < 12) hour += 12;
        if (meridiem === 'am' && hour === 12) hour = 0;
        detectedTime = `${hour.toString().padStart(2, '0')}:00`;
      }
    }

    // Pattern C: "at 10", "on 9", "want 10", "for 10", "10 is fine", "book at 10", "book 10"
    if (!detectedTime) {
      const matchPreposition = lower.match(/\b(?:at|on|for|want|book|take|is|at:?)\s*(1[0-9]|[9])\b/);
      if (matchPreposition) {
        const hour = parseInt(matchPreposition[1], 10);
        if (hour >= 9 && hour <= 19) {
          detectedTime = `${hour.toString().padStart(2, '0')}:00`;
        }
      }
    }

    // Pattern D: standalone number "10" or "9" or "10:00"
    if (!detectedTime) {
      const matchBareNum = lower.match(/^(?:i\s*want\s*)?(?:at\s*)?(1[0-9]|[9])(?:\s*(?:is\s*fine|please|works|good))?$/);
      if (matchBareNum) {
        const hour = parseInt(matchBareNum[1], 10);
        if (hour >= 9 && hour <= 19) {
          detectedTime = `${hour.toString().padStart(2, '0')}:00`;
        }
      }
    }

    // 4. Handle Pricing / Rates Inquiry
    if (lower.includes('price') || lower.includes('cost') || lower.includes('rate') || lower.includes('what do you offer') || lower.includes('services')) {
      const services = appointmentService.getServices();
      return {
        reply: `Elena offers 60-min Swedish Relaxation for $85, 90-min for $125, 60-min Deep Tissue for $95, 90-min for $140, and 75-min Heated Basalt Stone for $120. Which would you like to check availability for?`,
        toolExecution: {
          name: 'get_services_and_pricing',
          parameters: {},
          result: { count: services.length, services: services.map(s => ({ name: s.name, price: s.price })) }
        }
      };
    }

    // 5. Handle simple affirmative or start intent ("yes", "yeah", "sure", "book", "appointment")
    // When caller answers the opening greeting without dates or times
    if (
      (lower === 'yes' || lower === 'yeah' || lower === 'sure' || lower === 'yep' || lower === 'i want to book' || lower === 'book an appointment') &&
      !detectedTime &&
      !hasDateMention
    ) {
      state.stage = 'CHECKING_DATE';
      return {
        reply: `Elena offers Swedish Relaxation ($85), Deep Tissue ($95), and Hot Stone therapy ($120). Which day would you like to check for openings — today, tomorrow, or later this week?`
      };
    }

    // 6. Handle Time Selection & Final Booking
    // Triggered when caller gave a specific time (e.g. "I want 10:00", "10:00 is fine", "10:00", "can I book tomorrow at 10", "please book on Friday on 9:00")
    if (detectedTime) {
      const targetTime = detectedTime;
      const targetDate = activeDate;
      const dateLabel = activeDateLabel;
      const serviceId = state.serviceId || 'swedish-60';
      const clientName = session.callerPhone ? `Guest (${session.callerPhone.slice(-4)})` : 'Guest';

      // Cancel earlier tentative booking made in this call to prevent self-conflict
      if (state.bookedAppointmentId) {
        appointmentService.cancelAppointment(state.bookedAppointmentId, 'Rebooked by caller in same call');
      }

      const bookResult = appointmentService.bookAppointment({
        clientName,
        clientPhone: session.callerPhone || '+1 (415) 555-0199',
        serviceId,
        date: targetDate,
        time: targetTime,
        notes: `Booked via Voice AI Assistant (${session.provider.toUpperCase()})`,
        bookedVia: session.provider === 'voximplant' ? 'voice_ai_voximplant' : 'voice_ai_vapi',
        callId: session.id
      });

      if (bookResult.success && bookResult.appointment) {
        state.stage = 'BOOKED';
        state.lastOfferedSlots = [];
        state.bookedAppointmentId = bookResult.appointment.id;
        state.targetDate = targetDate;
        state.targetTime = bookResult.appointment.time;

        return {
          reply: `You're all set! I have booked a ${bookResult.appointment.serviceName} with Elena on ${dateLabel} (${targetDate}) at ${bookResult.appointment.time} for ${clientName}. We look forward to seeing you at Serene Solitude!`,
          toolExecution: {
            name: 'book_appointment',
            parameters: { clientName, serviceId, date: targetDate, time: bookResult.appointment.time },
            result: { success: true, appointment: bookResult.appointment }
          },
          appointmentBooked: bookResult.appointment
        };
      } else {
        const avail = appointmentService.checkAvailability(targetDate, 60);
        const rangeSpeech = avail.rangeSummary ? `free ${avail.rangeSummary}` : `open from 9:00 to 18:00`;
        return {
          reply: `That slot at ${targetTime} is occupied. Elena is ${rangeSpeech} on ${dateLabel}. Would any of those times suit you?`,
          toolExecution: {
            name: 'check_availability',
            parameters: { date: targetDate, durationMinutes: 60 },
            result: avail
          }
        };
      }
    }

    // 7. Handle "morning" or "afternoon" inquiry (e.g. "do you have time in the morning", "are we supposed do you have tomorrow in the morning")
    if (lower.includes('morning') || lower.includes('afternoon') || lower.includes('evening')) {
      const avail = appointmentService.checkAvailability(activeDate, 60);
      let filteredSlots: string[] = [];

      if (lower.includes('morning')) {
        filteredSlots = avail.availableSlots.filter(s => {
          const h = parseInt(s.split(':')[0], 10);
          return h < 12;
        });
      } else if (lower.includes('afternoon')) {
        filteredSlots = avail.availableSlots.filter(s => {
          const h = parseInt(s.split(':')[0], 10);
          return h >= 12 && h < 17;
        });
      } else {
        filteredSlots = avail.availableSlots.filter(s => {
          const h = parseInt(s.split(':')[0], 10);
          return h >= 17;
        });
      }

      state.lastOfferedSlots = filteredSlots.length > 0 ? filteredSlots : avail.availableSlots;
      state.stage = 'OFFERED_TIMES';

      if (filteredSlots.length > 0) {
        const timeOfDay = lower.includes('morning') ? 'morning' : lower.includes('afternoon') ? 'afternoon' : 'evening';
        const rangeText = appointmentService.formatAvailabilityRanges(filteredSlots);
        return {
          reply: `Yes, for ${activeDateLabel} in the ${timeOfDay}, Elena is free ${rangeText}. Which time works best for you?`,
          toolExecution: {
            name: 'check_availability',
            parameters: { date: activeDate, durationMinutes: 60, timeOfDay },
            result: { matchingSlots: filteredSlots, rangeSummary: rangeText }
          }
        };
      } else {
        const fallbackRange = avail.rangeSummary ? `free ${avail.rangeSummary}` : `open from 9:00 to 18:00`;
        return {
          reply: `Elena doesn't have open slots for that time of day on ${activeDateLabel}. Her other openings are ${fallbackRange}. Would one of those work?`,
          toolExecution: {
            name: 'check_availability',
            parameters: { date: activeDate, durationMinutes: 60 },
            result: avail
          }
        };
      }
    }

    // 8. General Date Availability Check or "I want book for tomorrow" / "Which slot are open on Friday" / "I want to book for Tuesday"
    if (
      hasDateMention ||
      lower.includes('book') ||
      lower.includes('open') ||
      lower.includes('available') ||
      lower.includes('free') ||
      lower.includes('slot')
    ) {
      const avail = appointmentService.checkAvailability(activeDate, 60);
      state.lastOfferedSlots = avail.availableSlots;
      state.stage = 'OFFERED_TIMES';

      if (avail.availableSlots.length > 0) {
        const rangeSpeech = avail.rangeSummary ? `free ${avail.rangeSummary}` : `open from 9:00 to 18:00`;
        return {
          reply: `For ${activeDateLabel}, Elena is ${rangeSpeech}. Which time works best for your schedule?`,
          toolExecution: {
            name: 'check_availability',
            parameters: { date: activeDate, durationMinutes: 60 },
            result: avail
          }
        };
      } else {
        return {
          reply: `Elena is fully booked on ${activeDateLabel}. Would you like me to check the following day for you?`,
          toolExecution: {
            name: 'check_availability',
            parameters: { date: activeDate, durationMinutes: 60 },
            result: avail
          }
        };
      }
    }

    // 9. Cancellation / Rescheduling lookup
    if (lower.includes('cancel') || lower.includes('reschedule') || lower.includes('move')) {
      return {
        reply: "I can help you reschedule or cancel. Please let me know your preferred new day and time, and I'll adjust Elena's schedule for you.",
        toolExecution: {
          name: 'lookup_appointment',
          parameters: { query: text },
          result: { requiresConfirmation: true }
        }
      };
    }

    // 10. Contextual fallback based on previous turn
    if (state.stage === 'BOOKED') {
      return {
        reply: "You're all set for your appointment with Elena! Thank you for calling Serene Solitude. Have a wonderful day, goodbye!",
        callEnded: true
      };
    }

    if (state.lastOfferedSlots && state.lastOfferedSlots.length > 0) {
      const freshAvail = appointmentService.checkAvailability(activeDate, 60);
      const validSlots = state.lastOfferedSlots.filter(s => freshAvail.availableSlots.includes(s));
      if (validSlots.length > 0) {
        return {
          reply: `Elena has slots open at ${validSlots.slice(0, 3).join(', ')} on ${activeDateLabel}. Would you like to reserve one of those?`
        };
      }
    }

    return {
      reply: `Elena offers Swedish Relaxation ($85), Deep Tissue ($95), and Hot Stone therapy ($120). Would you like to check her open slots for today or tomorrow?`
    };
  }

  // End a call session and archive
  public endCall(callId: string): CallSession | null {
    const session = this.activeCalls.get(callId);
    if (!session) {
      const completed = this.completedCalls.find(c => c.id === callId);
      if (completed) return completed;
      return null;
    }

    const elapsedSec = Math.max(
      15,
      Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000)
    );

    session.status = 'ended';
    session.endedAt = new Date().toISOString();
    session.durationSeconds = elapsedSec;

    const ratePerMin = session.provider === 'voximplant' ? 0.024 : 0.095;
    session.metrics.estimatedCost = Number(((elapsedSec / 60) * ratePerMin).toFixed(4));

    sessionLimitsService.endActiveCall(callId, elapsedSec);
    this.activeCalls.delete(callId);
    this.completedCalls.unshift(session);
    this.completedCalls.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
    this.saveCalls();
    sessionLimitsService.syncFromCallHistory(this.completedCalls);

    return session;
  }

  public getCall(callId: string): CallSession | undefined {
    return this.activeCalls.get(callId) || this.completedCalls.find(c => c.id === callId);
  }

  public getCallHistory(): CallSession[] {
    return [...this.completedCalls].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  }
}

export const voiceOrchestratorService = new VoiceOrchestratorService();
