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
  date: string;
  time: string;
  endTime: string;
  status: AppointmentStatus;
  notes?: string;
  bookedVia: 'voice_ai_voximplant' | 'voice_ai_vapi' | 'manual';
  callId?: string;
  createdAt: string;
}

export interface TimeSlot {
  time: string;
  endTime: string;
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
  workingDays: number[];
  startHour: string;
  endHour: string;
  bufferMinutes: number;
  phone: string;
  services: MassageService[];
}

export interface CallTranscript {
  sender: 'assistant' | 'user' | 'system';
  text: string;
  timestamp: string;
  toolCall?: {
    name: string;
    parameters: Record<string, any>;
    result: Record<string, any>;
  };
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
  transcripts: CallTranscript[];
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

export interface ProviderBenchmark {
  id: string;
  name: string;
  category: string;
  costPerMinute: number;
  breakdown: {
    orchestration: string;
    telephonyWebRtc: string;
    sttTtsMarkup: string;
  };
  metrics: {
    avgLatencyP50: number;
    avgLatencyP99: number;
    carrierInterconnects: string;
    callScaleProven: string;
    globalEdgePops: number;
    audioDropRate: string;
  };
  architecture: {
    callInitiation: string;
    securityModel: string;
    edgeEngine: string;
    byoInfrastructure: string;
  };
  pros: string[];
  cons: string[];
}
