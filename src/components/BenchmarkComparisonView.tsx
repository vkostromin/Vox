import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  TrendingDown, 
  ShieldCheck, 
  Zap, 
  Layers, 
  Activity, 
  Server, 
  Check, 
  X,
  Sparkles
} from 'lucide-react';
import { api } from '../services/api';

export const BenchmarkComparisonView: React.FC = () => {
  const [minutes, setMinutes] = useState(5000);
  const [benchmarkData, setBenchmarkData] = useState<any>(null);

  useEffect(() => {
    api.getBenchmark(minutes).then(data => setBenchmarkData(data)).catch(console.error);
  }, [minutes]);

  // Dynamic cost calculations
  const voxCost = Number((minutes * 0.024).toFixed(2));
  const vapiCost = Number((minutes * 0.095).toFixed(2));
  const savings = Number((vapiCost - voxCost).toFixed(2));
  const savingsPct = Number(((savings / vapiCost) * 100).toFixed(1));

  return (
    <div id="benchmark-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Value Headline */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold mb-3 border border-emerald-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            Evaluation Benchmark: Voximplant vs Vapi.ai
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Can Voximplant Replace Vapi.ai for Voice AI?
          </h2>
          <p className="text-slate-300 text-sm sm:text-base mt-2 leading-relaxed">
            Testing stability, WebRTC latency, and cost efficiency for voice AI agents. Voximplant's 5B+ call carrier infrastructure delivers <strong>~74% lower operational costs</strong> and <strong>sub-150ms roundtrip audio latency</strong> compared to Vapi's wrapped proxy model.
          </p>
        </div>
      </div>

      {/* Interactive Cost Calculator Slider */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="font-bold text-slate-900 text-base">
              Monthly Call Volume Cost Comparison
            </h3>
            <p className="text-xs text-slate-700">
              Slide to adjust monthly voice minutes and compare total billing
            </p>
          </div>

          <div className="flex items-center gap-3 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-700 font-medium">Monthly Volume:</span>
            <span className="font-mono font-bold text-base text-slate-900">
              {minutes.toLocaleString()} min
            </span>
          </div>
        </div>

        <input
          type="range"
          min="500"
          max="50000"
          step="500"
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
          className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600 mb-8"
        />

        {/* 3 Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Voximplant Cost */}
          <div className="p-5 rounded-2xl bg-emerald-50/80 border-2 border-emerald-500/30">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-emerald-950 text-sm">Voximplant Voice AI</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-200 text-emerald-800">
                Recommended
              </span>
            </div>
            <div className="font-mono font-extrabold text-3xl text-emerald-700 mb-1">
              ${voxCost.toLocaleString()}
            </div>
            <p className="text-xs text-emerald-700 font-medium">
              ~$0.024 / minute (All-in Voice AI)
            </p>
            <div className="mt-4 pt-3 border-t border-emerald-200/60 text-[11px] text-emerald-900 space-y-1">
              <div>• $0.005/min VoxEngine cloud orchestration</div>
              <div>• $0.004/min native WebRTC & carrier SIP</div>
              <div>• Zero markup pass-through LLM & TTS</div>
            </div>
          </div>

          {/* Vapi Cost */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-800 text-sm">Vapi.ai</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                Legacy / Wrapper
              </span>
            </div>
            <div className="font-mono font-extrabold text-3xl text-slate-700 mb-1">
              ${vapiCost.toLocaleString()}
            </div>
            <p className="text-xs text-slate-700 font-medium">
              ~$0.095 / minute (Typical total)
            </p>
            <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-700 space-y-1">
              <div>• $0.050/min Vapi platform fee</div>
              <div>• $0.015/min Daily.co WebRTC proxy</div>
              <div>• Marked-up voice & LLM tokens</div>
            </div>
          </div>

          {/* Net Savings */}
          <div className="p-5 rounded-2xl bg-slate-900 text-white flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-xs mb-2">
                <TrendingDown className="w-4 h-4" />
                NET MONTHLY SAVINGS
              </div>
              <div className="font-mono font-extrabold text-3xl text-white mb-1">
                ${savings.toLocaleString()}
              </div>
              <p className="text-xs text-slate-300">
                You save <strong>{savingsPct}%</strong> every month
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400">
              Annualized savings at this scale: <strong className="text-emerald-400">${(savings * 12).toLocaleString()} / year</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Feature & Architecture Matrix */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-x-auto">
        <h3 className="font-bold text-slate-900 text-base mb-4">
          Technical & Infrastructure Matrix
        </h3>

        <table className="w-full text-left text-xs border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
              <th className="py-3 px-4">Evaluation Criteria</th>
              <th className="py-3 px-4 text-emerald-700 bg-emerald-50/50">Voximplant Voice AI</th>
              <th className="py-3 px-4 text-slate-700">Vapi.ai</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            <tr>
              <td className="py-3 px-4 font-semibold text-slate-900">Proven Enterprise Scale</td>
              <td className="py-3 px-4 font-bold text-emerald-700 bg-emerald-50/50">
                5 Billion+ Calls Handled
              </td>
              <td className="py-3 px-4 text-slate-600">~15-20M Calls</td>
            </tr>

            <tr>
              <td className="py-3 px-4 font-semibold text-slate-900">Roundtrip Latency (P50)</td>
              <td className="py-3 px-4 font-bold text-emerald-700 bg-emerald-50/50">
                ~145 ms (Sub-second interruptions)
              </td>
              <td className="py-3 px-4 text-slate-600">~340 ms (Noticeable delay)</td>
            </tr>

            <tr>
              <td className="py-3 px-4 font-semibold text-slate-900">Carrier Interconnects</td>
              <td className="py-3 px-4 bg-emerald-50/50">
                Direct Tier-1 Telecom Interconnects in 60+ countries
              </td>
              <td className="py-3 px-4 text-slate-600">
                Third-party aggregator (Twilio / Daily.co relay)
              </td>
            </tr>

            <tr>
              <td className="py-3 px-4 font-semibold text-slate-900">Call Creation Security</td>
              <td className="py-3 px-4 bg-emerald-50/50">
                Backend-authoritative with session limits & ephemeral tokens
              </td>
              <td className="py-3 px-4 text-slate-600">
                Often exposes client tokens in frontend bundle
              </td>
            </tr>

            <tr>
              <td className="py-3 px-4 font-semibold text-slate-900">WebRTC Client SDK</td>
              <td className="py-3 px-4 bg-emerald-50/50">
                Native Web SDK v5 with direct Opus 48kHz audio streams
              </td>
              <td className="py-3 px-4 text-slate-600">
                Daily.co iframe wrapper or headless client
              </td>
            </tr>

            <tr>
              <td className="py-3 px-4 font-semibold text-slate-900">Platform Stability</td>
              <td className="py-3 px-4 font-bold text-emerald-700 bg-emerald-50/50">
                99.99% SLA (Carrier Grade)
              </td>
              <td className="py-3 px-4 text-slate-600">
                Reports of rate-limit throttling during traffic spikes
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Architecture Sequence Flow Explanation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <h3 className="font-bold text-slate-900 text-base mb-2">
          Recommended Architecture: Backend-Controlled WebRTC
        </h3>
        <p className="text-xs text-slate-700 mb-6">
          Why you should never initiate voice calls directly from client-side JavaScript:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs mb-2">1</span>
            <strong className="block text-slate-900 mb-1">Client Click "Call"</strong>
            <p className="text-slate-600 font-sans">
              User clicks Start Call in browser. No API keys are sent from client.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs mb-2">2</span>
            <strong className="block text-slate-900 mb-1">Server Limit Check</strong>
            <p className="text-slate-600 font-sans">
              Nest/Express API validates user limits, concurrency, rate limits, and minute balance.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs mb-2">3</span>
            <strong className="block text-slate-900 mb-1">Ephemeral Token Dispatched</strong>
            <p className="text-slate-600 font-sans">
              API requests one-time WebRTC token from Voximplant Cloud and returns to client.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs mb-2">4</span>
            <strong className="block text-slate-900 mb-1">Real-Time Voice AI</strong>
            <p className="text-slate-600 font-sans">
              Web SDK streams audio via nearest edge node. Tool calls execute on backend securely.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
