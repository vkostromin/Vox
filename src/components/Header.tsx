import React from 'react';
import { PhoneCall, ShieldCheck, Activity, User, Sparkles, Layers, Settings } from 'lucide-react';
import { ProviderType, SessionLimits, MasterProfile } from '../types';

interface HeaderProps {
  activeTab: 'call' | 'schedule' | 'assistant' | 'benchmark' | 'logs';
  setActiveTab: (tab: 'call' | 'schedule' | 'assistant' | 'benchmark' | 'logs') => void;
  selectedProvider: ProviderType;
  setSelectedProvider: (provider: ProviderType) => void;
  sessionLimits: SessionLimits | null;
  masterProfile: MasterProfile | null;
  isCallActive: boolean;
  onOpenVoximplantSetup: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  selectedProvider,
  setSelectedProvider,
  sessionLimits,
  masterProfile,
  isCallActive,
  onOpenVoximplantSetup
}) => {
  return (
    <header id="app-header" className="bg-white border-b border-slate-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              <PhoneCall className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 text-base tracking-tight">VoxScheduler</span>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  Voice AI Concierge
                </span>
              </div>
              <p className="text-xs text-slate-700">
                {masterProfile?.name || 'Elena Vance, LMT'} • {masterProfile?.studioName || 'Solo Massage Sanctuary'}
              </p>
            </div>
          </div>

          {/* Provider Switcher: Voximplant vs Vapi */}
          <div className="hidden md:flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <span className="text-xs font-medium text-slate-700 px-2">Voice Engine:</span>
            <button
              id="provider-toggle-voximplant"
              type="button"
              onClick={() => !isCallActive && setSelectedProvider('voximplant')}
              disabled={isCallActive}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedProvider === 'voximplant'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              } ${isCallActive ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Voximplant
              <span className="text-[10px] px-1 py-0.2 rounded bg-emerald-700/60 text-emerald-100 font-normal">
                -72% Cost
              </span>
            </button>
            <button
              id="provider-toggle-vapi"
              type="button"
              onClick={() => !isCallActive && setSelectedProvider('vapi')}
              disabled={isCallActive}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedProvider === 'vapi'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              } ${isCallActive ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <Layers className="w-3.5 h-3.5" />
              Vapi.ai
              <span className="text-[10px] text-slate-600 font-normal">
                Legacy
              </span>
            </button>
          </div>

          {/* Right Status Bar & Server Limit Badges */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenVoximplantSetup}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors shadow-2xs"
              title="Configure Voximplant Account & Rules"
            >
              <Settings className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Voximplant Setup & Rules</span>
            </button>

            {sessionLimits && (
              <div className="hidden sm:flex items-center gap-3 text-xs border border-slate-200 bg-slate-50 px-3 py-1.5 rounded-lg">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Activity className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Concurrent: <strong>{sessionLimits.currentActiveCalls}/{sessionLimits.maxConcurrentCalls}</strong></span>
                </div>
                <div className="h-3 w-px bg-slate-300" />
                <div
                  className="flex items-center gap-1.5 text-slate-600"
                  title={`Monthly Telephony Quota: ${sessionLimits.usedMinutesThisMonth} minutes used of ${sessionLimits.monthlyQuotaMinutes}m allowance (calculated from call-history.json)`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                  <span>Quota: <strong>{sessionLimits.usedMinutesThisMonth}/{sessionLimits.monthlyQuotaMinutes}m</strong></span>
                </div>
              </div>
            )}

            {/* Mobile provider indicator */}
            <div className="flex md:hidden text-xs font-semibold px-2 py-1 bg-slate-100 rounded border text-slate-700">
              {selectedProvider === 'voximplant' ? 'Voximplant' : 'Vapi.ai'}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav id="main-navigation" className="flex gap-1 border-t border-slate-100 pt-1 pb-1 overflow-x-auto text-sm">
          <button
            id="tab-btn-call"
            type="button"
            onClick={() => setActiveTab('call')}
            className={`px-4 py-2 font-medium rounded-lg text-xs md:text-sm whitespace-nowrap transition-colors flex items-center gap-2 ${
              activeTab === 'call'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            Live Call Room
            {isCallActive && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            )}
          </button>

          <button
            id="tab-btn-schedule"
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`px-4 py-2 font-medium rounded-lg text-xs md:text-sm whitespace-nowrap transition-colors flex items-center gap-2 ${
              activeTab === 'schedule'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <User className="w-4 h-4" />
            Master Schedule
          </button>

          <button
            id="tab-btn-assistant"
            type="button"
            onClick={() => setActiveTab('assistant')}
            className={`px-4 py-2 font-medium rounded-lg text-xs md:text-sm whitespace-nowrap transition-colors flex items-center gap-2 ${
              activeTab === 'assistant'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Voice AI Tools
          </button>

          <button
            id="tab-btn-benchmark"
            type="button"
            onClick={() => setActiveTab('benchmark')}
            className={`px-4 py-2 font-medium rounded-lg text-xs md:text-sm whitespace-nowrap transition-colors flex items-center gap-2 ${
              activeTab === 'benchmark'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            Voximplant vs Vapi Benchmark
          </button>

          <button
            id="tab-btn-logs"
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 font-medium rounded-lg text-xs md:text-sm whitespace-nowrap transition-colors flex items-center gap-2 ${
              activeTab === 'logs'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Activity className="w-4 h-4" />
            Call History & Logs
          </button>
        </nav>
      </div>
    </header>
  );
};
