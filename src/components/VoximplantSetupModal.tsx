import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Settings, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  HelpCircle, 
  X, 
  ExternalLink, 
  Copy, 
  Wand2, 
  Key, 
  Layers, 
  Radio
} from 'lucide-react';
import { api } from '../services/api';

interface VoximplantSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VoximplantSetupModal: React.FC<VoximplantSetupModalProps> = ({ isOpen, onClose }) => {
  const [accountId, setAccountId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [appName, setAppName] = useState('massage-scheduler');
  const [ruleId, setRuleId] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    accountName?: string;
    balance?: number;
    currency?: string;
    error?: string;
  } | null>(null);
  const [isAutoSettingUp, setIsAutoSettingUp] = useState(false);
  const [autoSetupMsg, setAutoSetupMsg] = useState<string | null>(null);
  const [copiedScenario, setCopiedScenario] = useState(false);

  useEffect(() => {
    if (isOpen) {
      api.getVoximplantConfig().then((cfg) => {
        setAccountId(cfg.accountId || '');
        setAppName(cfg.appName || 'massage-scheduler');
        setRuleId(cfg.ruleId || '');
        setHasApiKey(cfg.hasApiKey);
      }).catch(console.error);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleVerify = async () => {
    setIsVerifying(true);
    setVerifyResult(null);
    try {
      const res = await api.verifyVoximplantCredentials(accountId, apiKey || undefined);
      setVerifyResult(res);
      if (res.valid) {
        // Save config
        await api.saveVoximplantConfig({
          accountId,
          apiKey: apiKey || undefined,
          appName,
          ruleId: ruleId || undefined
        });
      }
    } catch (err: any) {
      setVerifyResult({ valid: false, error: err.message || 'Verification failed' });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleAutoSetupRule = async () => {
    if (!accountId) {
      setAutoSetupMsg('Please enter your Account ID and API Key first.');
      return;
    }
    setIsAutoSettingUp(true);
    setAutoSetupMsg(null);
    try {
      const res = await api.autoSetupVoximplantRule(appName);
      if (res.success && res.ruleId) {
        setRuleId(String(res.ruleId));
        setAutoSetupMsg(res.message);
      } else {
        setAutoSetupMsg(res.message);
      }
    } catch (err: any) {
      setAutoSetupMsg(err.message || 'Auto-setup failed');
    } finally {
      setIsAutoSettingUp(false);
    }
  };

  const scenarioCode = `// Voximplant VoxEngine Scenario
// Official VoxEngine Voice AI Script (Verified with voximplant-voxengine-dev skill)
// Voximplant handles media natively in VoxEngine; no separate WebRTC module is required.
require(Modules.OpenAI);

VoxEngine.addEventListener(AppEvents.CallAlerting, (e) => {
  const call = e.call;
  call.answer();

  // Voice AI Concierge for Elena Vance's Massage Practice
  const aiClient = OpenAI.createRealtimeAPIClient({
    model: "gpt-4o-realtime-preview",
    voice: "alloy",
    instructions: "You are Elena Vance's massage studio AI receptionist. Elena is a licensed massage therapist. Working hours: Mon-Sat 9am-7pm. Always check availability and book slots.",
    turnDetection: {
      type: "server_vad"
    }
  });

  // Bidirectional audio streaming between caller and AI model
  aiClient.sendMediaTo(call);
  call.sendMediaTo(aiClient);

  // Teardown and cleanup on call completion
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
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 my-8">
        
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Voximplant Account & Rule Setup
              </h3>
              <p className="text-xs text-slate-500">
                Configure your Voximplant credentials or test instantly out of the box
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Core Answers: What is Rule ID? Can we start without Vapi? */}
        <div className="my-5 space-y-3">
          {/* Answer 1: Vapi Key not required */}
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-emerald-900 font-bold mb-0.5">
                1. Can we start without a Vapi API Key?
              </strong>
              <span>
                <strong>YES, 100%!</strong> You do NOT need any Vapi API key. This application is built specifically around <strong>Voximplant</strong>. Vapi is only included on the benchmark tab as a cost and latency reference because you previously used it.
              </span>
            </div>
          </div>

          {/* Answer 2: What is VOXIMPLANT_RULE_ID? */}
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 flex items-start gap-2.5">
            <HelpCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-blue-900 font-bold mb-0.5">
                2. What is VOXIMPLANT_RULE_ID, and do you need it?
              </strong>
              <p className="mb-1.5 text-slate-700">
                In Voximplant, a <strong>Routing Rule</strong> links incoming calls to a <strong>Scenario</strong> (the cloud script that handles voice and AI).
              </p>
              <div className="p-2 bg-white rounded-lg border border-blue-100 font-mono text-[11px] text-slate-800 space-y-0.5 mb-1.5">
                <div>[Incoming Call (Web SDK / SIP / Phone Number)] ➔ <strong>Rule (Pattern: .*)</strong> ➔ [Scenario (VoxEngine)]</div>
              </div>
              <p className="text-slate-700">
                <strong>You do NOT need a Rule ID to test!</strong> The app runs and simulates voice sessions out of the box. Audio connects natively in VoxEngine — there is no separate WebRTC module required.
              </p>
            </div>
          </div>
        </div>

        {/* Credentials Form */}
        <div className="space-y-4 pt-2">
          <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-500">
            Connect Your Voximplant Account (Optional)
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Account ID / Name
              </label>
              <input
                type="text"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                placeholder="e.g. 123456 or your_account_name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-emerald-500 font-mono text-xs"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Voximplant API Key
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={hasApiKey ? '••••••••••••••••' : 'Enter API Key'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-emerald-500 font-mono text-xs"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Application Name
              </label>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="massage-scheduler"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-emerald-500 font-mono text-xs"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Rule ID (Optional)
              </label>
              <input
                type="text"
                value={ruleId}
                onChange={(e) => setRuleId(e.target.value)}
                placeholder="Optional (defaults to .*)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-emerald-500 font-mono text-xs"
              />
            </div>
          </div>

          {/* Action Buttons: Verify & Auto-Setup */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleVerify}
                disabled={isVerifying || !accountId}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors disabled:opacity-50"
              >
                {isVerifying ? 'Checking API...' : 'Verify Credentials'}
              </button>

              <button
                type="button"
                onClick={handleAutoSetupRule}
                disabled={isAutoSettingUp || !accountId}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors disabled:opacity-50"
                title="Automatically creates the Scenario and Rule .* in your Voximplant account"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {isAutoSettingUp ? 'Provisioning...' : '1-Click Auto-Create Rule'}
              </button>
            </div>

            <a
              href="https://manage.voximplant.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
            >
              Open Voximplant Console
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Verification Feedback */}
          {verifyResult && (
            <div className={`p-3 rounded-xl text-xs ${
              verifyResult.valid ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' : 'bg-rose-50 border border-rose-200 text-rose-900'
            }`}>
              {verifyResult.valid ? (
                <div className="flex items-center justify-between">
                  <span>✓ Verified! Connected to account <strong>{verifyResult.accountName}</strong></span>
                  <span>Balance: <strong>${verifyResult.balance} {verifyResult.currency}</strong></span>
                </div>
              ) : (
                <span>✕ {verifyResult.error}</span>
              )}
            </div>
          )}

          {autoSetupMsg && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 text-xs">
              {autoSetupMsg}
            </div>
          )}

          {/* Manual 2-Step Voximplant Dashboard Instructions */}
          <div className="mt-4 pt-4 border-t border-slate-100">
            <details className="text-xs text-slate-600">
              <summary className="font-semibold text-slate-800 cursor-pointer hover:text-slate-900">
                How to create the Rule manually in Voximplant Console (30 seconds)
              </summary>
              <ol className="list-decimal list-inside space-y-1.5 mt-2.5 text-slate-700 pl-1">
                <li>Log in to <a href="https://manage.voximplant.com/" target="_blank" rel="noreferrer" className="text-emerald-600 underline">Voximplant Console</a> and click <strong>Applications</strong>.</li>
                <li>Click on your application (e.g. <code>{appName}</code>).</li>
                <li>Go to the <strong>Scenarios</strong> tab, click <strong>New Scenario</strong>, paste the JavaScript code below, and click <strong>Save</strong>.</li>
                <li>Go to the <strong>Routing</strong> tab, click <strong>New Rule</strong>, set Pattern to <code>.*</code>, select your scenario, and click <strong>Save</strong>!</li>
              </ol>

              <div className="mt-3 relative">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(scenarioCode);
                    setCopiedScenario(true);
                    setTimeout(() => setCopiedScenario(false), 2000);
                  }}
                  className="absolute top-2 right-2 flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
                >
                  <Copy className="w-3 h-3" />
                  {copiedScenario ? 'Copied!' : 'Copy Script'}
                </button>
                <pre className="p-3 rounded-xl bg-slate-900 text-emerald-400 font-mono text-[11px] overflow-x-auto">
                  {scenarioCode}
                </pre>
              </div>
            </details>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
