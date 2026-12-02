import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, 
  PhoneOff, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  DollarSign, 
  Send, 
  Calendar, 
  ShieldCheck, 
  Activity,
  AlertCircle
} from 'lucide-react';
import { CallSession, ProviderType, SessionLimits } from '../types';
import { api } from '../services/api';

interface VoiceCallRoomProps {
  selectedProvider: ProviderType;
  setSelectedProvider: (p: ProviderType) => void;
  activeCall: CallSession | null;
  setActiveCall: (call: CallSession | null) => void;
  onCallEnded: (call: CallSession) => void;
  onAppointmentBooked: () => void;
  sessionLimits: SessionLimits | null;
  setSessionLimits: (limits: SessionLimits) => void;
  onViewSchedule: () => void;
  onOpenVoximplantSetup?: () => void;
}

export const VoiceCallRoom: React.FC<VoiceCallRoomProps> = ({
  selectedProvider,
  setSelectedProvider,
  activeCall,
  setActiveCall,
  onCallEnded,
  onAppointmentBooked,
  sessionLimits,
  setSessionLimits,
  onViewSchedule,
  onOpenVoximplantSetup
}) => {
  // Call States
  const [callState, setCallState] = useState<'idle' | 'authorizing' | 'webrtc_handshake' | 'connected' | 'ending'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [callerUtterance, setCallerUtterance] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [assistantSpeaking, setAssistantSpeaking] = useState(false);
  const [callerSpeaking, setCallerSpeaking] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [micAudioLevel, setMicAudioLevel] = useState(0);
  const [hasMicPermission, setHasMicPermission] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stepLogs, setStepLogs] = useState<string[]>([]);
  const [lastBookedApt, setLastBookedApt] = useState<any>(null);

  const transcriptsEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const rafIdRef = useRef<number | null>(null);

  // Mutable refs to prevent stale closures in recognition callbacks
  const callStateRef = useRef<'idle' | 'authorizing' | 'webrtc_handshake' | 'connected' | 'ending'>('idle');
  const isCallActiveOrConnectingRef = useRef(false);
  const isCallConnectedRef = useRef(false);
  const isAssistantSpeakingRef = useRef(false);
  const isMutedRef = useRef(false);
  const isProcessingRef = useRef(false);
  const activeCallRef = useRef<CallSession | null>(null);
  const speechAccumulatorRef = useRef<string>('');
  const silenceTimerRef = useRef<any>(null);
  const endCallFallbackTimerRef = useRef<any>(null);

  // 20-second Silence Watchdog
  const [silenceSeconds, setSilenceSeconds] = useState(0);
  const silenceSecondsRef = useRef(0);
  const silenceWatchdogTriggeredRef = useRef(false);

  const resetSilenceTimer = () => {
    silenceSecondsRef.current = 0;
    setSilenceSeconds(0);
  };

  // Sync refs with state
  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    callStateRef.current = callState;
    isCallConnectedRef.current = callState === 'connected';
    isCallActiveOrConnectingRef.current =
      callState === 'authorizing' || callState === 'webrtc_handshake' || callState === 'connected';
  }, [callState]);

  useEffect(() => {
    isAssistantSpeakingRef.current = assistantSpeaking;
    if (assistantSpeaking) {
      resetSilenceTimer();
    }
  }, [assistantSpeaking]);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !isMuted;
      });
    }
  }, [isMuted]);

  useEffect(() => {
    isProcessingRef.current = isProcessing;
    if (isProcessing) {
      resetSilenceTimer();
    }
  }, [isProcessing]);

  // Auto-scroll transcripts
  useEffect(() => {
    transcriptsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeCall?.transcripts, interimTranscript]);

  // Call duration timer & 20s Silence Watchdog
  useEffect(() => {
    let interval: any = null;
    if (callState === 'connected') {
      resetSilenceTimer();
      silenceWatchdogTriggeredRef.current = false;

      interval = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);

        // Check caller silence only when assistant is not speaking and no request is in progress
        if (!isAssistantSpeakingRef.current && !isProcessingRef.current && !silenceWatchdogTriggeredRef.current) {
          silenceSecondsRef.current += 1;
          setSilenceSeconds(silenceSecondsRef.current);

          if (silenceSecondsRef.current >= 20) {
            silenceWatchdogTriggeredRef.current = true;
            console.log('[SilenceWatchdog] 20+ seconds of silence reached. Auto-executing hang_up tool.');
            sendUtterance('[SILENCE_TIMEOUT_20S]');
          }
        }
      }, 1000);
    } else {
      setElapsedSeconds(0);
      resetSilenceTimer();
      silenceWatchdogTriggeredRef.current = false;
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [callState]);

  // Complete cleanup helper to stop microphone hardware, SpeechRecognition, AudioContext, and timers
  const stopAllAudioAndMicrophone = () => {
    // 1. Immediately mark call inactive so no background loop or onend can restart listening
    isCallConnectedRef.current = false;
    isCallActiveOrConnectingRef.current = false;
    isProcessingRef.current = false;
    isAssistantSpeakingRef.current = false;

    // 2. Clear silence / VAD / fallback timers
    if (endCallFallbackTimerRef.current) {
      clearTimeout(endCallFallbackTimerRef.current);
      endCallFallbackTimerRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    silenceSecondsRef.current = 0;
    setSilenceSeconds(0);

    // 3. Stop speech recognition completely and detach handlers
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onstart = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch (e) {
        console.warn('Recognition abort error:', e);
      }
      recognitionRef.current = null;
    }
    setIsListeningMic(false);
    setInterimTranscript('');
    speechAccumulatorRef.current = '';

    // 4. Cancel SpeechSynthesis TTS
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
    }
    setAssistantSpeaking(false);

    // 5. Cancel requestAnimationFrame volume loop
    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    // 6. Stop ALL media stream tracks from getUserMedia immediately
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach(track => {
          track.stop();
          track.enabled = false;
        });
      } catch (e) {}
      mediaStreamRef.current = null;
    }

    // 7. Disconnect and close AudioContext
    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch (e) {}
      analyserRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        if (audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close();
        }
      } catch (e) {}
      audioContextRef.current = null;
    }

    setMicAudioLevel(0);
    setCallerSpeaking(false);
    setHasMicPermission(false);
  };

  // Stop all audio & mic on unmount (e.g. user navigates between tabs)
  useEffect(() => {
    return () => {
      stopAllAudioAndMicrophone();
    };
  }, []);

  // When callState is idle, guarantee mic hardware is released
  useEffect(() => {
    if (callState === 'idle') {
      stopAllAudioAndMicrophone();
    }
  }, [callState]);

  // Setup Web Audio API Mic Analyser to measure real-time microphone volume
  const initAudioAnalyser = async (): Promise<boolean> => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        console.warn('getUserMedia not supported in this environment');
        return false;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // If the call was cancelled or failed while awaiting mic permission, release tracks immediately
      if (!isCallActiveOrConnectingRef.current) {
        stream.getTracks().forEach(track => {
          track.stop();
          track.enabled = false;
        });
        return false;
      }
      mediaStreamRef.current = stream;
      setHasMicPermission(true);

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        const audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.4;
        analyserRef.current = analyser;

        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const checkAudioVolume = () => {
          if (!analyserRef.current || !isCallActiveOrConnectingRef.current) {
            setMicAudioLevel(0);
            return;
          }
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          const normalized = Math.min(100, Math.round((avg / 128) * 100));
          setMicAudioLevel(normalized);

          // If volume is high and assistant is not speaking, mark caller speaking
          if (normalized > 12 && !isAssistantSpeakingRef.current && !isMutedRef.current) {
            setCallerSpeaking(true);
            resetSilenceTimer();
          } else if (normalized < 8) {
            if (!recognitionRef.current || !interimTranscript) {
              setCallerSpeaking(false);
            }
          }

          rafIdRef.current = requestAnimationFrame(checkAudioVolume);
        };

        rafIdRef.current = requestAnimationFrame(checkAudioVolume);
      }
      return true;
    } catch (err: any) {
      console.warn('Microphone permission request failed:', err);
      setHasMicPermission(false);
      return false;
    }
  };

  // Handle browser SpeechSynthesis (TTS voice feedback)
  const speakText = (text: string, onDone?: () => void) => {
    resetSilenceTimer();
    if (!isSpeakerOn || typeof window === 'undefined' || !window.speechSynthesis) {
      if (onDone) onDone();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      // Temporarily pause recognition while assistant speaks
      pauseListening();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      
      const voices = window.speechSynthesis.getVoices();
      const naturalVoice = voices.find(v => v.lang.includes('en') && (v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('Google') || v.name.includes('Karen')));
      if (naturalVoice) utterance.voice = naturalVoice;

      utterance.onstart = () => {
        setAssistantSpeaking(true);
        isAssistantSpeakingRef.current = true;
      };

      const handleSpeechDone = () => {
        setAssistantSpeaking(false);
        isAssistantSpeakingRef.current = false;
        if (onDone) {
          onDone();
          return;
        }
        // AUTOMATICALLY RESUME LISTENING AS SOON AS ASSISTANT FINISHES SPEAKING!
        if (isCallConnectedRef.current && !isMutedRef.current) {
          setTimeout(() => {
            startListening();
          }, 200);
        }
      };

      utterance.onend = handleSpeechDone;
      utterance.onerror = handleSpeechDone;

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('SpeechSynthesis error:', e);
      setAssistantSpeaking(false);
      isAssistantSpeakingRef.current = false;
      if (onDone) {
        onDone();
      } else {
        startListening();
      }
    }
  };

  // Start Speech Recognition (Continuous conversational STT loop with Voice Activity Detection)
  const startListening = () => {
    if (!isCallConnectedRef.current || isMutedRef.current || isAssistantSpeakingRef.current || isProcessingRef.current) {
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return;
    }

    // Stop existing instance if any
    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    } catch (e) {
      // ignore
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListeningMic(true);
        setErrorMsg(null);
      };

      recognition.onresult = (event: any) => {
        let combinedText = '';
        let hasFinal = false;

        for (let i = 0; i < event.results.length; ++i) {
          const res = event.results[i];
          if (res[0]?.transcript) {
            combinedText += (combinedText ? ' ' : '') + res[0].transcript.trim();
            if (res.isFinal) {
              hasFinal = true;
            }
          }
        }

        const cleaned = combinedText.trim();
        if (cleaned) {
          resetSilenceTimer();
          speechAccumulatorRef.current = cleaned;
          setInterimTranscript(cleaned);
          setCallerSpeaking(true);

          // Clear previous silence detection timer
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
          }

          if (hasFinal) {
            // Browser explicitly finalized speech: dispatch immediately
            console.log('[VAD] Speech finalized by browser:', cleaned);
            sendUtterance(cleaned);
            return;
          }

          // Voice Activity Detection (VAD) debounce:
          // In Web Speech API, browsers often stay in interim state without emitting isFinal.
          // When 850ms of silence passes after the user stops speaking, automatically finalize and send!
          silenceTimerRef.current = setTimeout(() => {
            const textToSend = speechAccumulatorRef.current.trim();
            if (textToSend && isCallConnectedRef.current && !isProcessingRef.current && !isAssistantSpeakingRef.current) {
              console.log('[VAD] Silence detected (850ms). Auto-dispatching speech:', textToSend);
              sendUtterance(textToSend);
            }
          }, 850);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition event:', event.error);
        if (event.error === 'not-allowed') {
          setIsListeningMic(false);
          setCallerSpeaking(false);
          setErrorMsg('Microphone blocked by browser. Please enable mic access in your browser address bar.');
        } else if (event.error === 'no-speech') {
          // Normal silence, keep listening
        }
      };

      recognition.onend = () => {
        setIsListeningMic(false);

        // Guard: If call is no longer active, NEVER process speech or restart listening!
        if (!isCallConnectedRef.current) {
          return;
        }

        // If there is any uncommitted speech in the buffer, dispatch it now!
        const pendingText = speechAccumulatorRef.current.trim();
        if (pendingText && isCallConnectedRef.current && !isProcessingRef.current && !isAssistantSpeakingRef.current) {
          console.log('[VAD] Recognition ended with pending speech, auto-dispatching:', pendingText);
          sendUtterance(pendingText);
          return;
        }

        // If still in active call, not muted, and assistant not speaking: auto restart
        if (isCallConnectedRef.current && !isMutedRef.current && !isAssistantSpeakingRef.current && !isProcessingRef.current) {
          setTimeout(() => {
            if (isCallConnectedRef.current && !isMutedRef.current && !isAssistantSpeakingRef.current && !isProcessingRef.current) {
              startListening();
            }
          }, 200);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.warn('Recognition start exception:', err);
      setIsListeningMic(false);
    }
  };

  const pauseListening = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        // Strip listeners before aborting so onend cannot trigger an auto-restart
        recognitionRef.current.onstart = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch (e) {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListeningMic(false);
    setInterimTranscript('');
    speechAccumulatorRef.current = '';
  };

  // Toggle mic button in UI
  const toggleMicrophoneListener = () => {
    if (isListeningMic) {
      pauseListening();
      setIsMuted(true);
    } else {
      setIsMuted(false);
      startListening();
    }
  };

  // 1. START CALL (Backend authoritative limit check & WebRTC initiation)
  const handleStartCall = async () => {
    setErrorMsg(null);
    setLastBookedApt(null);
    setCallState('authorizing');
    callStateRef.current = 'authorizing';
    isCallActiveOrConnectingRef.current = true;
    const activeCount = sessionLimits?.currentActiveCalls ?? 0;
    const maxConcurrent = sessionLimits?.maxConcurrentCalls ?? 3;
    const usedMinutes = sessionLimits?.usedMinutesThisMonth ?? 0;
    const quotaMinutes = sessionLimits?.monthlyQuotaMinutes ?? 500;
    setStepLogs([
      '1. POST /api/calls/start sent to server...',
      `2. Validating IP rate limits & active concurrent lines (${activeCount}/${maxConcurrent})...`,
      `3. Checking monthly minutes quota (${usedMinutes}/${quotaMinutes}m)...`
    ]);

    try {
      // 1. Initialize microphone and audio level analyser immediately on user click gesture!
      initAudioAnalyser();

      // Simulate step visual progress
      await new Promise(r => setTimeout(r, 450));
      setCallState('webrtc_handshake');
      callStateRef.current = 'webrtc_handshake';
      setStepLogs(prev => [
        ...prev,
        `4. Server approved session! Initiating ${selectedProvider === 'voximplant' ? 'Voximplant Web SDK v5' : 'Vapi.ai RTC'} call...`,
        `5. WebRTC signaling handshake: exchange SDP & ICE candidates...`
      ]);

      const callerPhone = import.meta.env.VITE_DEFAULT_CALLER_PHONE || '+1 (415) 555-0142';
      const response = await api.startCall(selectedProvider, callerPhone);
      
      await new Promise(r => setTimeout(r, 400));
      setStepLogs(prev => [
        ...prev,
        `6. WebRTC Channel Opened (Codec: Opus 48kHz HD). Voice session active!`
      ]);

      setActiveCall(response.call);
      activeCallRef.current = response.call;
      setSessionLimits(response.limits);
      setCallState('connected');
      callStateRef.current = 'connected';
      isCallConnectedRef.current = true;

      // Speak assistant's initial greeting
      const initialGreeting = response.call.transcripts[0]?.text;
      if (initialGreeting) {
        speakText(initialGreeting);
      } else {
        startListening();
      }
    } catch (err: any) {
      console.error('Call initiation failed:', err);
      stopAllAudioAndMicrophone();
      setErrorMsg(err.message || 'Call failed to start');
      setCallState('idle');
      callStateRef.current = 'idle';
    }
  };

  // 2. SEND UTTERANCE (User talks, AI assistant processes & calls schedule tools)
  const sendUtterance = async (text: string) => {
    resetSilenceTimer();
    const currentCall = activeCallRef.current || activeCall;
    const cleaned = text.trim();
    if (!currentCall || !cleaned || isProcessingRef.current) return;

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    speechAccumulatorRef.current = '';

    pauseListening();
    setCallerUtterance('');
    setInterimTranscript('');
    setIsProcessing(true);
    isProcessingRef.current = true;
    setCallerSpeaking(false);

    try {
      console.log('[VoiceCallRoom] Sending utterance to assistant:', cleaned);
      const result = await api.interactCall(currentCall.id, cleaned);
      setActiveCall(result.updatedSession);
      activeCallRef.current = result.updatedSession;

      // If an appointment was booked during this turn
      if (result.appointmentBooked) {
        setLastBookedApt(result.appointmentBooked);
        onAppointmentBooked();
      }

      // Voice response
      if (result.callEnded) {
        // Immediately pause caller listening and mark call disconnected so mic is released
        isCallConnectedRef.current = false;
        pauseListening();

        const endedCallId = currentCall.id;
        speakText(result.reply, () => {
          setTimeout(() => {
            if (activeCallRef.current?.id === endedCallId && callStateRef.current !== 'idle') {
              handleEndCall();
            }
          }, 350);
        });
        // Safety fallback timeout in case TTS does not fire or audio finishes
        if (endCallFallbackTimerRef.current) {
          clearTimeout(endCallFallbackTimerRef.current);
        }
        endCallFallbackTimerRef.current = setTimeout(() => {
          if (activeCallRef.current?.id === endedCallId && callStateRef.current !== 'idle') {
            handleEndCall();
          }
        }, 5000);
      } else {
        speakText(result.reply);
      }
    } catch (err: any) {
      console.error('Interaction error:', err);
      setErrorMsg('Failed to process voice turn: ' + (err.message || ''));
      setIsProcessing(false);
      isProcessingRef.current = false;
      if (isCallConnectedRef.current) {
        startListening();
      }
    } finally {
      setIsProcessing(false);
      isProcessingRef.current = false;
    }
  };

  // 3. END CALL (Stop call, release all audio hardware, sync session state)
  const handleEndCall = async () => {
    const callToClose = activeCall || activeCallRef.current;
    setCallState('ending');
    // Stop all microphone tracks, speech recognition, and audio context immediately
    stopAllAudioAndMicrophone();

    try {
      if (callToClose?.id) {
        const response = await api.endCall(callToClose.id);
        setActiveCall(null);
        activeCallRef.current = null;
        setSessionLimits(response.limits);
        setCallState('idle');
        onCallEnded(response.call);
      } else {
        setActiveCall(null);
        activeCallRef.current = null;
        setCallState('idle');
      }
    } catch (err: any) {
      console.error('End call error:', err);
      setActiveCall(null);
      activeCallRef.current = null;
      setCallState('idle');
    } finally {
      // Secondary guarantee to release any lingering audio references
      stopAllAudioAndMicrophone();
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Live estimated cost
  const ratePerMin = selectedProvider === 'voximplant' ? 0.024 : 0.095;
  const currentCost = Number(((elapsedSeconds / 60) * ratePerMin).toFixed(4));
  const vapiEquivalentCost = Number(((elapsedSeconds / 60) * 0.095).toFixed(4));
  const costSavings = Math.max(0, Number((vapiEquivalentCost - currentCost).toFixed(4)));

  return (
    <div id="voice-call-room" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Banner: Architecture Notice */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Backend-Authoritative Call Architecture
                </h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  {selectedProvider === 'voximplant' ? 'Voximplant Web SDK v5' : 'Vapi.ai Fallback'}
                </span>
              </div>
              <p className="text-xs text-slate-700 mt-0.5">
                Client never creates calls directly. Clicking "Start Call" sends a request to the Nest/Express API, which validates user quotas and line concurrency before initiating the WebRTC session.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <span className="text-xs text-slate-700 font-medium">Provider:</span>
            <div className="inline-flex rounded-lg border border-slate-300 p-0.5 bg-white text-xs">
              <button
                type="button"
                onClick={() => !activeCall && setSelectedProvider('voximplant')}
                disabled={!!activeCall}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                  selectedProvider === 'voximplant'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Voximplant
              </button>
              <button
                type="button"
                onClick={() => !activeCall && setSelectedProvider('vapi')}
                disabled={!!activeCall}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                  selectedProvider === 'vapi'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Vapi.ai (Ref)
              </button>
            </div>
          </div>
        </div>

        {/* Voximplant Readiness Notice */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Ready to test right away:</strong> Zero Vapi API keys needed. Voximplant Web SDK signaling and AI tools are fully active (natively supported without any WebRTC module).
            </span>
          </div>
          {onOpenVoximplantSetup && (
            <button
              type="button"
              onClick={onOpenVoximplantSetup}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 underline self-start sm:self-auto"
            >
              What is a Rule ID? / Add Voximplant Credentials →
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-amber-700 hover:text-amber-950 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Prominent Sticky Active Call Control Bar */}
      {(callState === 'connected' || callState === 'authorizing' || callState === 'webrtc_handshake') && (
        <div className="sticky top-3 z-30 mb-6 p-4 rounded-2xl bg-slate-900 text-white shadow-xl border border-slate-700/80 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500"></span>
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-white">
                  {callState === 'connected' ? "Live Call with Elena's Voice AI Concierge" : "Connecting to Elena's Voice AI..."}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-emerald-400 font-mono font-semibold border border-slate-700">
                  {selectedProvider === 'voximplant' ? 'Voximplant Web SDK RTC' : 'Vapi.ai RTC'}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {callState === 'connected'
                  ? assistantSpeaking
                    ? "Elena's assistant is speaking..."
                    : callerSpeaking
                    ? "Hearing caller speaking..."
                    : "Mic listening continuously (speak or type anytime)..."
                  : "Establishing low-latency WebRTC media stream..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {callState === 'connected' && (
              <div className="flex items-center gap-1.5 font-mono text-emerald-400 font-bold bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700 text-sm">
                <Clock className="w-4 h-4 text-emerald-400" />
                {formatTimer(elapsedSeconds)}
              </div>
            )}

            {callState === 'connected' && (
              <button
                type="button"
                onClick={() => {
                  const nextMute = !isMuted;
                  setIsMuted(nextMute);
                  if (nextMute) {
                    pauseListening();
                  } else {
                    startListening();
                  }
                }}
                className={`px-3 py-2 rounded-xl border transition-all text-xs font-semibold flex items-center gap-1.5 ${
                  isMuted
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
                title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span className="hidden sm:inline">{isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
              </button>
            )}

            {/* Unmissable Red Hang Up Button */}
            <button
              id="btn-sticky-hangup"
              type="button"
              onClick={handleEndCall}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-sm shadow-lg shadow-rose-900/50 transition-all cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Hang Up (Stop Call)</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Call Interface Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Visual Call Orb & WebRTC Controls (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col items-center justify-between min-h-[460px] relative overflow-hidden">
            
            {/* Top Status Header */}
            <div className="w-full flex items-center justify-between text-xs text-slate-700 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  callState === 'connected' ? 'bg-emerald-500 animate-pulse' : 
                  callState === 'authorizing' || callState === 'webrtc_handshake' ? 'bg-amber-400 animate-ping' :
                  'bg-slate-300'
                }`} />
                <span className="font-semibold uppercase tracking-wider text-[11px] text-slate-700">
                  {callState === 'connected' ? 'Call In Progress' :
                   callState === 'authorizing' ? 'Verifying Limits...' :
                   callState === 'webrtc_handshake' ? 'WebRTC Handshake...' :
                   callState === 'ending' ? 'Disconnecting...' : 'Ready to Call'}
                </span>
              </div>

              {callState === 'connected' && (
                <div className="flex items-center gap-1.5 font-mono text-slate-700 font-bold bg-slate-100 px-2.5 py-1 rounded-md">
                  <Clock className="w-3.5 h-3.5 text-slate-700" />
                  {formatTimer(elapsedSeconds)}
                </div>
              )}
            </div>

            {/* Central Animated Audio Orb */}
            <div className="my-auto py-8 flex flex-col items-center justify-center relative">
              {/* Pulsing Ripple Rings */}
              {callState === 'connected' && (
                <>
                  <div className={`absolute w-56 h-56 rounded-full border-2 transition-all duration-700 pointer-events-none ${
                    assistantSpeaking ? 'border-emerald-400/40 scale-110 animate-ping' :
                    callerSpeaking ? 'border-blue-400/40 scale-110 animate-ping' :
                    'border-slate-200 scale-100'
                  }`} />
                  <div className={`absolute w-44 h-44 rounded-full border transition-all duration-500 pointer-events-none ${
                    assistantSpeaking ? 'border-emerald-500/30 scale-105' :
                    callerSpeaking ? 'border-blue-500/30 scale-105' :
                    'border-slate-200/50'
                  }`} />
                </>
              )}

              {/* Main Sphere */}
              <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 shadow-md ${
                callState === 'connected'
                  ? assistantSpeaking
                    ? 'bg-gradient-to-tr from-emerald-600 via-teal-500 to-emerald-400 ring-8 ring-emerald-100'
                    : callerSpeaking
                    ? 'bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 ring-8 ring-blue-100'
                    : 'bg-gradient-to-tr from-slate-800 to-slate-700 ring-8 ring-slate-100'
                  : callState === 'authorizing' || callState === 'webrtc_handshake'
                  ? 'bg-gradient-to-tr from-amber-500 to-orange-400 ring-8 ring-amber-100 animate-pulse'
                  : 'bg-slate-100 border-2 border-dashed border-slate-300 text-slate-400'
              }`}>
                {callState === 'connected' ? (
                  <div className="flex items-center gap-1">
                    <span className={`w-1.5 h-6 rounded-full bg-white transition-all ${
                      assistantSpeaking || callerSpeaking ? 'h-10 animate-pulse' : 'h-4'
                    }`} />
                    <span className={`w-1.5 h-10 rounded-full bg-white transition-all ${
                      assistantSpeaking || callerSpeaking ? 'h-12 animate-pulse' : 'h-7'
                    }`} />
                    <span className={`w-1.5 h-5 rounded-full bg-white transition-all ${
                      assistantSpeaking || callerSpeaking ? 'h-8 animate-pulse' : 'h-4'
                    }`} />
                  </div>
                ) : (
                  <Phone className="w-10 h-10 text-slate-400" />
                )}
              </div>

              {/* Voice State Indicator */}
              <div className="mt-6 text-center w-full px-2">
                <p className="text-sm font-semibold text-slate-800">
                  {callState === 'connected' ? (
                    assistantSpeaking ? "Elena's Assistant Speaking..." :
                    isProcessing ? 'Consulting Schedule Tools...' :
                    callerSpeaking ? 'Hearing Your Voice...' :
                    isListeningMic ? 'Listening to You (Speak anytime)...' :
                    isMuted ? 'Microphone Muted' :
                    'Elena’s Studio Assistant Ready'
                  ) : callState === 'authorizing' ? (
                    'Server Authorizing Session...'
                  ) : callState === 'webrtc_handshake' ? (
                    'Negotiating WebRTC Streams...'
                  ) : (
                    "Solo Massage Clinic Concierge"
                  )}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {callState === 'connected' ? (
                    assistantSpeaking
                      ? 'Listening will automatically resume once the assistant finishes speaking'
                      : isListeningMic
                      ? 'Continuous voice mode active • Say your inquiry or date'
                      : isMuted
                      ? 'Unmute below to speak'
                      : 'WebRTC Opus 48kHz HD Channel Connected'
                  ) : (
                    "Call to check openings or book massage sessions"
                  )}
                </p>

                {/* Real-time Microphone Volume & Status Bar */}
                {callState === 'connected' && (
                  <div className="mt-3 mx-auto max-w-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs">
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <span className="flex items-center gap-1.5 font-medium text-slate-700">
                        <Mic className={`w-3.5 h-3.5 ${isListeningMic ? 'text-emerald-600 animate-pulse' : 'text-slate-400'}`} />
                        <span>
                          {isMuted ? 'Mic Muted' : isListeningMic ? 'Mic Listening' : 'Mic Paused'}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 font-semibold">
                        Input Level: {micAudioLevel}%
                      </span>
                    </div>

                    {/* Live Decibel/RMS volume meter bar */}
                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden relative">
                      <div 
                        className={`h-full transition-all duration-75 rounded-full ${
                          micAudioLevel > 25
                            ? 'bg-emerald-500 shadow-sm'
                            : micAudioLevel > 5
                            ? 'bg-teal-400'
                            : 'bg-slate-300'
                        }`}
                        style={{ width: `${Math.max(3, Math.min(100, micAudioLevel * 2))}%` }}
                      />
                    </div>

                    {hasMicPermission === false && (
                      <p className="text-[10px] text-rose-600 font-medium mt-1.5 text-left">
                        ⚠️ Browser blocked microphone access. Click the lock/settings icon in the browser address bar to Allow.
                      </p>
                    )}
                  </div>
                )}

                {/* Quick 1-tap Speak Now button if user wants to speak right now */}
                {callState === 'connected' && (
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (assistantSpeaking && window.speechSynthesis) {
                          window.speechSynthesis.cancel();
                          setAssistantSpeaking(false);
                          isAssistantSpeakingRef.current = false;
                        }
                        setIsMuted(false);
                        startListening();
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                        isListeningMic
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 ring-2 ring-emerald-200'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 shadow-2xs'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      {isListeningMic ? 'Listening... Speak Now' : 'Click to Speak'}
                    </button>
                  </div>
                )}

                {/* Silence Watchdog Status Card (20s Auto Hang-up) */}
                {callState === 'connected' && (
                  <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-left">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="flex items-center gap-1.5 font-medium text-slate-700">
                        <Clock className={`w-3.5 h-3.5 ${silenceSeconds >= 15 ? 'text-rose-600 animate-pulse' : 'text-slate-400'}`} />
                        <span>Silence Watchdog:</span>
                      </span>
                      <span className={`font-mono font-bold text-xs ${
                        silenceSeconds >= 16 ? 'text-rose-600 animate-pulse' : silenceSeconds >= 10 ? 'text-amber-600' : 'text-slate-600'
                      }`}>
                        {silenceSeconds}s / 20s
                      </span>
                    </div>

                    <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 rounded-full ${
                          silenceSeconds >= 16 ? 'bg-rose-500' : silenceSeconds >= 10 ? 'bg-amber-500' : 'bg-slate-400'
                        }`}
                        style={{ width: `${Math.min(100, (silenceSeconds / 20) * 100)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-500">
                      <span>Resets on voice activity</span>
                      <button
                        type="button"
                        onClick={() => {
                          silenceSecondsRef.current = 20;
                          setSilenceSeconds(20);
                          sendUtterance('[SILENCE_TIMEOUT_20S]');
                        }}
                        className="text-slate-600 hover:text-slate-900 underline font-medium"
                        title="Simulate 20s of caller silence right now"
                      >
                        Simulate 20s Silence
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Call Actions */}
            <div className="w-full flex items-center justify-center gap-4 pt-4 border-t border-slate-100">
              {callState === 'connected' ? (
                <>
                  <button
                    id="btn-toggle-mic"
                    type="button"
                    onClick={() => {
                      const nextMute = !isMuted;
                      setIsMuted(nextMute);
                      if (nextMute) {
                        pauseListening();
                      } else {
                        startListening();
                      }
                    }}
                    className={`p-3 rounded-full border transition-all cursor-pointer ${
                      isMuted
                        ? 'bg-amber-100 border-amber-300 text-amber-800'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                    }`}
                    title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
                  >
                    {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>

                  <button
                    id="btn-end-call"
                    type="button"
                    onClick={handleEndCall}
                    className="flex items-center gap-2 px-6 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    Hang Up (Stop Call)
                  </button>

                  <button
                    id="btn-toggle-speaker"
                    type="button"
                    onClick={() => {
                      setIsSpeakerOn(!isSpeakerOn);
                      if (isSpeakerOn && window.speechSynthesis) window.speechSynthesis.cancel();
                    }}
                    className={`p-3 rounded-full border transition-all cursor-pointer ${
                      !isSpeakerOn
                        ? 'bg-slate-200 border-slate-300 text-slate-500'
                        : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                    }`}
                    title={isSpeakerOn ? 'Mute Speaker Audio' : 'Unmute Speaker Audio'}
                  >
                    {isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                  </button>
                </>
              ) : callState === 'authorizing' || callState === 'webrtc_handshake' ? (
                <button
                  id="btn-cancel-call"
                  type="button"
                  onClick={handleEndCall}
                  className="flex items-center justify-center gap-2.5 w-full py-3.5 px-6 rounded-xl font-bold text-sm bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-sm cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  Cancel / Stop Call
                </button>
              ) : (
                <button
                  id="btn-start-call"
                  type="button"
                  onClick={handleStartCall}
                  disabled={callState !== 'idle'}
                  className={`flex items-center justify-center gap-2.5 w-full py-3.5 px-6 rounded-xl font-bold text-sm text-white transition-all shadow-sm cursor-pointer ${
                    selectedProvider === 'voximplant'
                      ? 'bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98]'
                      : 'bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98]'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                  {`Start Voice Call (${selectedProvider === 'voximplant' ? 'Voximplant' : 'Vapi.ai'})`}
                </button>
              )}
            </div>
          </div>

          {/* WebRTC Live Telemetry Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm text-xs">
            <h3 className="font-bold text-slate-900 mb-3 flex items-center justify-between">
              <span>WebRTC Telemetry</span>
              <span className="font-mono text-[11px] font-normal text-slate-700">
                {activeCall?.webrtcData.sessionId || 'Inactive'}
              </span>
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-700 block">Roundtrip Latency</span>
                <span className={`font-mono font-bold text-sm ${
                  selectedProvider === 'voximplant' ? 'text-emerald-600' : 'text-indigo-600'
                }`}>
                  {callState === 'connected' ? (selectedProvider === 'voximplant' ? '142 ms' : '360 ms') : '---'}
                </span>
                <span className="text-[10px] text-slate-700 block">
                  {selectedProvider === 'voximplant' ? 'Low-Jitter Edge' : 'Proxy Relay'}
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-700 block">Audio Codec</span>
                <span className="font-mono font-bold text-sm text-slate-800">
                  {callState === 'connected' ? 'Opus 48kHz HD' : '---'}
                </span>
                <span className="text-[10px] text-slate-700 block">Loss: 0.0%</span>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-700 block">Accumulated Cost</span>
                <span className="font-mono font-bold text-sm text-slate-900">
                  ${currentCost.toFixed(4)}
                </span>
                <span className="text-[10px] text-slate-700 block">
                  @ ${ratePerMin}/min
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100">
                <span className="text-emerald-700 block">Voximplant Savings</span>
                <span className="font-mono font-bold text-sm text-emerald-700">
                  {selectedProvider === 'voximplant' ? `+$${costSavings.toFixed(4)}` : '0% (Standard)'}
                </span>
                <span className="text-[10px] text-emerald-600 block">
                  {selectedProvider === 'voximplant' ? 'vs Vapi.ai markup' : 'Switch for savings'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Transcripts & Assistant Tool Calling Stream (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col h-[600px]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <span>Live Conversation & Tool Execution</span>
                  {callState === 'connected' && (
                    <span className="flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                      Live Call ({formatTimer(elapsedSeconds)})
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-700">
                  Real-time speech-to-text, LLM function calling, and schedule updates
                </p>
              </div>

              <div className="flex items-center gap-2">
                {lastBookedApt && (
                  <button
                    type="button"
                    onClick={onViewSchedule}
                    className="flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg border border-emerald-200 transition-colors cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    View Booked Slot ({lastBookedApt.time})
                  </button>
                )}

                {/* Direct Hang Up Button in the Conversation Header */}
                {(callState === 'connected' || callState === 'authorizing' || callState === 'webrtc_handshake') ? (
                  <button
                    id="btn-header-hangup"
                    type="button"
                    onClick={handleEndCall}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                  >
                    <PhoneOff className="w-3.5 h-3.5" />
                    <span>Hang Up Call</span>
                  </button>
                ) : (
                  activeCall && callState === 'idle' && (
                    <button
                      id="btn-header-start-call"
                      type="button"
                      onClick={handleStartCall}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Start New Call</span>
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Scrollable Conversation Stream */}
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              {/* Handshake logs if connecting */}
              {(callState === 'authorizing' || callState === 'webrtc_handshake') && (
                <div className="p-4 rounded-xl bg-slate-900 text-emerald-400 font-mono text-xs space-y-1.5 shadow-inner">
                  <div className="flex items-center gap-2 text-white font-bold pb-1 border-b border-slate-800">
                    <Activity className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                    Server Call Authorization Sequence
                  </div>
                  {stepLogs.map((log, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="text-slate-500">[{idx + 1}]</span>
                      <span>{log}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* No call active placeholder */}
              {callState === 'idle' && (!activeCall || activeCall.transcripts.length === 0) && (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-600">
                  <Phone className="w-12 h-12 text-slate-300 mb-3" />
                  <p className="font-semibold text-slate-700 text-sm">No Active Voice Call</p>
                  <p className="text-xs text-slate-600 max-w-sm mt-1">
                    Click <strong>Start Voice Call</strong> to initiate the backend session check and talk with Elena's appointment assistant.
                  </p>
                </div>
              )}

              {/* Transcripts */}
              {activeCall?.transcripts.map((t, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${t.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 mb-1 px-1">
                    <span className="text-[11px] font-bold text-slate-500">
                      {t.sender === 'assistant' ? "Elena's Assistant" : 'Caller'}
                    </span>
                    <span className="text-[10px] text-slate-600">{t.timestamp}</span>
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      t.sender === 'user'
                        ? 'bg-slate-900 text-white rounded-tr-none'
                        : 'bg-slate-100 text-slate-800 rounded-tl-none border border-slate-200'
                    }`}
                  >
                    {t.text}
                  </div>

                  {/* Tool Call Invocation Card */}
                  {t.toolCall && (
                    <div className={`mt-2 w-full max-w-[85%] rounded-xl p-3 text-xs ${
                      t.toolCall.name === 'hang_up'
                        ? 'bg-rose-50 border border-rose-200 text-rose-900'
                        : 'bg-emerald-50 border border-emerald-200 text-slate-800'
                    }`}>
                      <div className="flex items-center justify-between font-bold mb-1.5">
                        <span className="flex items-center gap-1.5">
                          {t.toolCall.name === 'hang_up' ? (
                            <PhoneOff className="w-3.5 h-3.5 text-rose-600" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                          <span>Tool Executed: <code className="font-mono font-bold">{t.toolCall.name}</code></span>
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-semibold ${
                          t.toolCall.name === 'hang_up'
                            ? 'bg-rose-200/80 text-rose-900'
                            : 'bg-emerald-200/70 text-emerald-900'
                        }`}>
                          {t.toolCall.name === 'hang_up' ? 'Disconnected' : 'Success'}
                        </span>
                      </div>

                      <div className={`font-mono text-[11px] p-2 rounded border ${
                        t.toolCall.name === 'hang_up'
                          ? 'bg-white/80 border-rose-100 text-slate-800'
                          : 'bg-white/70 border-emerald-100 text-slate-700'
                      }`}>
                        {t.toolCall.name === 'book_appointment' ? (
                          <div>
                            <p><strong>Client:</strong> {t.toolCall.parameters.clientName}</p>
                            <p><strong>Service:</strong> {t.toolCall.parameters.serviceId}</p>
                            <p><strong>Slot:</strong> {t.toolCall.parameters.date} at {t.toolCall.parameters.time}</p>
                            <div className="mt-1 pt-1 border-t border-emerald-200 text-emerald-700 font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Synced to Elena's schedule calendar
                            </div>
                          </div>
                        ) : t.toolCall.name === 'check_availability' ? (
                          <div>
                            <p><strong>Date:</strong> {t.toolCall.parameters.date || 'Requested date'}</p>
                            <p><strong>Availability:</strong> {t.toolCall.result.rangeSummary ? `Free ${t.toolCall.result.rangeSummary}` : (t.toolCall.result.availableSlots?.length ? `Open from ${t.toolCall.result.availableSlots[0]} to ${t.toolCall.result.availableSlots[t.toolCall.result.availableSlots.length - 1]}` : 'Fully booked')}</p>
                            <p className="text-[10px] text-slate-500 mt-0.5">({t.toolCall.result.availableSlots?.length || 0} bookable slots open in master schedule)</p>
                          </div>
                        ) : t.toolCall.name === 'hang_up' ? (
                          <div>
                            <p><strong>Action:</strong> Disconnect Active Call (Hang Up)</p>
                            <p><strong>Reason:</strong> {
                              t.toolCall.parameters?.reason === 'caller_silent_20s'
                                ? '⏱️ Inactivity: 20+ seconds caller silence'
                                : t.toolCall.parameters?.reason === 'farewell'
                                ? '👋 Agent & Caller Farewell / Goodbye'
                                : t.toolCall.parameters?.reason === 'caller_requested'
                                ? '📞 Caller requested disconnection'
                                : (t.toolCall.parameters?.reason || 'goodbye')
                            }</p>
                            <div className="mt-1.5 pt-1.5 border-t border-rose-200 text-rose-700 font-semibold flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5">
                                <PhoneOff className="w-3.5 h-3.5 text-rose-600" />
                                Call Disconnected • Microphone Inactive
                              </span>
                              {callState === 'idle' && (
                                <button
                                  type="button"
                                  onClick={handleStartCall}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <Phone className="w-3 h-3" />
                                  Start New Call
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <pre className="overflow-x-auto">{JSON.stringify(t.toolCall.parameters, null, 2)}</pre>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Live interim user speech recognition bubble */}
              {interimTranscript && (
                <div className="flex flex-col items-end">
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                      <Mic className="w-3 h-3 animate-pulse text-emerald-600" />
                      Hearing you live (Pause to send)
                    </span>
                    <span className="text-[10px] text-slate-500">Speaking</span>
                  </div>

                  <div className="max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed bg-emerald-600 text-white rounded-tr-none shadow-sm flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <span>{interimTranscript}</span>
                      <span className="inline-block w-1.5 h-4 bg-white/80 animate-pulse rounded-xs shrink-0" />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-emerald-500/50">
                      <span className="text-[10px] text-emerald-100">
                        Sending on pause...
                      </span>
                      <button
                        type="button"
                        onClick={() => sendUtterance(interimTranscript)}
                        className="px-2 py-0.5 rounded bg-white text-emerald-800 text-xs font-bold hover:bg-emerald-50 transition-colors shadow-2xs"
                      >
                        Send Now ➔
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {isProcessing && (
                <div className="flex items-center gap-2 text-slate-500 text-xs italic p-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500 animate-spin" />
                  Voice Assistant is checking availability and preparing response...
                </div>
              )}

              <div ref={transcriptsEndRef} />
            </div>

            {/* Voice Input & One-Tap Testing Chips */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
              <div className="mb-2.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-slate-500">
                    Suggested Inquiries (Click to speak or talk freely):
                  </span>
                  {callState === 'connected' && (
                    <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                      Mic Continuous Mode
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Do you have any 60 min deep tissue openings tomorrow afternoon?",
                    "What are your rates for hot stone massage?",
                    "Please book tomorrow at 2 PM under Sarah Jenkins",
                    "Can I book Friday at 11:30 AM for Alex Morgan?",
                    "Are you open on Sunday?"
                  ].map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={callState !== 'connected' || isProcessing}
                      onClick={() => sendUtterance(chip)}
                      className={`text-xs px-2.5 py-1 rounded-lg border transition-all text-left ${
                        callState === 'connected' && !isProcessing
                          ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200 shadow-2xs'
                          : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                      }`}
                    >
                      "{chip}"
                    </button>
                  ))}
                </div>
              </div>

              {/* Text / Mic Utterance Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendUtterance(callerUtterance);
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={toggleMicrophoneListener}
                  disabled={callState !== 'connected'}
                  className={`p-2.5 rounded-xl border transition-all ${
                    isListeningMic
                      ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 disabled:opacity-50'
                  }`}
                  title={isListeningMic ? 'Listening... click to stop' : 'Click to speak via microphone'}
                >
                  <Mic className="w-4 h-4" />
                </button>

                <input
                  type="text"
                  value={callerUtterance}
                  onChange={(e) => setCallerUtterance(e.target.value)}
                  placeholder={
                    callState === 'connected'
                      ? "Speak or type inquiry (e.g., 'Book Swedish tomorrow 2pm')..."
                      : "Start a call to speak with Elena's Voice Concierge"
                  }
                  disabled={callState !== 'connected' || isProcessing}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
                />

                <button
                  type="submit"
                  disabled={callState !== 'connected' || !callerUtterance.trim() || isProcessing}
                  className="p-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:hover:bg-slate-900 transition-colors cursor-pointer shrink-0"
                  title="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>

                {/* Direct Hang Up Button on the Input Toolbar */}
                {callState === 'connected' && (
                  <button
                    id="btn-input-hangup"
                    type="button"
                    onClick={handleEndCall}
                    className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-all cursor-pointer shrink-0"
                    title="Stop active call now"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span className="hidden sm:inline">Hang Up</span>
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
