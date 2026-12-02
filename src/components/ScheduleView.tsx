import React, { useState, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  User, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  PhoneCall, 
  Sparkles, 
  DollarSign, 
  RefreshCw,
  AlertCircle,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { Appointment, MasterProfile, TimeSlot } from '../types';
import { api } from '../services/api';

interface ScheduleViewProps {
  masterProfile: MasterProfile | null;
  refreshTrigger: number;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({ masterProfile, refreshTrigger }) => {
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [scheduleData, setScheduleData] = useState<{ date: string; slots: TimeSlot[]; masterWorking: boolean } | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Manual Booking Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [bookTime, setBookTime] = useState('11:00');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('deep-tissue-60');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch schedule and appointments for selectedDate
  const loadSchedule = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [sched, apts, allApts] = await Promise.all([
        api.getSchedule(selectedDate),
        api.getAppointments(selectedDate),
        api.getAppointments()
      ]);
      setScheduleData(sched);
      setAppointments(apts);
      setAllAppointments(allApts);
    } catch (err: any) {
      console.error('Failed to load schedule:', err);
      setErrorMsg('Failed to load schedule from server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, [selectedDate, refreshTrigger]);

  const handleDateOffset = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleCancelApt = async (aptId: string) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      await api.cancelAppointment(aptId, 'Cancelled by therapist via dashboard');
      setSuccessMsg('Appointment cancelled.');
      setTimeout(() => setSuccessMsg(null), 3000);
      loadSchedule();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to cancel appointment');
    }
  };

  const handleManualBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) {
      setErrorMsg('Client name is required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.bookAppointment({
        clientName,
        clientPhone: clientPhone || '+1 (415) 555-0199',
        serviceId: selectedServiceId,
        date: selectedDate,
        time: bookTime,
        notes,
        bookedVia: 'manual'
      });
      setIsModalOpen(false);
      setClientName('');
      setClientPhone('');
      setNotes('');
      setSuccessMsg(`Appointment booked for ${clientName} at ${bookTime}!`);
      setTimeout(() => setSuccessMsg(null), 4000);
      loadSchedule();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not book time slot.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // Most recent Voice AI bookings across the entire studio calendar
  const recentVoiceBookings = allAppointments
    .filter(a => a.status !== 'cancelled' && a.bookedVia.includes('voice_ai'))
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  const latestVoiceBooking = recentVoiceBookings[0];

  return (
    <div id="schedule-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Controls & Therapist Profile Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">
                {masterProfile?.name || 'Elena Vance, LMT'}’s Schedule
              </h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-emerald-100 text-emerald-800">
                Solo Practitioner
              </span>
            </div>
            <p className="text-xs text-slate-700 mt-1">
              Working Hours: 09:00 - 19:00 (Mon–Sat) • 15-Minute Sanitation Buffer between clients
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Manual Booking
            </button>
            <button
              type="button"
              onClick={loadSchedule}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
              title="Refresh Schedule"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Date Selector Row */}
        <div className="pt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[0, 1, 2, 3, 4, 5].map((offset) => {
              const d = new Date();
              d.setDate(d.getDate() + offset);
              const dateStr = d.toISOString().split('T')[0];
              const isSelected = selectedDate === dateStr;
              const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
              const dayNum = d.getDate();
              const month = d.toLocaleDateString('en-US', { month: 'short' });

              return (
                <button
                  key={offset}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`flex flex-col items-center justify-center px-4 py-2.5 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[11px] font-bold uppercase">{offset === 0 ? 'Today' : offset === 1 ? 'Tmrw' : weekday}</span>
                  <span className="text-sm font-extrabold">{month} {dayNum}</span>
                </button>
              );
            })}
          </div>

          {/* Date Picker Direct Input */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-700 font-medium">Jump to date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Latest Voice AI Booking Live Banner */}
      {latestVoiceBooking && (
        <div className="mb-6 p-4 rounded-2xl bg-linear-to-r from-emerald-50 via-teal-50/70 to-indigo-50/50 border border-emerald-300/80 shadow-2xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                    Latest Voice AI Booking Synced
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200/90 text-emerald-900 border border-emerald-300">
                    <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                    100% Confirmed (No Staff Approval Needed)
                  </span>
                </div>
                <p className="text-xs text-slate-700 font-medium mt-0.5">
                  <strong>{latestVoiceBooking.clientName}</strong> ({latestVoiceBooking.clientPhone}) •{' '}
                  <span className="text-emerald-950 font-semibold">{latestVoiceBooking.serviceName}</span> on{' '}
                  <strong className="text-slate-900 underline decoration-emerald-500 decoration-2">{latestVoiceBooking.date} at {latestVoiceBooking.time}</strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start md:self-auto">
              {selectedDate !== latestVoiceBooking.date ? (
                <button
                  type="button"
                  onClick={() => setSelectedDate(latestVoiceBooking.date)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>View {latestVoiceBooking.date} Schedule</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100/90 px-3 py-1.5 rounded-xl flex items-center gap-1 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Showing This Booking Below
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {successMsg && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Grid: Day Schedule Slots Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Schedule Timeline (8 Cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-slate-700" />
              Timeline for {selectedDate}
            </h3>
            <span className="text-xs text-slate-700">
              {scheduleData?.masterWorking ? 'Practitioner Available' : 'Studio Closed (Sunday)'}
            </span>
          </div>

          {!scheduleData?.masterWorking ? (
            <div className="py-12 text-center text-slate-600">
              <CalendarIcon className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700 text-sm">Studio Closed</p>
              <p className="text-xs text-slate-600">Elena does not take appointments on Sundays. Select Monday to Saturday.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {scheduleData?.slots.map((slot, idx) => {
                const isBooked = slot.slotType === 'booked' && slot.appointment;
                const isBuffer = slot.slotType === 'buffer' || slot.isBuffer;

                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isBooked
                        ? slot.appointment?.bookedVia.includes('voice_ai')
                          ? 'bg-emerald-50/80 border-emerald-300 shadow-2xs'
                          : 'bg-indigo-50/70 border-indigo-200 shadow-2xs'
                        : isBuffer
                        ? 'bg-amber-50/70 border-amber-200 border-dashed'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    {/* Time Column (30-minute block) */}
                    <div className="flex items-center gap-3 sm:w-52">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-bold ${
                        isBooked
                          ? 'bg-emerald-100 text-emerald-800'
                          : isBuffer
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-mono font-bold text-sm text-slate-900">
                          {slot.time} - {slot.endTime}
                        </span>
                        <div className="text-[11px] font-medium">
                          {isBooked ? (
                            <span className="text-emerald-700 font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Occupied & Confirmed (Slot {slot.slotIndex || 1}/{slot.totalSlotsOccupied || 2})
                            </span>
                          ) : isBuffer ? (
                            <span className="text-amber-700 font-semibold">
                              15m Sanitation Buffer
                            </span>
                          ) : (
                            <span className={slot.canFit60min ? 'text-emerald-700 font-semibold' : 'text-slate-600 font-medium'}>
                              {slot.canFit60min ? 'Open 60m+ Slot' : 'Open 30m Express Gap'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Booking Details / Buffer / Open Slot */}
                    <div className="flex-1">
                      {isBooked && slot.appointment ? (
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-sm">
                              {slot.appointment.clientName}
                            </span>
                            <span className="text-xs text-slate-600">
                              ({slot.appointment.clientPhone})
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-800">
                              {slot.totalSlotsOccupied && slot.totalSlotsOccupied > 1 
                                ? `${slot.appointment.durationMinutes} min (${slot.totalSlotsOccupied} × 30m slots)`
                                : `${slot.appointment.durationMinutes} min`}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white shadow-2xs">
                              <CheckCircle2 className="w-3 h-3 text-emerald-200" />
                              Confirmed (Direct Booking • Approved)
                            </span>
                            {slot.appointment.bookedVia.includes('voice_ai') && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <Sparkles className="w-3 h-3 text-emerald-600" />
                                Voice AI ({slot.appointment.bookedVia.includes('voximplant') ? 'Voximplant' : 'Vapi'})
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5">
                            {slot.appointment.serviceName} • ${slot.appointment.price}
                            {slot.appointment.notes && ` • "${slot.appointment.notes}"`}
                          </p>
                        </div>
                      ) : isBuffer ? (
                        <div className="text-xs text-amber-800">
                          <span className="font-medium">Mandatory Room Reset:</span> Elena requires 15 minutes between clients for sanitizing massage table, changing fresh linens, and room ventilation.
                        </div>
                      ) : (
                        <div className="text-xs">
                          {slot.canFit60min ? (
                            <span className="text-slate-600">
                              Available for booking • Fits full 60-min massage + 15-min sanitation buffer
                            </span>
                          ) : (
                            <span className="text-amber-700 font-medium">
                              30-min open gap • Fits 30m Express treatments or custom add-ons (next booking starts at {slot.endTime})
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Button */}
                    <div>
                      {isBooked && slot.appointment ? (
                        <button
                          type="button"
                          onClick={() => handleCancelApt(slot.appointment!.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Cancel Appointment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : isBuffer ? (
                        <span className="text-[11px] text-amber-700 px-2 py-1 rounded bg-amber-100/70 font-medium">
                          Buffer Block
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBookTime(slot.time);
                            setIsModalOpen(true);
                          }}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                            slot.canFit60min
                              ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                              : 'border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100'
                          }`}
                        >
                          Book Slot
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Confirmed Appointments Summary (4 Cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="font-bold text-slate-900 text-sm mb-4 flex items-center justify-between">
              <span>Day Summary ({selectedDate})</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                {appointments.length} Sessions
              </span>
            </h3>

            {appointments.length === 0 ? (
              <p className="text-xs text-slate-700 py-6 text-center">
                No confirmed appointments scheduled for this day yet.
              </p>
            ) : (
              <div className="space-y-3">
                {appointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>{apt.time} - {apt.clientName}</span>
                      <span className="font-mono text-emerald-700 font-bold">${apt.price}</span>
                    </div>
                    <p className="text-slate-700">{apt.serviceName}</p>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-700">
                      <span>Phone: {apt.clientPhone}</span>
                      <span className="font-medium text-slate-700">
                        {apt.bookedVia === 'voice_ai_voximplant' ? 'Voximplant AI' :
                         apt.bookedVia === 'voice_ai_vapi' ? 'Vapi AI' : 'Manual'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Total Estimated Revenue */}
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Estimated Revenue:</span>
              <span className="font-mono font-bold text-sm text-slate-900">
                ${appointments.reduce((sum, a) => sum + a.price, 0)}
              </span>
            </div>
          </div>

          {/* Practice Policy Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-xs text-slate-700 space-y-2.5">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Serene Solitude Practice & AI Rules
            </h4>
            <ul className="space-y-1.5 list-disc list-inside">
              <li><strong>Direct Confirmation:</strong> Appointments booked via Voice AI (Voximplant or Vapi) are 100% Confirmed immediately — no staff approval required.</li>
              <li><strong>Mandatory 15m Buffer:</strong> Automatic sanitation buffer enforced after every massage for room reset and fresh linens.</li>
              <li><strong>Natural Availability:</strong> Elena's Voice AI communicates open hours in natural time ranges (e.g. <em>free from 9:00 to 18:00</em>).</li>
              <li><strong>Express Gaps:</strong> 30-min windows between bookings fit express 30m treatments or add-ons.</li>
            </ul>
          </div>
        </div>

      </div>

      {/* Manual Booking Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Book Appointment with Elena
            </h3>
            <p className="text-xs text-slate-700 mb-4">
              Schedule for {selectedDate}
            </p>

            <form onSubmit={handleManualBookSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Client Full Name *</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Vladimir Kostromin"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Client Phone Number</label>
                <input
                  type="text"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="+1 (415) 555-0199"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Start Time</label>
                  <input
                    type="time"
                    required
                    value={bookTime}
                    onChange={(e) => setBookTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Service</label>
                  <select
                    value={selectedServiceId}
                    onChange={(e) => setSelectedServiceId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                  >
                    {masterProfile?.services.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} (${s.price})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Notes / Preferences</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Focus on lower back tension"
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  {isSubmitting ? 'Booking...' : 'Confirm Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
