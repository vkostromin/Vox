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
    avgLatencyP50: number; // ms
    avgLatencyP99: number; // ms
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

export class BenchmarkService {
  public getComparisonData() {
    const voximplant: ProviderBenchmark = {
      id: 'voximplant',
      name: 'Voximplant Voice AI',
      category: 'Enterprise Voice AI Orchestrator',
      costPerMinute: 0.024,
      breakdown: {
        orchestration: '$0.005 / min (VoxEngine Cloud)',
        telephonyWebRtc: '$0.004 / min (Native WebRTC / SIP)',
        sttTtsMarkup: '$0.015 / min (Zero markup BYO or Deepgram/Cartesia)'
      },
      metrics: {
        avgLatencyP50: 145,
        avgLatencyP99: 220,
        carrierInterconnects: 'Direct Tier-1 Telecom Interconnects in 60+ countries',
        callScaleProven: '5 Billion+ Enterprise Calls Handled',
        globalEdgePops: 14,
        audioDropRate: '< 0.05%'
      },
      architecture: {
        callInitiation: 'Backend-authoritative token generation with server-side limit & session control',
        securityModel: 'Zero public key exposure; one-time ephemeral WebRTC auth tokens',
        edgeEngine: 'VoxEngine sandboxed JavaScript real-time cloud runtime',
        byoInfrastructure: 'Full BYO LLM (Gemini, Claude, GPT), BYO STT, BYO TTS supported directly'
      },
      pros: [
        'Up to 72% cheaper than Vapi at equal or higher voice quality',
        'Proven battle-tested enterprise infrastructure (5B+ calls)',
        'True WebRTC SDK v5 with native low-jitter Opus and audio stream tap',
        'Backend-controlled session auth prevents unauthorized client calls',
        'Direct carrier SIP & PSTN trunking without intermediate WebRTC proxies'
      ],
      cons: [
        'Slightly steeper learning curve than simple prepackaged turn-key wrappers',
        'Requires defining VoxEngine scenario rules in cloud'
      ]
    };

    const vapi: ProviderBenchmark = {
      id: 'vapi',
      name: 'Vapi.ai',
      category: 'Turnkey Voice Agent Wrapper',
      costPerMinute: 0.095,
      breakdown: {
        orchestration: '$0.050 / min (Vapi Platform fee)',
        telephonyWebRtc: '$0.015 / min (Daily.co WebRTC relay)',
        sttTtsMarkup: '$0.030 / min (Pass-through with platform margin)'
      },
      metrics: {
        avgLatencyP50: 340,
        avgLatencyP99: 680,
        carrierInterconnects: 'Third-party aggregator (Twilio / Daily.co overlay)',
        callScaleProven: '~10-20M Calls (Frequent spike rate limits observed)',
        globalEdgePops: 3,
        audioDropRate: '1.2 - 2.8%'
      },
      architecture: {
        callInitiation: 'Client-side web token or API webhook call creation',
        securityModel: 'Often relies on exposing assistant IDs and public tokens in frontend code',
        edgeEngine: 'Centralized server cluster with Daily.co rooms',
        byoInfrastructure: 'Configured through Vapi dashboard JSON schemas'
      },
      pros: [
        'Fast initial web prototype setup',
        'Built-in UI widgets for quick demo testing'
      ],
      cons: [
        'Significantly more expensive ($0.08 - $0.15/min at scale)',
        'Multi-hop latency adds 200-400ms delay to conversational interruptions',
        'History of unexpected rate-limiting and connection instability during traffic peaks',
        'Vendor lock-in on platform fee structure'
      ]
    };

    return {
      providers: { voximplant, vapi },
      savingsSummary: {
        priceDifferencePct: 74.7, // (0.095 - 0.024) / 0.095
        savingsPer10kMinutes: 710, // $950 vs $240 = $710 saved
        latencyAdvantageMs: 195 // 340ms - 145ms
      }
    };
  }

  public calculateMonthlyCost(minutes: number) {
    const voximplantCost = Number((minutes * 0.024).toFixed(2));
    const vapiCost = Number((minutes * 0.095).toFixed(2));
    const savings = Number((vapiCost - voximplantCost).toFixed(2));
    const savingsPct = Number(((savings / vapiCost) * 100).toFixed(1));

    return {
      minutes,
      voximplantCost,
      vapiCost,
      savings,
      savingsPct
    };
  }
}

export const benchmarkService = new BenchmarkService();
