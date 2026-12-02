import { Appointment, CallSession, MasterProfile, MassageService, ProviderBenchmark, SessionLimits, TimeSlot } from '../types';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestJson<T>(
  url: string,
  init?: RequestInit,
  fallbackErrorMessage = 'Request failed'
): Promise<T> {
  const maxAttempts = 3;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(url, init);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawText = await res.text();
      const trimmed = rawText.trim();
      const looksLikeHtml =
        contentType.includes('text/html') ||
        trimmed.startsWith('<!doctype') ||
        trimmed.startsWith('<!DOCTYPE') ||
        trimmed.startsWith('<html');

      const isTransientStatus = res.status === 502 || res.status === 503 || res.status === 504;

      if ((looksLikeHtml || isTransientStatus) && attempt < maxAttempts - 1) {
        await sleep(500 * (attempt + 1));
        continue;
      }

      if (looksLikeHtml) {
        throw new Error(
          `Backend API returned HTML instead of JSON (HTTP ${res.status}) for ${url}. Ensure the Express server is running.`
        );
      }

      let data: any = null;
      if (trimmed) {
        try {
          data = JSON.parse(trimmed);
        } catch {
          if (attempt < maxAttempts - 1) {
            await sleep(500 * (attempt + 1));
            continue;
          }
          throw new Error(
            `Invalid JSON response from ${url} (HTTP ${res.status}): ${trimmed.slice(0, 120)}`
          );
        }
      }

      if (!res.ok) {
        throw new Error(data?.error || data?.message || `${fallbackErrorMessage} (HTTP ${res.status})`);
      }

      return data as T;
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxAttempts - 1 && (err?.name === 'TypeError' || /Failed to fetch|NetworkError/i.test(lastError.message))) {
        await sleep(500 * (attempt + 1));
        continue;
      }
      if (attempt >= maxAttempts - 1) {
        break;
      }
    }
  }

  throw lastError || new Error(fallbackErrorMessage);
}

export const api = {
  // Profile & Services
  async getProfile(): Promise<MasterProfile> {
    return requestJson<MasterProfile>('/api/profile', undefined, 'Failed to fetch profile');
  },

  async getServices(): Promise<MassageService[]> {
    return requestJson<MassageService[]>('/api/services', undefined, 'Failed to fetch services');
  },

  // Appointments & Schedule
  async getSchedule(date: string): Promise<{ date: string; slots: TimeSlot[]; masterWorking: boolean }> {
    return requestJson(`/api/schedule?date=${encodeURIComponent(date)}`, undefined, 'Failed to fetch schedule');
  },

  async getAppointments(date?: string): Promise<Appointment[]> {
    const url = date ? `/api/appointments?date=${encodeURIComponent(date)}` : '/api/appointments';
    return requestJson<Appointment[]>(url, undefined, 'Failed to fetch appointments');
  },

  async checkAvailability(date: string, durationMinutes = 60): Promise<{
    availableSlots: string[];
    date: string;
    isWorkingDay: boolean;
    message: string;
    rangeSummary?: string;
    ranges?: { start: string; end: string }[];
  }> {
    return requestJson(
      '/api/appointments/check',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, durationMinutes })
      },
      'Failed to check availability'
    );
  },

  async bookAppointment(params: {
    clientName: string;
    clientPhone?: string;
    serviceId: string;
    date: string;
    time: string;
    notes?: string;
    bookedVia?: 'voice_ai_voximplant' | 'voice_ai_vapi' | 'manual';
  }): Promise<{ success: boolean; appointment: Appointment }> {
    return requestJson(
      '/api/appointments/book',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      },
      'Failed to book appointment'
    );
  },

  async cancelAppointment(id: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return requestJson(
      `/api/appointments/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      },
      'Failed to cancel appointment'
    );
  },

  // Calls & Limits
  async getSessionLimits(): Promise<SessionLimits> {
    return requestJson<SessionLimits>('/api/calls/limits', undefined, 'Failed to fetch limits');
  },

  async startCall(provider: 'voximplant' | 'vapi', callerPhone?: string): Promise<{
    success: boolean;
    call: CallSession;
    limits: SessionLimits;
  }> {
    return requestJson(
      '/api/calls/start',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, callerPhone })
      },
      'Server rejected call session'
    );
  },

  async interactCall(callId: string, text: string): Promise<{
    reply: string;
    toolExecution?: {
      name: string;
      parameters: Record<string, any>;
      result: Record<string, any>;
    };
    appointmentBooked?: Appointment;
    updatedSession: CallSession;
    callEnded?: boolean;
  }> {
    return requestJson(
      `/api/calls/${encodeURIComponent(callId)}/interact`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      },
      'Interaction failed'
    );
  },

  async endCall(callId: string): Promise<{
    success: boolean;
    call: CallSession;
    limits: SessionLimits;
  }> {
    return requestJson(
      `/api/calls/${encodeURIComponent(callId)}/end`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      },
      'Failed to end call'
    );
  },

  async hangUpCall(callId: string, reason = 'caller_silent_20s'): Promise<{
    reply: string;
    toolExecution?: {
      name: string;
      parameters: Record<string, any>;
      result: Record<string, any>;
    };
    appointmentBooked?: Appointment;
    updatedSession: CallSession;
    callEnded?: boolean;
  }> {
    return requestJson(
      `/api/calls/${encodeURIComponent(callId)}/hang-up`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      },
      'Failed to hang up call'
    );
  },

  async getCallHistory(): Promise<CallSession[]> {
    return requestJson<CallSession[]>('/api/calls/history', undefined, 'Failed to fetch call history');
  },

  // Benchmark
  async getBenchmark(minutes = 5000): Promise<{
    comparison: {
      providers: { voximplant: ProviderBenchmark; vapi: ProviderBenchmark };
      savingsSummary: { priceDifferencePct: number; savingsPer10kMinutes: number; latencyAdvantageMs: number };
    };
    calculation: { minutes: number; voximplantCost: number; vapiCost: number; savings: number; savingsPct: number };
  }> {
    return requestJson(`/api/benchmark?minutes=${minutes}`, undefined, 'Failed to fetch benchmark');
  },

  // Voximplant Management & Rule Helper
  async getVoximplantConfig(): Promise<{
    accountId: string;
    hasApiKey: boolean;
    maskedApiKey: string;
    appName: string;
    ruleId?: string;
  }> {
    return requestJson('/api/voximplant/config', undefined, 'Failed to fetch Voximplant config');
  },

  async saveVoximplantConfig(config: {
    accountId?: string;
    apiKey?: string;
    appName?: string;
    ruleId?: string;
  }): Promise<{ success: boolean; message: string }> {
    return requestJson(
      '/api/voximplant/config',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      },
      'Failed to save Voximplant config'
    );
  },

  async verifyVoximplantCredentials(accountId?: string, apiKey?: string): Promise<{
    valid: boolean;
    accountName?: string;
    balance?: number;
    currency?: string;
    error?: string;
  }> {
    return requestJson(
      '/api/voximplant/verify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, apiKey })
      },
      'Failed to verify Voximplant credentials'
    );
  },

  async getVoximplantRules(): Promise<{ success: boolean; rules?: any[]; error?: string }> {
    return requestJson('/api/voximplant/rules', undefined, 'Failed to fetch Voximplant rules');
  },

  async autoSetupVoximplantRule(appName?: string): Promise<{
    success: boolean;
    ruleId?: number;
    scenarioId?: number;
    message: string;
  }> {
    return requestJson(
      '/api/voximplant/auto-setup',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appName })
      },
      'Failed to auto-setup Voximplant rule'
    );
  }
};
