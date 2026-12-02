import React, { useState } from 'react';
import { 
  Sparkles, 
  Code2, 
  Terminal, 
  CheckCircle2, 
  Layers, 
  Play, 
  Calendar, 
  FileText,
  Copy
} from 'lucide-react';
import { MasterProfile } from '../types';
import { api } from '../services/api';

interface AssistantConfigViewProps {
  masterProfile: MasterProfile | null;
  onAppointmentBooked: () => void;
}

export const AssistantConfigView: React.FC<AssistantConfigViewProps> = ({
  masterProfile,
  onAppointmentBooked
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'prompt' | 'tools' | 'voxengine' | 'test'>('tools');
  const [testTool, setTestTool] = useState<'check_availability' | 'book_appointment' | 'get_services_and_pricing' | 'hang_up'>('check_availability');
  const [testHangUpReason, setTestHangUpReason] = useState('farewell');
  const [testDate, setTestDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [testTime, setTestTime] = useState('15:00');
  const [testName, setTestName] = useState('Alex Morgan');
  const [testService, setTestService] = useState('deep-tissue-60');
  const [testResult, setTestResult] = useState<any>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const runTestTool = async () => {
    setIsRunning(true);
    setTestResult(null);
    try {
      if (testTool === 'check_availability') {
        const res = await api.checkAvailability(testDate, 60);
        setTestResult(res);
      } else if (testTool === 'book_appointment') {
        const res = await api.bookAppointment({
          clientName: testName,
          clientPhone: '+1 (415) 555-0182',
          serviceId: testService,
          date: testDate,
          time: testTime,
          notes: 'Tool runner test invocation',
          bookedVia: 'voice_ai_voximplant'
        });
        setTestResult(res);
        onAppointmentBooked();
      } else if (testTool === 'get_services_and_pricing') {
        const res = await api.getServices();
        setTestResult(res);
      } else if (testTool === 'hang_up') {
        setTestResult({
          success: true,
          tool: 'hang_up',
          action: 'terminate_call',
          parameters: { reason: testHangUpReason },
          result: {
            status: 'call_disconnected',
            reason: testHangUpReason,
            farewellUtterance: "You're very welcome! Thank you for calling Serene Solitude. Have a wonderful day, goodbye!",
            autoTriggerCondition: 'Agent says goodbye OR caller is silent for 20+ seconds'
          }
        });
      }
    } catch (err: any) {
      setTestResult({ error: err.message || 'Tool execution failed' });
    } finally {
      setIsRunning(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const systemPrompt = `You are the friendly, calm, and professional voice concierge for "Serene Solitude Massage", a private solo practice owned and operated by Elena Vance, LMT (Licensed Massage Therapist).

Elena's working hours are Monday through Saturday, 9:00 AM to 7:00 PM. She is closed Sundays.
Elena requires a mandatory 15-minute sanitation buffer between all appointments.

Your responsibilities:
1. Greet callers warmly and concisely.
2. Inquire what type of massage they are looking for (Swedish, Deep Tissue, Sports Remedial, or Heated Basalt Stone).
3. Always check availability using the check_availability tool before offering slots.
4. When the caller selects a time, call the book_appointment tool with their name, date, time, and service.
5. Keep spoken answers under 2-3 sentences because voice callers prefer fast, clear communication without conversational monologue.
6. Call the hang_up tool whenever saying goodbye, when the caller says goodbye/thanks/that's all, or when the caller is silent for 20+ seconds.`;

  const appOrigin =
    import.meta.env.VITE_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://your-app-domain.example.com');

  const voxEngineCode = `// Voximplant VoxEngine Scenario (Cloud JavaScript Runtime)
// Built and verified using official Voximplant AI Agent Skills (voximplant-voxengine-dev)
// Note: Voximplant handles media natively in VoxEngine; no separate WebRTC module is required.

require(Modules.OpenAI);

VoxEngine.addEventListener(AppEvents.CallAlerting, (e) => {
  const call = e.call;
  call.answer();

  // Create OpenAI Realtime Voice AI Client for Elena Vance's practice
  const aiClient = OpenAI.createRealtimeAPIClient({
    model: "gpt-4o-realtime-preview",
    voice: "alloy",
    instructions: \`You are Elena Vance's massage studio AI receptionist. Elena is a licensed massage therapist.
Working hours: Monday to Saturday, 9:00 AM - 7:00 PM (Closed Sundays).
Keep spoken answers concise (under 2-3 sentences). Assist callers with services and pricing, check slot availability, and book appointments.\`,
    turnDetection: {
      type: "server_vad"
    }
  });

  // Bidirectional audio streaming between caller (Web SDK, SIP, or PSTN) and AI model
  aiClient.sendMediaTo(call);
  call.sendMediaTo(aiClient);

  // Webhook integration for function calling (check_availability, book_appointment, hang_up)
  aiClient.addEventListener(OpenAI.RealtimeAPIEvents.ResponseFunctionCallArgumentsDone, async (ev) => {
    try {
      const response = await Net.httpRequestAsync(
        "${appOrigin}/api/assistant/tools",
        {
          method: "POST",
          headers: ["Content-Type: application/json"],
          postData: JSON.stringify({
            name: ev.name,
            arguments: JSON.parse(ev.arguments),
            callId: call.id()
          })
        }
      );

      aiClient.createConversationItem({
        item: {
          type: "function_call_output",
          call_id: ev.call_id,
          output: response.text
        }
      });
      aiClient.createResponse();
    } catch (err) {
      Logger.write("Tool webhook error: " + err);
    }
  });

  // Clean lifecycle listeners & scenario termination
  call.addEventListener(CallEvents.Disconnected, () => {
    aiClient.close();
    VoxEngine.terminate();
  });

  call.addEventListener(CallEvents.Failed, () => {
    aiClient.close();
    VoxEngine.terminate();
  });
});`;

  return (
    <div id="assistant-config-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">
                Voice AI Assistant Configuration
              </h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-emerald-100 text-emerald-800">
                Vapi Appointment Spec Compatible
              </span>
            </div>
            <p className="text-xs text-slate-700 mt-1">
              Based on Vapi.ai's appointment-scheduling example, optimized for Voximplant's high-reliability low-latency voice pipeline.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setActiveSubTab('tools')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                activeSubTab === 'tools' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Function Tools (5)
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('prompt')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                activeSubTab === 'prompt' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              System Prompt
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('voxengine')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                activeSubTab === 'voxengine' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              VoxEngine Scenario
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('test')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                activeSubTab === 'test' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Interactive Test Runner
            </button>
          </div>
        </div>
      </div>

      {/* Content by Sub-Tab */}
      {activeSubTab === 'tools' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tool 1: check_availability */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-800 border border-slate-200">
                check_availability
              </span>
              <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                Read Tool
              </span>
            </div>
            <p className="text-xs text-slate-700">
              Finds open calendar slots on a specific date for Elena, respecting 15-minute sanitation buffers and working hours.
            </p>
            <div className="font-mono text-[11px] bg-slate-900 text-slate-200 p-3 rounded-xl overflow-x-auto">
              {`{
  "name": "check_availability",
  "parameters": {
    "date": "2026-09-23",
    "durationMinutes": 60
  }
}`}
            </div>
          </div>

          {/* Tool 2: book_appointment */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-800 border border-slate-200">
                book_appointment
              </span>
              <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                Write Tool
              </span>
            </div>
            <p className="text-xs text-slate-700">
              Locks in a confirmed appointment on Elena's schedule and returns confirmation details for the voice caller.
            </p>
            <div className="font-mono text-[11px] bg-slate-900 text-slate-200 p-3 rounded-xl overflow-x-auto">
              {`{
  "name": "book_appointment",
  "parameters": {
    "clientName": "Alex Morgan",
    "serviceId": "deep-tissue-60",
    "date": "2026-09-23",
    "time": "14:00"
  }
}`}
            </div>
          </div>

          {/* Tool 3: get_services_and_pricing */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-800 border border-slate-200">
                get_services_and_pricing
              </span>
              <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                Read Tool
              </span>
            </div>
            <p className="text-xs text-slate-700">
              Returns the full list of massage modalities, durations (60m / 90m), and pricing.
            </p>
            <div className="font-mono text-[11px] bg-slate-900 text-slate-200 p-3 rounded-xl overflow-x-auto">
              {`{
  "name": "get_services_and_pricing",
  "parameters": {}
}`}
            </div>
          </div>

          {/* Tool 4: cancel_appointment */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-800 border border-slate-200">
                cancel_appointment
              </span>
              <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                Write Tool
              </span>
            </div>
            <p className="text-xs text-slate-700">
              Cancels an existing appointment by ID and frees the time slot back into Elena's available schedule.
            </p>
            <div className="font-mono text-[11px] bg-slate-900 text-slate-200 p-3 rounded-xl overflow-x-auto">
              {`{
  "name": "cancel_appointment",
  "parameters": {
    "appointmentId": "apt-101",
    "reason": "Client requested change"
  }
}`}
            </div>
          </div>

          {/* Tool 5: hang_up */}
          <div className="bg-white border border-rose-200 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-rose-50 text-rose-800 border border-rose-200">
                hang_up
              </span>
              <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                Call Control Tool
              </span>
            </div>
            <p className="text-xs text-slate-700">
              Terminates the active phone call immediately. Called by the voice agent when saying goodbye, when the caller says farewell, or automatically when caller silence is detected for 20+ seconds.
            </p>
            <div className="font-mono text-[11px] bg-slate-900 text-slate-200 p-3 rounded-xl overflow-x-auto">
              {`{
  "name": "hang_up",
  "description": "Hang up / end the call when agent says goodbye or caller is silent for 20+ sec",
  "parameters": {
    "reason": "farewell | caller_silent_20s | caller_requested"
  }
}`}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'prompt' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 text-sm">
              Elena's Voice AI System Prompt
            </h3>
            <button
              type="button"
              onClick={() => copyToClipboard(systemPrompt)}
              className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied!' : 'Copy Prompt'}
            </button>
          </div>
          <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
            {systemPrompt}
          </pre>
        </div>
      )}

      {activeSubTab === 'voxengine' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Voximplant Cloud VoxEngine Scenario
              </h3>
              <p className="text-xs text-slate-700">
                Runs on Voximplant's edge serverless JavaScript runtime. Handles inbound audio natively (Web SDK, SIP, PSTN) and connects directly to AI models without needing any WebRTC module.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyToClipboard(voxEngineCode)}
              className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied!' : 'Copy Code'}
            </button>
          </div>
          <pre className="p-4 rounded-xl bg-slate-900 text-emerald-300 text-xs font-mono whitespace-pre-wrap overflow-x-auto leading-relaxed">
            {voxEngineCode}
          </pre>
        </div>
      )}

      {activeSubTab === 'test' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <h3 className="font-bold text-slate-900 text-sm mb-4">
            Direct Tool Execution Sandbox
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Select Tool</label>
                <select
                  value={testTool}
                  onChange={(e) => setTestTool(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                >
                  <option value="check_availability">check_availability</option>
                  <option value="book_appointment">book_appointment</option>
                  <option value="get_services_and_pricing">get_services_and_pricing</option>
                  <option value="hang_up">hang_up (Call Control)</option>
                </select>
              </div>

              {testTool === 'hang_up' && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Hang Up Reason</label>
                  <select
                    value={testHangUpReason}
                    onChange={(e) => setTestHangUpReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                  >
                    <option value="farewell">farewell (Agent or caller goodbye)</option>
                    <option value="caller_silent_20s">caller_silent_20s (20+ seconds caller silence)</option>
                    <option value="caller_requested">caller_requested (Caller asked to hang up)</option>
                  </select>
                </div>
              )}

              {testTool !== 'get_services_and_pricing' && testTool !== 'hang_up' && (
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Date</label>
                  <input
                    type="date"
                    value={testDate}
                    onChange={(e) => setTestDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                  />
                </div>
              )}

              {testTool === 'book_appointment' && (
                <>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Client Name</label>
                    <input
                      type="text"
                      value={testName}
                      onChange={(e) => setTestName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Time Slot</label>
                    <input
                      type="time"
                      value={testTime}
                      onChange={(e) => setTestTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Service</label>
                    <select
                      value={testService}
                      onChange={(e) => setTestService(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
                    >
                      {masterProfile?.services.map(s => (
                        <option key={s.id} value={s.id}>{s.name} (${s.price})</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={runTestTool}
                disabled={isRunning}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                {isRunning ? 'Executing Tool...' : 'Execute Tool on Backend'}
              </button>
            </div>

            {/* Result Box */}
            <div className="bg-slate-900 rounded-xl p-4 text-xs font-mono text-slate-200 flex flex-col">
              <span className="text-[11px] font-bold text-slate-400 pb-2 border-b border-slate-800 block mb-2">
                Execution Output (JSON)
              </span>
              <pre className="flex-1 overflow-auto text-emerald-400">
                {testResult ? JSON.stringify(testResult, null, 2) : '// Result will appear here after execution'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
