import { Appointment, CallSession, MasterProfile, MassageService, ProviderBenchmark, SessionLimits, TimeSlot } from '../types';

export const api = {
  // Profile & Services
  async getProfile(): Promise<MasterProfile> {
    const res = await fetch('/api/profile');
    if (!res.ok) throw new Error('Failed to fetch profile');
    return res.json();
  },

  async getServices(): Promise<MassageService[]> {
    const res = await fetch('/api/services');
    if (!res.ok) throw new Error('Failed to fetch services');
    return res.json();
  },

  // Appointments & Schedule
  async getSchedule(date: string): Promise<{ date: string; slots: TimeSlot[]; masterWorking: boolean }> {
    const res = await fetch(`/api/schedule?date=${encodeURIComponent(date)}`);
    if (!res.ok) throw new Error('Failed to fetch schedule');
    return res.json();
  },

  async getAppointments(date?: string): Promise<Appointment[]> {
    const url = date ? `/api/appointments?date=${encodeURIComponent(date)}` : '/api/appointments';
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch appointments');
    return res.json();
  },

  async checkAvailability(date: string, durationMinutes = 60): Promise<{
    availableSlots: string[];
    date: string;
    isWorkingDay: boolean;
    message: string;
  }> {
    const res = await fetch('/api/appointments/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, durationMinutes })
    });
    if (!res.ok) throw new Error('Failed to check availability');
    return res.json();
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
    const res = await fetch('/api/appointments/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to book appointment');
    return data;
  },

  async cancelAppointment(id: string, reason?: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`/api/appointments/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to cancel appointment');
    return data;
  },

  // Calls & Limits
  async getSessionLimits(): Promise<SessionLimits> {
    const res = await fetch('/api/calls/limits');
    if (!res.ok) throw new Error('Failed to fetch limits');
    return res.json();
  },

  async startCall(provider: 'voximplant' | 'vapi', callerPhone?: string): Promise<{
    success: boolean;
    call: CallSession;
    limits: SessionLimits;
  }> {
    const res = await fetch('/api/calls/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, callerPhone })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Server rejected call session');
    return data;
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
    const res = await fetch(`/api/calls/${callId}/interact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Interaction failed');
    return data;
  },

  async endCall(callId: string): Promise<{
    success: boolean;
    call: CallSession;
    limits: SessionLimits;
  }> {
    const res = await fetch(`/api/calls/${callId}/end`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to end call');
    return data;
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
    const res = await fetch(`/api/calls/${callId}/hang-up`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to hang up call');
    return data;
  },

  async getCallHistory(): Promise<CallSession[]> {
    const res = await fetch('/api/calls/history');
    if (!res.ok) throw new Error('Failed to fetch call history');
    return res.json();
  },

  // Benchmark
  async getBenchmark(minutes = 5000): Promise<{
    comparison: {
      providers: { voximplant: ProviderBenchmark; vapi: ProviderBenchmark };
      savingsSummary: { priceDifferencePct: number; savingsPer10kMinutes: number; latencyAdvantageMs: number };
    };
    calculation: { minutes: number; voximplantCost: number; vapiCost: number; savings: number; savingsPct: number };
  }> {
    const res = await fetch(`/api/benchmark?minutes=${minutes}`);
    if (!res.ok) throw new Error('Failed to fetch benchmark');
    return res.json();
  },

  // Voximplant Management & Rule Helper
  async getVoximplantConfig(): Promise<{
    accountId: string;
    hasApiKey: boolean;
    maskedApiKey: string;
    appName: string;
    ruleId?: string;
  }> {
    const res = await fetch('/api/voximplant/config');
    if (!res.ok) throw new Error('Failed to fetch Voximplant config');
    return res.json();
  },

  async saveVoximplantConfig(config: {
    accountId?: string;
    apiKey?: string;
    appName?: string;
    ruleId?: string;
  }): Promise<{ success: boolean; message: string }> {
    const res = await fetch('/api/voximplant/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    return res.json();
  },

  async verifyVoximplantCredentials(accountId?: string, apiKey?: string): Promise<{
    valid: boolean;
    accountName?: string;
    balance?: number;
    currency?: string;
    error?: string;
  }> {
    const res = await fetch('/api/voximplant/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, apiKey })
    });
    return res.json();
  },

  async getVoximplantRules(): Promise<{ success: boolean; rules?: any[]; error?: string }> {
    const res = await fetch('/api/voximplant/rules');
    return res.json();
  },

  async autoSetupVoximplantRule(appName?: string): Promise<{
    success: boolean;
    ruleId?: number;
    scenarioId?: number;
    message: string;
  }> {
    const res = await fetch('/api/voximplant/auto-setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appName })
    });
    return res.json();
  }
};
