export interface VoximplantConfig {
  accountId: string;
  apiKey: string;
  appName: string;
  ruleId?: string;
  ruleName?: string;
  scenarioName?: string;
}

export interface VoximplantRuleInfo {
  ruleId: number;
  ruleName: string;
  rulePattern: string;
  scenarios: Array<{ scenarioId: number; scenarioName: string }>;
}

export class VoximplantService {
  public static readonly ENDPOINT = 'rtc-us-east.voximplant.com';

  private config: VoximplantConfig = {
    accountId: process.env.VOXIMPLANT_ACCOUNT_ID || '',
    apiKey: process.env.VOXIMPLANT_API_KEY || '',
    appName: process.env.VOXIMPLANT_APP_NAME || 'massage-scheduler',
    ruleId: process.env.VOXIMPLANT_RULE_ID || ''
  };

  public getConfig(): VoximplantConfig {
    return { ...this.config };
  }

  public updateConfig(newConfig: Partial<VoximplantConfig>) {
    this.config = {
      ...this.config,
      ...newConfig
    };
    if (newConfig.accountId) process.env.VOXIMPLANT_ACCOUNT_ID = newConfig.accountId;
    if (newConfig.apiKey) process.env.VOXIMPLANT_API_KEY = newConfig.apiKey;
    if (newConfig.appName) process.env.VOXIMPLANT_APP_NAME = newConfig.appName;
    if (newConfig.ruleId) process.env.VOXIMPLANT_RULE_ID = newConfig.ruleId;
  }

  // Verify credentials against Voximplant HTTP Management API
  public async verifyCredentials(accountId?: string, apiKey?: string): Promise<{
    valid: boolean;
    accountName?: string;
    balance?: number;
    currency?: string;
    error?: string;
  }> {
    const acc = accountId || this.config.accountId;
    const key = apiKey || this.config.apiKey;

    if (!acc || !key) {
      return {
        valid: false,
        error: 'Account ID and API Key are required to verify with Voximplant.'
      };
    }

    try {
      const url = `https://api.voximplant.com/platform_api/GetAccountInfo?account_id=${encodeURIComponent(acc)}&api_key=${encodeURIComponent(key)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.error) {
        return {
          valid: false,
          error: data.error.msg || data.error.message || 'Invalid Voximplant credentials'
        };
      }

      if (data.result) {
        return {
          valid: true,
          accountName: data.result.account_name,
          balance: data.result.balance,
          currency: data.result.currency
        };
      }

      return { valid: false, error: 'Unexpected response from Voximplant API' };
    } catch (err: any) {
      return {
        valid: false,
        error: err.message || 'Failed to connect to Voximplant Management API'
      };
    }
  }

  // Fetch applications in the account
  public async getApplications(): Promise<{ success: boolean; applications?: any[]; error?: string }> {
    if (!this.config.accountId || !this.config.apiKey) {
      return { success: false, error: 'Voximplant credentials not configured' };
    }
    try {
      const url = `https://api.voximplant.com/platform_api/GetApplications?account_id=${encodeURIComponent(this.config.accountId)}&api_key=${encodeURIComponent(this.config.apiKey)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.error) return { success: false, error: data.error.msg };
      return { success: true, applications: data.result || [] };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // Fetch routing rules for an application
  public async getRules(applicationId?: number): Promise<{ success: boolean; rules?: any[]; error?: string }> {
    if (!this.config.accountId || !this.config.apiKey) {
      return { success: false, error: 'Voximplant credentials not configured' };
    }
    try {
      let url = `https://api.voximplant.com/platform_api/GetRules?account_id=${encodeURIComponent(this.config.accountId)}&api_key=${encodeURIComponent(this.config.apiKey)}`;
      if (applicationId) {
        url += `&application_id=${applicationId}`;
      } else if (this.config.appName) {
        url += `&application_name=${encodeURIComponent(this.config.appName)}`;
      }
      const res = await fetch(url);
      const data = await res.json();
      if (data.error) return { success: false, error: data.error.msg };
      return { success: true, rules: data.result || [] };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // 1-Click Provisioning of Scenario and Rule for the Massage Scheduler
  public async setupRuleAutomatically(appName?: string): Promise<{
    success: boolean;
    ruleId?: number;
    scenarioId?: number;
    message: string;
  }> {
    const acc = this.config.accountId;
    const key = this.config.apiKey;
    const targetApp = appName || this.config.appName;

    if (!acc || !key) {
      return {
        success: false,
        message: 'Please provide Account ID and API Key first.'
      };
    }

    try {
      // 1. Get Application ID
      const appsRes = await this.getApplications();
      if (!appsRes.success || !appsRes.applications) {
        return { success: false, message: `Could not list applications: ${appsRes.error}` };
      }

      let app = appsRes.applications.find((a: any) => a.application_name === targetApp);

      // If app doesn't exist, create it
      if (!app) {
        const addAppUrl = `https://api.voximplant.com/platform_api/AddApplication?account_id=${encodeURIComponent(acc)}&api_key=${encodeURIComponent(key)}&application_name=${encodeURIComponent(targetApp)}`;
        const addAppRes = await fetch(addAppUrl, { method: 'POST' });
        const addAppData = await addAppRes.json();
        if (addAppData.error) {
          return { success: false, message: `Failed to create application: ${addAppData.error.msg}` };
        }
        app = { application_id: addAppData.application_id, application_name: targetApp };
      }

      // 2. Add or Update Scenario
      const scenarioScript = `// Voximplant VoxEngine Scenario
// Built with official Voximplant AI Agent Skills (voximplant-voxengine-dev)
// Note: Voximplant handles WebRTC / PSTN / SIP natively in VoxEngine without any WebRTC module.
require(Modules.OpenAI);

VoxEngine.addEventListener(AppEvents.CallAlerting, (e) => {
  const call = e.call;
  call.answer();

  // Voice AI Receptionist for Elena Vance's Solo Massage Therapy Practice
  const aiClient = OpenAI.createRealtimeAPIClient({
    model: "gpt-4o-realtime-preview",
    voice: "alloy",
    instructions: "You are Elena Vance's massage studio AI assistant. Elena is a solo licensed massage therapist. Working hours: Mon-Sat 9am-7pm. Assist callers with pricing, check calendar availability, and book appointments.",
    turnDetection: {
      type: "server_vad"
    }
  });

  // Bidirectional audio streaming between caller and AI model
  aiClient.sendMediaTo(call);
  call.sendMediaTo(aiClient);

  // Clean lifecycle event listeners & termination
  call.addEventListener(CallEvents.Disconnected, () => {
    aiClient.close();
    VoxEngine.terminate();
  });

  call.addEventListener(CallEvents.Failed, () => {
    aiClient.close();
    VoxEngine.terminate();
  });
});`;

      const scenarioName = 'massageScheduler';
      const scenParams = new URLSearchParams({
        account_id: String(acc),
        api_key: String(key),
        scenario_name: scenarioName,
        scenario_script: scenarioScript
      });
      const addScenRes = await fetch('https://api.voximplant.com/platform_api/AddScenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: scenParams.toString()
      });
      const addScenData = await addScenRes.json();

      let scenarioId = addScenData.scenario_id;
      if (!scenarioId) {
        // Fetch existing scenario
        const getScenUrl = `https://api.voximplant.com/platform_api/GetScenarios?account_id=${encodeURIComponent(acc)}&api_key=${encodeURIComponent(key)}&scenario_name=${encodeURIComponent(scenarioName)}`;
        const scRes = await fetch(getScenUrl);
        const scData = await scRes.json();
        if (scData.result && scData.result[0]) {
          scenarioId = scData.result[0].scenario_id;
        }
      }

      // 3. Add Routing Rule
      const ruleName = 'incomingCalls';
      const rulePattern = '.*'; // Catch-all pattern for incoming calls
      const ruleParams = new URLSearchParams({
        account_id: String(acc),
        api_key: String(key),
        application_id: String(app.application_id),
        rule_name: ruleName,
        rule_pattern: rulePattern,
        scenario_id: String(scenarioId || '')
      });
      const addRuleRes = await fetch('https://api.voximplant.com/platform_api/AddRule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: ruleParams.toString()
      });
      const addRuleData = await addRuleRes.json();

      let ruleId = addRuleData.rule_id;
      if (!ruleId) {
        // Check if rule already exists
        const rulesRes = await this.getRules(app.application_id);
        const existingRule = rulesRes.rules?.find((r: any) => r.rule_name === ruleName || r.rule_pattern === '.*');
        if (existingRule) ruleId = existingRule.rule_id;
      }

      if (ruleId) {
        this.updateConfig({ ruleId: String(ruleId), appName: targetApp });
        return {
          success: true,
          ruleId,
          scenarioId,
          message: `Successfully provisioned Rule ID ${ruleId} ('${ruleName}' with pattern '.*') in Application '${targetApp}'!`
        };
      }

      return {
        success: false,
        message: addRuleData.error?.msg || 'Could not create rule'
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Failed automatic setup'
      };
    }
  }
}

export const voximplantService = new VoximplantService();
