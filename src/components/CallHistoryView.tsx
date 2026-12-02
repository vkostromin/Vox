import React, { useState, useEffect } from 'react';
import { 
  PhoneCall, 
  Clock, 
  Calendar, 
  Sparkles, 
  CheckCircle2, 
  Search, 
  RefreshCw,
  FileText
} from 'lucide-react';
import { CallSession } from '../types';
import { api } from '../services/api';

export const CallHistoryView: React.FC = () => {
  const [calls, setCalls] = useState<CallSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCall, setSelectedCall] = useState<CallSession | null>(null);
  const [filterProvider, setFilterProvider] = useState<'all' | 'voximplant' | 'vapi'>('all');

  const loadCalls = async () => {
    setLoading(true);
    try {
      const data = await api.getCallHistory();
      setCalls(data);
      if (data.length > 0 && !selectedCall) {
        setSelectedCall(data[0]);
      }
    } catch (err) {
      console.error('Failed to load calls:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalls();
  }, []);

  const filteredCalls = calls.filter(c => {
    if (filterProvider === 'all') return true;
    return c.provider === filterProvider;
  });

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  };

  const formatCallDateTime = (isoString?: string) => {
    if (!isoString) return 'Unknown Date';
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const sortedCalls = [...calls]
    .filter(c => {
      if (filterProvider === 'all') return true;
      return c.provider === filterProvider;
    })
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  return (
    <div id="call-history-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Voice Call Logs & Transcripts</h2>
            <p className="text-xs text-slate-700 mt-1">
              Historical record of incoming patient inquiries, voice recordings, and AI booking results
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setFilterProvider('all')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  filterProvider === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({calls.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterProvider('voximplant')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  filterProvider === 'voximplant' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Voximplant
              </button>
              <button
                type="button"
                onClick={() => setFilterProvider('vapi')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  filterProvider === 'vapi' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Vapi.ai
              </button>
            </div>

            <button
              type="button"
              onClick={loadCalls}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
              title="Refresh Call History"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Call List (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>{sortedCalls.length} call session{sortedCalls.length === 1 ? '' : 's'}</span>
            <span className="font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Newest first (Sorted by datetime)
            </span>
          </div>

          {sortedCalls.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-600">
              <PhoneCall className="w-8 h-8 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700 text-sm">No Calls Found</p>
              <p className="text-xs text-slate-600">Complete a call in the Live Call Room to view transcripts.</p>
            </div>
          ) : (
            sortedCalls.map((call) => {
              const isSelected = selectedCall?.id === call.id;

              return (
                <div
                  key={call.id}
                  onClick={() => setSelectedCall(call)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-sm">
                      {call.callerPhone || call.callerId}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      call.provider === 'voximplant'
                        ? isSelected ? 'bg-emerald-500 text-white' : 'bg-emerald-100 text-emerald-800'
                        : isSelected ? 'bg-indigo-500 text-white' : 'bg-indigo-100 text-indigo-800'
                    }`}>
                      {call.provider === 'voximplant' ? 'Voximplant' : 'Vapi.ai'}
                    </span>
                  </div>

                  {/* Date & Time (Full date + time, sorted newest on top) */}
                  <div className="flex items-center justify-between text-xs mb-1 opacity-90">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Calendar className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-400' : 'text-slate-400'}`} />
                      {formatCallDateTime(call.startedAt)}
                    </span>
                    <span className="font-mono font-bold">${call.metrics.estimatedCost.toFixed(4)}</span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] opacity-75">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Duration: {formatDuration(call.durationSeconds)}
                    </span>
                    <span className="capitalize">{call.status}</span>
                  </div>

                  {call.bookingResult && (
                    <div className={`mt-2 pt-2 text-xs flex items-center gap-1.5 border-t ${
                      isSelected ? 'border-slate-700 text-emerald-300' : 'border-slate-100 text-emerald-700'
                    }`}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Booked: {call.bookingResult.serviceName} ({call.bookingResult.time})</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Selected Call Detail & Transcripts (7 cols) */}
        <div className="lg:col-span-7">
          {selectedCall ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {selectedCall.callerPhone || selectedCall.callerId}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 mt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <strong>Date & Time:</strong> {formatCallDateTime(selectedCall.startedAt)}
                    </span>
                    {selectedCall.endedAt && (
                      <span>
                        • <strong>Ended:</strong> {new Date(selectedCall.endedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-slate-500 mt-1">
                    Call ID: {selectedCall.id} • Session: {selectedCall.webrtcData.sessionId}
                  </p>
                </div>

                <div className="text-right">
                  <span className="font-mono font-bold text-sm text-slate-900 block">
                    ${selectedCall.metrics.estimatedCost.toFixed(4)}
                  </span>
                  <span className="text-[11px] text-slate-700">
                    Duration: {formatDuration(selectedCall.durationSeconds)}
                  </span>
                </div>
              </div>

              {/* Call Booking Result Banner */}
              {selectedCall.bookingResult && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <strong className="block text-sm text-emerald-950">Appointment Confirmed</strong>
                      <span>{selectedCall.bookingResult.serviceName} on {selectedCall.bookingResult.date} at {selectedCall.bookingResult.time}</span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-emerald-800">
                    #{selectedCall.bookingResult.appointmentId}
                  </span>
                </div>
              )}

              {/* Transcripts Stream */}
              <div>
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-500 mb-3">
                  Full Dialogue Transcript
                </h4>
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-2">
                  {selectedCall.transcripts.map((t, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl text-xs space-y-1 ${
                        t.sender === 'user'
                          ? 'bg-slate-900 text-white ml-8'
                          : 'bg-slate-100 text-slate-800 mr-8 border border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between opacity-80 text-[10px] font-bold">
                        <span>{t.sender === 'assistant' ? "Elena's Assistant" : 'Caller'}</span>
                        <span>{t.timestamp}</span>
                      </div>
                      <p className="leading-relaxed">{t.text}</p>

                      {t.toolCall && (
                        <div className="mt-2 p-2 rounded bg-black/20 font-mono text-[10px] text-emerald-300">
                          ⚡ Executed: {t.toolCall.name}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-600">
              <FileText className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700 text-sm">Select a call to view transcripts</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
