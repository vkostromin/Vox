import fs from 'fs';
import path from 'path';
import { Appointment, MassageService, MasterProfile, TimeSlot } from '../types.js';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const APPOINTMENTS_FILE = path.join(DATA_DIR, 'appointments.json');

export class AppointmentService {
  private masterProfile: MasterProfile = {
    id: 'master-elena',
    name: process.env.PRACTITIONER_NAME || 'Elena Vance, LMT',
    title: process.env.PRACTITIONER_TITLE || 'Licensed Massage Therapist & Bodywork Specialist',
    studioName: process.env.STUDIO_NAME || 'Serene Solitude Massage & Wellness',
    bio: 'Solo private practice specializing in neuromuscular trigger point therapy, restorative Swedish massage, and sports injury rehabilitation.',
    address: process.env.STUDIO_ADDRESS || '450 Sutter St, Suite 820, San Francisco, CA',
    workingDays: [1, 2, 3, 4, 5, 6], // Mon-Sat
    startHour: process.env.WORKING_START_HOUR || '09:00',
    endHour: process.env.WORKING_END_HOUR || '19:00',
    bufferMinutes: Number(process.env.BUFFER_MINUTES) || 15,
    phone: process.env.STUDIO_PHONE || '+1 (415) 555-0100',
    services: [
      {
        id: 'swedish-60',
        name: 'Swedish Relaxation Massage (60 min)',
        durationMinutes: 60,
        price: 85,
        description: 'Gentle, flowing strokes to release muscular tension, improve circulation, and induce deep systemic calm.',
        category: 'Relaxation'
      },
      {
        id: 'swedish-90',
        name: 'Swedish Relaxation Massage (90 min)',
        durationMinutes: 90,
        price: 125,
        description: 'Extended full-body restorative session including scalp massage and warm towel compress.',
        category: 'Relaxation'
      },
      {
        id: 'deep-tissue-60',
        name: 'Deep Tissue & Trigger Point (60 min)',
        durationMinutes: 60,
        price: 95,
        description: 'Focused slow friction work targeting chronic postural tension, scapular knots, and lower back stiffness.',
        category: 'Therapeutic'
      },
      {
        id: 'deep-tissue-90',
        name: 'Deep Tissue & Trigger Point (90 min)',
        durationMinutes: 90,
        price: 140,
        description: 'Comprehensive deep bodywork addressing multiple muscle kinetic chains with focused myofascial release.',
        category: 'Therapeutic'
      },
      {
        id: 'sports-60',
        name: 'Sports Recovery & Remedial (60 min)',
        durationMinutes: 60,
        price: 95,
        description: 'Dynamic stretching, assisted PNF mobility work, and targeted flushing for runners and athletes.',
        category: 'Therapeutic'
      },
      {
        id: 'hot-stone-75',
        name: 'Heated Basalt Stone & Aromatherapy (75 min)',
        durationMinutes: 75,
        price: 120,
        description: 'Warm volcanic stones paired with therapeutic lavender and frankincense botanical oils.',
        category: 'Specialty'
      }
    ]
  };

  private appointments: Appointment[] = [];

  constructor() {
    this.loadAppointments();
  }

  private saveAppointments() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(APPOINTMENTS_FILE, JSON.stringify(this.appointments, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[AppointmentService] Failed to save appointments to file:', err);
    }
  }

  private loadAppointments() {
    try {
      if (fs.existsSync(APPOINTMENTS_FILE)) {
        const raw = fs.readFileSync(APPOINTMENTS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.appointments = parsed;
          const todayStr = new Date().toISOString().split('T')[0];
          const hasCurrentOrUpcoming = this.appointments.some(a => a.date >= todayStr && a.status !== 'cancelled');
          if (hasCurrentOrUpcoming) {
            return;
          }
        }
      }
    } catch (err) {
      console.warn('[AppointmentService] Failed to read appointments file, using seed:', err);
    }
    this.seedInitialAppointments();
    this.saveAppointments();
  }

  private seedInitialAppointments() {
    const today = new Date();
    const formatDate = (offsetDays: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() + offsetDays);
      return d.toISOString().split('T')[0];
    };

    const d0 = formatDate(0); // Today
    const d1 = formatDate(1); // Tomorrow
    const d2 = formatDate(2);
    const d3 = formatDate(3);

    this.appointments = [
      {
        id: 'apt-101',
        clientName: 'Marcus Cole',
        clientPhone: '+1 (415) 302-8491',
        serviceId: 'deep-tissue-60',
        serviceName: 'Deep Tissue & Trigger Point (60 min)',
        durationMinutes: 60,
        price: 95,
        date: d0,
        time: '10:00',
        endTime: '11:00',
        status: 'confirmed',
        notes: 'Focus on upper traps and right shoulder impingement.',
        bookedVia: 'manual',
        createdAt: new Date().toISOString()
      },
      {
        id: 'apt-102',
        clientName: 'Clara Oswald',
        clientPhone: '+1 (415) 921-7734',
        serviceId: 'swedish-90',
        serviceName: 'Swedish Relaxation Massage (90 min)',
        durationMinutes: 90,
        price: 125,
        date: d0,
        time: '14:00',
        endTime: '15:30',
        status: 'confirmed',
        notes: 'Requested lavender essential oil and low ambient light.',
        bookedVia: 'manual',
        createdAt: new Date().toISOString()
      },
      {
        id: 'apt-103',
        clientName: 'David Chen',
        clientPhone: '+1 (415) 448-1290',
        serviceId: 'sports-60',
        serviceName: 'Sports Recovery & Remedial (60 min)',
        durationMinutes: 60,
        price: 95,
        date: d1,
        time: '11:30',
        endTime: '12:30',
        status: 'confirmed',
        notes: 'Half-marathon runner, focus on calves and IT band.',
        bookedVia: 'manual',
        createdAt: new Date().toISOString()
      },
      {
        id: 'apt-104',
        clientName: 'Emily Vance',
        clientPhone: '+1 (415) 670-3849',
        serviceId: 'hot-stone-75',
        serviceName: 'Heated Basalt Stone & Aromatherapy (75 min)',
        durationMinutes: 75,
        price: 120,
        date: d1,
        time: '16:00',
        endTime: '17:15',
        status: 'confirmed',
        notes: 'First time visiting, birthday gift from sister.',
        bookedVia: 'voice_ai_voximplant',
        createdAt: new Date().toISOString()
      },
      {
        id: 'apt-105',
        clientName: 'Arthur Dent',
        clientPhone: '+1 (415) 831-2940',
        serviceId: 'deep-tissue-60',
        serviceName: 'Deep Tissue & Trigger Point (60 min)',
        durationMinutes: 60,
        price: 95,
        date: d2,
        time: '09:30',
        endTime: '10:30',
        status: 'confirmed',
        notes: 'Frequent desk worker lower back pain.',
        bookedVia: 'manual',
        createdAt: new Date().toISOString()
      },
      {
        id: 'apt-106',
        clientName: 'Hannah Abbott',
        clientPhone: '+1 (415) 552-9018',
        serviceId: 'swedish-60',
        serviceName: 'Swedish Relaxation Massage (60 min)',
        durationMinutes: 60,
        price: 85,
        date: d3,
        time: '13:00',
        endTime: '14:00',
        status: 'confirmed',
        notes: 'Regular monthly client.',
        bookedVia: 'manual',
        createdAt: new Date().toISOString()
      }
    ];
  }

  public getProfile(): MasterProfile {
    return this.masterProfile;
  }

  public getServices(): MassageService[] {
    return this.masterProfile.services;
  }

  public getAppointments(date?: string): Appointment[] {
    if (date) {
      return this.appointments.filter(a => a.date === date && a.status !== 'cancelled');
    }
    return this.appointments.filter(a => a.status !== 'cancelled');
  }

  public getAllAppointments(): Appointment[] {
    return this.appointments;
  }

  // Calculate open and occupied time slots for a given date (30-minute intervals)
  public getScheduleForDate(dateStr: string): { date: string; slots: TimeSlot[]; masterWorking: boolean } {
    const date = new Date(dateStr + 'T00:00:00');
    const dayOfWeek = date.getDay();

    if (!this.masterProfile.workingDays.includes(dayOfWeek)) {
      return {
        date: dateStr,
        slots: [],
        masterWorking: false
      };
    }

    const dayAppointments = this.appointments.filter(
      a => a.date === dateStr && a.status !== 'cancelled'
    );

    const [startH, startM] = this.masterProfile.startHour.split(':').map(Number);
    const [endH, endM] = this.masterProfile.endHour.split(':').map(Number);

    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    // Precompute which slots can fit a full 60-min treatment
    const available60minSlots = new Set(this.checkAvailability(dateStr, 60).availableSlots);

    // Slot increment: 30-minute intervals
    const interval = 30;
    const slots: TimeSlot[] = [];

    for (let m = startMinutes; m + interval <= endMinutes; m += interval) {
      const slotStart = m;
      const slotEnd = m + interval;
      const slotTimeStr = this.minutesToTimeStr(slotStart);
      const slotEndTimeStr = this.minutesToTimeStr(slotEnd);

      // Check if slot falls within any active treatment
      const activeTreatment = dayAppointments.find(apt => {
        const aptStart = this.timeStrToMinutes(apt.time);
        const aptEnd = this.timeStrToMinutes(apt.endTime);
        return slotStart < aptEnd && slotEnd > aptStart;
      });

      if (activeTreatment) {
        const aptStart = this.timeStrToMinutes(activeTreatment.time);
        const totalSlotsOccupied = Math.ceil(activeTreatment.durationMinutes / interval);
        const rawIndex = Math.floor((slotStart - aptStart) / interval) + 1;
        const slotIndex = Math.max(1, Math.min(totalSlotsOccupied, rawIndex));

        slots.push({
          time: slotTimeStr,
          endTime: slotEndTimeStr,
          available: false,
          slotType: 'booked',
          slotIndex,
          totalSlotsOccupied,
          reason: `${activeTreatment.serviceName} (${activeTreatment.clientName}) • Slot ${slotIndex} of ${totalSlotsOccupied}`,
          appointment: activeTreatment
        });
        continue;
      }

      // Check if slot falls within the 15-minute buffer of an appointment
      const bufferAppointment = dayAppointments.find(apt => {
        const aptEnd = this.timeStrToMinutes(apt.endTime);
        const bufferEnd = aptEnd + this.masterProfile.bufferMinutes;
        return slotStart < bufferEnd && slotEnd > aptEnd;
      });

      if (bufferAppointment) {
        slots.push({
          time: slotTimeStr,
          endTime: slotEndTimeStr,
          available: false,
          slotType: 'buffer',
          isBuffer: true,
          reason: `Sanitation Buffer (Elena Vance • 15 min after ${bufferAppointment.clientName})`,
          appointment: bufferAppointment
        });
        continue;
      }

      // Open 30-minute slot
      const canFit60 = available60minSlots.has(slotTimeStr);
      slots.push({
        time: slotTimeStr,
        endTime: slotEndTimeStr,
        available: true,
        slotType: 'available',
        canFit60min: canFit60
      });
    }

    return {
      date: dateStr,
      slots,
      masterWorking: true
    };
  }

  // Format a list of 30-min start time slots into conversational time ranges (e.g. "from 9:00 to 18:00" or "from 9:00 to 11:30 and from 14:30 to 18:00")
  public formatAvailabilityRanges(slots: string[]): string {
    if (!slots || slots.length === 0) return 'no open slots';

    const mins = slots
      .map(s => {
        const [h, m] = s.split(':').map(Number);
        return h * 60 + m;
      })
      .sort((a, b) => a - b);

    const ranges: { startMin: number; endMin: number }[] = [];
    let curStart = mins[0];
    let curEnd = mins[0];

    for (let i = 1; i < mins.length; i++) {
      if (mins[i] === curEnd + 30) {
        curEnd = mins[i];
      } else {
        ranges.push({ startMin: curStart, endMin: curEnd });
        curStart = mins[i];
        curEnd = mins[i];
      }
    }
    ranges.push({ startMin: curStart, endMin: curEnd });

    const formatMin = (m: number) => {
      const h = Math.floor(m / 60);
      const min = m % 60;
      return min === 0 ? `${h}:00` : `${h}:${min < 10 ? '0' + min : min}`;
    };

    const phrases = ranges.map(r => {
      if (r.startMin === r.endMin) {
        return `at ${formatMin(r.startMin)}`;
      }
      return `from ${formatMin(r.startMin)} to ${formatMin(r.endMin)}`;
    });

    if (phrases.length === 1) {
      return phrases[0];
    } else if (phrases.length === 2) {
      return `${phrases[0]} and ${phrases[1]}`;
    } else {
      return `${phrases.slice(0, -1).join(', ')}, and ${phrases[phrases.length - 1]}`;
    }
  }

  // Check availability for a specific service duration and date
  public checkAvailability(dateStr: string, durationMinutes = 60): {
    availableSlots: string[];
    date: string;
    isWorkingDay: boolean;
    message: string;
    rangeSummary: string;
    ranges: { start: string; end: string }[];
  } {
    const date = new Date(dateStr + 'T00:00:00');
    const dayOfWeek = date.getDay();
    if (!this.masterProfile.workingDays.includes(dayOfWeek)) {
      return {
        availableSlots: [],
        date: dateStr,
        isWorkingDay: false,
        message: `Elena does not work on this day (Closed Sundays). Available days are Monday through Saturday 9:00 AM - 7:00 PM.`,
        rangeSummary: 'Closed (Sunday)',
        ranges: []
      };
    }

    const availableSlots: string[] = [];
    const [startH, startM] = this.masterProfile.startHour.split(':').map(Number);
    const [endH, endM] = this.masterProfile.endHour.split(':').map(Number);
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    const dayAppointments = this.appointments.filter(
      a => a.date === dateStr && a.status !== 'cancelled'
    );
    const buffer = this.masterProfile.bufferMinutes;

    for (let m = startMinutes; m + durationMinutes <= endMinutes; m += 30) {
      const candidateStart = m;
      const candidateEnd = m + durationMinutes;

      // Candidate takes [candidateStart, candidateEnd + buffer]
      // Any appointment takes [aptStart, aptEnd + buffer]
      const hasConflict = dayAppointments.some(apt => {
        const aptStart = this.timeStrToMinutes(apt.time);
        const aptEnd = this.timeStrToMinutes(apt.endTime);
        return candidateStart < (aptEnd + buffer) && (candidateEnd + buffer) > aptStart;
      });

      if (!hasConflict) {
        availableSlots.push(this.minutesToTimeStr(m));
      }
    }

    const rangeSummary = this.formatAvailabilityRanges(availableSlots);

    // Build structured ranges
    const ranges: { start: string; end: string }[] = [];
    if (availableSlots.length > 0) {
      const mins = availableSlots
        .map(s => {
          const [h, m] = s.split(':').map(Number);
          return h * 60 + m;
        })
        .sort((a, b) => a - b);

      let curStart = mins[0];
      let curEnd = mins[0];
      for (let i = 1; i < mins.length; i++) {
        if (mins[i] === curEnd + 30) {
          curEnd = mins[i];
        } else {
          ranges.push({
            start: this.minutesToTimeStr(curStart),
            end: this.minutesToTimeStr(curEnd)
          });
          curStart = mins[i];
          curEnd = mins[i];
        }
      }
      ranges.push({
        start: this.minutesToTimeStr(curStart),
        end: this.minutesToTimeStr(curEnd)
      });
    }

    return {
      availableSlots,
      date: dateStr,
      isWorkingDay: true,
      rangeSummary,
      ranges,
      message: availableSlots.length > 0 
        ? `Elena is free ${rangeSummary} on ${dateStr} (${availableSlots.length} open slots).`
        : `Elena is fully booked on ${dateStr}. Please check the following day.`
    };
  }

  // Book an appointment (used by Voice AI tools or manual user booking)
  public bookAppointment(params: {
    clientName: string;
    clientPhone: string;
    serviceId: string;
    date: string;
    time: string;
    notes?: string;
    bookedVia?: 'voice_ai_voximplant' | 'voice_ai_vapi' | 'manual';
    callId?: string;
  }): { success: boolean; appointment?: Appointment; error?: string } {
    const service = this.masterProfile.services.find(s => s.id === params.serviceId) ||
      this.masterProfile.services.find(s => s.name.toLowerCase().includes(params.serviceId.toLowerCase())) ||
      this.masterProfile.services[0];

    const durationMinutes = service.durationMinutes;

    // Elena's schedule runs strictly on 30-minute intervals (:00 and :30).
    // If an off-grid time (e.g. 09:40) was passed, snap to the nearest valid 30-min boundary.
    const rawStartMin = this.timeStrToMinutes(params.time);
    let startMin = rawStartMin;

    const conflicts = this.appointments.filter(
      a => a.date === params.date && a.status !== 'cancelled'
    );
    const buffer = this.masterProfile.bufferMinutes;

    if (startMin % 30 !== 0) {
      const lowerSnap = Math.floor(rawStartMin / 30) * 30;
      const upperSnap = Math.ceil(rawStartMin / 30) * 30;
      const preferLower = (rawStartMin - lowerSnap) <= (upperSnap - rawStartMin);
      const candidate1 = preferLower ? lowerSnap : upperSnap;
      const candidate2 = preferLower ? upperSnap : lowerSnap;

      const checkCandidate = (min: number) => {
        const end = min + durationMinutes;
        return !conflicts.some(apt => {
          const aptStart = this.timeStrToMinutes(apt.time);
          const aptEnd = this.timeStrToMinutes(apt.endTime);
          return min < (aptEnd + buffer) && (end + buffer) > aptStart;
        });
      };

      startMin = checkCandidate(candidate1) ? candidate1 : checkCandidate(candidate2) ? candidate2 : candidate1;
      params.time = this.minutesToTimeStr(startMin);
    }

    const endMin = startMin + durationMinutes;
    const endTimeStr = this.minutesToTimeStr(endMin);

    const hasConflict = conflicts.some(apt => {
      const aptStart = this.timeStrToMinutes(apt.time);
      const aptEnd = this.timeStrToMinutes(apt.endTime);
      return startMin < (aptEnd + buffer) && (endMin + buffer) > aptStart;
    });

    if (hasConflict) {
      return {
        success: false,
        error: `Time slot ${params.time} on ${params.date} is not available. Elena requires a 15-min buffer between massage sessions.`
      };
    }

    const newAppointment: Appointment = {
      id: `apt-${Date.now().toString().slice(-6)}`,
      clientName: params.clientName,
      clientPhone: params.clientPhone || '+1 (415) 555-0199',
      serviceId: service.id,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      price: service.price,
      date: params.date,
      time: params.time,
      endTime: endTimeStr,
      status: 'confirmed',
      notes: params.notes || 'Booked via Voice AI Assistant',
      bookedVia: params.bookedVia || 'voice_ai_voximplant',
      callId: params.callId,
      createdAt: new Date().toISOString()
    };

    this.appointments.unshift(newAppointment);
    this.saveAppointments();

    return {
      success: true,
      appointment: newAppointment
    };
  }

  public cancelAppointment(id: string, reason?: string): { success: boolean; message: string } {
    const apt = this.appointments.find(a => a.id === id);
    if (!apt) {
      return { success: false, message: `Appointment ID ${id} not found.` };
    }
    apt.status = 'cancelled';
    apt.notes = (apt.notes ? apt.notes + ' | ' : '') + `Cancelled: ${reason || 'Client requested'}`;
    this.saveAppointments();
    return { success: true, message: `Appointment for ${apt.clientName} on ${apt.date} at ${apt.time} has been cancelled.` };
  }

  public rescheduleAppointment(id: string, newDate: string, newTime: string): { success: boolean; appointment?: Appointment; message: string } {
    const apt = this.appointments.find(a => a.id === id);
    if (!apt) {
      return { success: false, message: `Appointment ID ${id} not found.` };
    }

    const startMin = this.timeStrToMinutes(newTime);
    const endMin = startMin + apt.durationMinutes;

    const conflicts = this.appointments.filter(
      a => a.id !== id && a.date === newDate && a.status !== 'cancelled'
    );

    const hasConflict = conflicts.some(other => {
      const otherStart = this.timeStrToMinutes(other.time);
      const otherEnd = this.timeStrToMinutes(other.endTime) + this.masterProfile.bufferMinutes;
      return startMin < otherEnd && endMin > otherStart;
    });

    if (hasConflict) {
      return { success: false, message: `Slot ${newTime} on ${newDate} is already booked.` };
    }

    apt.date = newDate;
    apt.time = newTime;
    apt.endTime = this.minutesToTimeStr(endMin);
    apt.notes = (apt.notes ? apt.notes + ' | ' : '') + `Rescheduled to ${newDate} at ${newTime}`;
    this.saveAppointments();

    return {
      success: true,
      appointment: apt,
      message: `Appointment successfully rescheduled to ${newDate} at ${newTime}.`
    };
  }

  private timeStrToMinutes(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + (m || 0);
  }

  private minutesToTimeStr(totalMinutes: number): string {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  }
}

export const appointmentService = new AppointmentService();
