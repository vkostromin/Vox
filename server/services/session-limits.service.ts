import { SessionLimits } from '../types.js';

export class SessionLimitsService {
  private activeCallIds = new Set<string>();
  private ipRequestTimestamps = new Map<string, number[]>();

  // Configuration limits for the solo massage practice voice concierge
  private maxConcurrentCalls = 3;
  private maxCallDurationMinutes = 15;
  private monthlyQuotaMinutes = 500;
  private usedMinutesThisMonth = 0; // Dynamically calculated from completed calls in call-history.json
  private rateLimitPerMinute = 8; // Max 8 call attempts per min per IP

  // Calculate actual voice minutes consumed this calendar month from call records
  public syncFromCallHistory(calls: Array<{ startedAt?: string; durationSeconds?: number }>) {
    const currentMonthPrefix = new Date().toISOString().slice(0, 7); // e.g. "2026-09"
    let totalSeconds = 0;

    for (const call of calls) {
      if (call.startedAt && call.startedAt.startsWith(currentMonthPrefix)) {
        totalSeconds += Math.max(0, call.durationSeconds || 0);
      }
    }

    // Standard telephony billing: bill by minute (each call rounded up or summed)
    this.usedMinutesThisMonth = Math.ceil(totalSeconds / 60);
  }

  public getLimits(): SessionLimits {
    return {
      maxConcurrentCalls: this.maxConcurrentCalls,
      currentActiveCalls: this.activeCallIds.size,
      maxCallDurationMinutes: this.maxCallDurationMinutes,
      monthlyQuotaMinutes: this.monthlyQuotaMinutes,
      usedMinutesThisMonth: this.usedMinutesThisMonth,
      rateLimitPerMinute: this.rateLimitPerMinute,
      isAllowed: this.activeCallIds.size < this.maxConcurrentCalls && this.usedMinutesThisMonth < this.monthlyQuotaMinutes
    };
  }

  // Validate session request before creating a call
  public validateCallRequest(clientIp: string): { allowed: boolean; reason?: string; limits: SessionLimits } {
    const limits = this.getLimits();

    // 1. Check monthly voice minute quota
    if (this.usedMinutesThisMonth >= this.monthlyQuotaMinutes) {
      return {
        allowed: false,
        reason: `Monthly voice AI quota exceeded (${this.usedMinutesThisMonth}/${this.monthlyQuotaMinutes} min). Please upgrade plan.`,
        limits
      };
    }

    // 2. Check maximum concurrent calls on solo master line
    if (this.activeCallIds.size >= this.maxConcurrentCalls) {
      return {
        allowed: false,
        reason: `Line is currently busy (${this.activeCallIds.size}/${this.maxConcurrentCalls} concurrent calls active). Please try again in 1 minute.`,
        limits
      };
    }

    // 3. Rate limiting per client IP
    const now = Date.now();
    const timestamps = this.ipRequestTimestamps.get(clientIp) || [];
    const windowStart = now - 60 * 1000;
    const recent = timestamps.filter(t => t > windowStart);

    if (recent.length >= this.rateLimitPerMinute) {
      return {
        allowed: false,
        reason: `Rate limit exceeded. Maximum ${this.rateLimitPerMinute} call requests per minute.`,
        limits
      };
    }

    recent.push(now);
    this.ipRequestTimestamps.set(clientIp, recent);

    return {
      allowed: true,
      limits
    };
  }

  public registerActiveCall(callId: string) {
    this.activeCallIds.add(callId);
  }

  public endActiveCall(callId: string, durationSeconds: number) {
    this.activeCallIds.delete(callId);
    const durationMinutes = Math.ceil(durationSeconds / 60);
    this.usedMinutesThisMonth += durationMinutes;
  }
}

export const sessionLimitsService = new SessionLimitsService();
