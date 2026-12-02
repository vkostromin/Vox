export type ProviderType = 'voximplant' | 'vapi';

export type AppointmentStatus = 'confirmed' | 'pending' | 'cancelled' | 'completed';

export interface MassageService {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
  description: string;
  category: 'Relaxation' | 'Therapeutic' | 'Specialty';
}

export interface Appointment {
  id: string;
  clientName: string;
  clientPhone: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  price: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  endTime: string; // HH:mm
  status: AppointmentStatus;
  notes?: string;
  bookedVia: 'voice_ai_voximplant' | 'voice_ai_vapi' | 'manual';
  callId?: string;
  createdAt: string;
}

export interface TimeSlot {
  time: string; // HH:mm
  endTime: string; // HH:mm
  available: boolean;
  reason?: string;
  appointment?: Appointment;
  isBuffer?: boolean;
  slotType?: 'available' | 'booked' | 'buffer';
  slotIndex?: number;
  totalSlotsOccupied?: number;
  canFit60min?: boolean;
}

export interface MasterProfile {
  id: string;
  name: string;
  title: string;
  studioName: string;
  bio: string;
  address: string;
  workingDays: number[]; // 0 = Sunday, 1 = Monday, etc.
  startHour: string; // "09:00"
  endHour: string; // "19:00"
  bufferMinutes: number; // 15
  phone: string;
  services: MassageService[];
}

export interface CallSession {
  id: string;
  provider: ProviderType;
  callerId: string;
  callerPhone?: string;
  status: 'initiating' | 'connected' | 'in_call' | 'ended' | 'failed';
  startedAt: string;
  endedAt?: string;
  durationSeconds: number;
  webrtcData: {
    sessionId: string;
    token: string;
    endpoint: string;
    applicationName: string;
    ruleId?: string;
    roomUrl?: string;
  };
  metrics: {
    latencyMs: number;
    packetLossPct: number;
    audioCodec: string;
    estimatedCost: number;
  };
  transcripts: Array<{
    sender: 'assistant' | 'user' | 'system';
    text: string;
    timestamp: string;
    toolCall?: {
      name: string;
      parameters: Record<string, any>;
      result: Record<string, any>;
    };
  }>;
  bookingResult?: {
    appointmentId: string;
    serviceName: string;
    date: string;
    time: string;
  };
  dialogueState?: {
    intent?: 'booking' | 'inquiry' | 'reschedule';
    targetDate?: string;
    dateLabel?: string;
    targetTime?: string;
    serviceId?: string;
    serviceName?: string;
    clientName?: string;
    lastOfferedSlots?: string[];
    bookedAppointmentId?: string;
    stage?: 'GREETED' | 'CHECKING_DATE' | 'OFFERED_TIMES' | 'CONFIRMING' | 'BOOKED';
  };
}

export interface SessionLimits {
  maxConcurrentCalls: number;
  currentActiveCalls: number;
  maxCallDurationMinutes: number;
  monthlyQuotaMinutes: number;
  usedMinutesThisMonth: number;
  rateLimitPerMinute: number;
  isAllowed: boolean;
  blockReason?: string;
}
