import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { VoiceCallRoom } from './components/VoiceCallRoom';
import { ScheduleView } from './components/ScheduleView';
import { AssistantConfigView } from './components/AssistantConfigView';
import { BenchmarkComparisonView } from './components/BenchmarkComparisonView';
import { CallHistoryView } from './components/CallHistoryView';
import { VoximplantSetupModal } from './components/VoximplantSetupModal';
import { CallSession, MasterProfile, ProviderType, SessionLimits } from './types';
import { api } from './services/api';
import { PhoneCall, Calendar, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'call' | 'schedule' | 'assistant' | 'benchmark' | 'logs'>('call');
  const [selectedProvider, setSelectedProvider] = useState<ProviderType>('voximplant');
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [sessionLimits, setSessionLimits] = useState<SessionLimits | null>(null);
  const [masterProfile, setMasterProfile] = useState<MasterProfile | null>(null);
  const [refreshScheduleTrigger, setRefreshScheduleTrigger] = useState(0);
  const [completedCallNotice, setCompletedCallNotice] = useState<CallSession | null>(null);
  const [isVoximplantModalOpen, setIsVoximplantModalOpen] = useState(false);

  // Load profile and limits on mount
  useEffect(() => {
    api.getProfile().then(setMasterProfile).catch(console.error);
    api.getSessionLimits().then(setSessionLimits).catch(console.error);
  }, []);

  const handleCallEnded = (endedCall: CallSession) => {
    setCompletedCallNotice(endedCall);
    setRefreshScheduleTrigger(prev => prev + 1);
  };

  const handleAppointmentBooked = () => {
    setRefreshScheduleTrigger(prev => prev + 1);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col selection:bg-emerald-200">
      {/* App Header & Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        selectedProvider={selectedProvider}
        setSelectedProvider={setSelectedProvider}
        sessionLimits={sessionLimits}
        masterProfile={masterProfile}
        isCallActive={!!activeCall}
        onOpenVoximplantSetup={() => setIsVoximplantModalOpen(true)}
      />

      {/* Main Tab Content */}
      <main className="flex-1 pb-16">
        {activeTab === 'call' && (
          <VoiceCallRoom
            selectedProvider={selectedProvider}
            setSelectedProvider={setSelectedProvider}
            activeCall={activeCall}
            setActiveCall={setActiveCall}
            onCallEnded={handleCallEnded}
            onAppointmentBooked={handleAppointmentBooked}
            sessionLimits={sessionLimits}
            setSessionLimits={setSessionLimits}
            onViewSchedule={() => setActiveTab('schedule')}
            onOpenVoximplantSetup={() => setIsVoximplantModalOpen(true)}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView
            masterProfile={masterProfile}
            refreshTrigger={refreshScheduleTrigger}
          />
        )}

        {activeTab === 'assistant' && (
          <AssistantConfigView
            masterProfile={masterProfile}
            onAppointmentBooked={handleAppointmentBooked}
          />
        )}

        {activeTab === 'benchmark' && (
          <BenchmarkComparisonView />
        )}

        {activeTab === 'logs' && (
          <CallHistoryView />
        )}
      </main>

      {/* Completed Call Summary Toast / Modal */}
      {completedCallNotice && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md w-full bg-slate-900 text-white rounded-2xl p-5 shadow-2xl border border-slate-700 animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
              <CheckCircle2 className="w-4 h-4" />
              Call Completed ({completedCallNotice.provider === 'voximplant' ? 'Voximplant' : 'Vapi.ai'})
            </div>
            <button
              type="button"
              onClick={() => setCompletedCallNotice(null)}
              className="text-slate-400 hover:text-white text-xs font-bold"
            >
              ✕
            </button>
          </div>

          <div className="mt-2 text-xs text-slate-300 space-y-1">
            <p>Duration: <strong>{completedCallNotice.durationSeconds}s</strong> • Cost: <strong>${completedCallNotice.metrics.estimatedCost.toFixed(4)}</strong></p>
            {completedCallNotice.bookingResult ? (
              <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-[11px] mt-2">
                ✓ Confirmed {completedCallNotice.bookingResult.serviceName} for {completedCallNotice.bookingResult.date} at {completedCallNotice.bookingResult.time}
              </div>
            ) : (
              <p className="text-slate-400 italic">Inquiry completed without booking reservation.</p>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setCompletedCallNotice(null);
                setActiveTab('logs');
              }}
              className="text-xs font-semibold text-slate-300 hover:text-white"
            >
              View Full Transcript
            </button>
            {completedCallNotice.bookingResult && (
              <button
                type="button"
                onClick={() => {
                  setCompletedCallNotice(null);
                  setActiveTab('schedule');
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
              >
                View in Schedule
              </button>
            )}
          </div>
        </div>
      )}

      {/* Global Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-xs text-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800">VoxScheduler AI</span>
            <span>•</span>
            <span>Voice AI Orchestration Demo for Solo Massage Practitioners</span>
          </div>

          <div className="flex items-center gap-4 text-slate-700">
            <span className="flex items-center gap-1 text-emerald-600 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Voximplant Enterprise WebRTC
            </span>
            <span>•</span>
            <span>Vapi.ai Architecture Benchmark</span>
          </div>
        </div>
      </footer>

      {/* Voximplant Account & Rules Setup Modal */}
      <VoximplantSetupModal
        isOpen={isVoximplantModalOpen}
        onClose={() => setIsVoximplantModalOpen(false)}
      />
    </div>
  );
}
