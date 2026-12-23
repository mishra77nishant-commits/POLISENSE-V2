import React, { useState, useEffect, useRef } from "react";

const MAIN_BACKEND_URL = "https://polisense-v2-1.onrender.com";

// Helper to set React input value and trigger synthetic events
function setReactInputValue(element, value) {
  if (!element || value === undefined || value === null) return false;
  const isSelect = element.tagName.toLowerCase() === "select";
  const isTextArea = element.tagName.toLowerCase() === "textarea";

  if (isSelect) {
    const options = Array.from(element.options);
    const valStr = String(value).toLowerCase().trim();
    const match =
      options.find((opt) => opt.value.toLowerCase() === valStr || opt.text.toLowerCase() === valStr) ||
      options.find(
        (opt) =>
          opt.value &&
          (opt.text.toLowerCase().includes(valStr) ||
            opt.value.toLowerCase().includes(valStr) ||
            valStr.includes(opt.value.toLowerCase()))
      );
    const chosenValue = match ? match.value : options[1]?.value || options[0]?.value;
    if (chosenValue !== undefined) {
      const descriptor = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value");
      if (descriptor && descriptor.set) {
        descriptor.set.call(element, chosenValue);
      } else {
        element.value = chosenValue;
      }
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    return false;
  }

  const prototype = isTextArea
    ? window.HTMLTextAreaElement.prototype
    : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  if (descriptor && descriptor.set) {
    descriptor.set.call(element, String(value));
  } else {
    element.value = String(value);
  }
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

// Map arbitrary AI category string to one of POLISENCE's valid category options
function normalizeComplaintCategory(rawCategory, descText = "") {
  const combined = `${rawCategory || ""} ${descText || ""}`.toLowerCase();
  if (/road|pothole|transport|highway|bridge|traffic|सड़क|रोड|गड्ढ/.test(combined)) return "Roads & Transport";
  if (/water|pipe|jal|sewage|drain|पानी|जल|पाइप/.test(combined)) return "Water Supply";
  if (/electric|power|light|transformer|wire|pole|बिजली|खंभ|लाइट/.test(combined)) return "Electricity";
  if (/sanitat|garbage|waste|clean|trash|dustbin|कचरा|सफाई|गंदगी/.test(combined)) return "Sanitation";
  if (/health|hospital|doctor|clinic|medicine|अस्पताल|स्वास्थ्य|दवा/.test(combined)) return "Public Health";
  if (/school|educat|college|teacher|student|स्कूल|शिक्षा|कॉलेज/.test(combined)) return "Education";
  if (/environ|tree|pollution|air|park|पर्यावरण|प्रदूषण|पेड़/.test(combined)) return "Environment";
  if (/safe|police|crime|security|theft|पुलिस|सुरक्षा|चोरी/.test(combined)) return "Public Safety";
  if (/municipal|civic|nagar|निगम|नगर/.test(combined)) return "Municipal Services";
  if (/infra|building|construction|निर्माण/.test(combined)) return "Infrastructure";

  const valid = [
    "Infrastructure",
    "Water Supply",
    "Electricity",
    "Sanitation",
    "Roads & Transport",
    "Public Health",
    "Education",
    "Environment",
    "Public Safety",
    "Municipal Services",
    "Other",
  ];
  const exact = valid.find((v) => v.toLowerCase() === String(rawCategory || "").toLowerCase().trim());
  return exact || "Roads & Transport";
}

// Find input by label, name, or placeholder (excluding the VoiceAgent drawer itself)
function findInputElement(nameOrLabel) {
  const q = String(nameOrLabel || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!q) return null;
  const inputs = Array.from(document.querySelectorAll("input, textarea, select")).filter(
    (el) => el.type !== "file" && el.type !== "hidden" && !el.closest("[data-voice-agent-drawer]")
  );

  // 1. Direct placeholder, name, or id match
  for (const el of inputs) {
    const placeholder = (el.placeholder || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const name = (el.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const id = (el.id || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (
      (placeholder && (placeholder.includes(q) || q.includes(placeholder))) ||
      (name && (name.includes(q) || q.includes(name))) ||
      (id && (id.includes(q) || q.includes(id)))
    ) {
      return el;
    }
  }

  // 2. Match preceding label inside immediate parent element
  for (const el of inputs) {
    const parent = el.parentElement;
    if (parent) {
      const labelEl = parent.querySelector("label");
      const labelText = ((labelEl ? labelEl.textContent : parent.textContent) || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      if (labelText && (labelText.includes(q) || q.includes(labelText))) {
        return el;
      }
    }
  }

  // 3. Semantic alias fallback
  if (["category", "complainttype", "department", "type", "issuecategory"].includes(q)) {
    return inputs.find((el) => el.tagName.toLowerCase() === "select") || null;
  }
  if (
    [
      "description",
      "complaint",
      "complaintdescription",
      "issue",
      "problem",
      "details",
      "message",
      "topic",
      "speechtopic",
      "keytopics",
    ].includes(q)
  ) {
    return inputs.find((el) => el.tagName.toLowerCase() === "textarea") || null;
  }
  if (["fullname", "name", "citizenname", "citizen"].includes(q)) {
    return inputs.find((el) => (el.placeholder || "").toLowerCase().includes("full name")) || null;
  }
  if (["phone", "phonenumber", "mobile", "contact"].includes(q)) {
    return inputs.find((el) => el.type === "tel" || (el.placeholder || "").includes("+91")) || null;
  }
  if (["email", "emailaddress"].includes(q)) {
    return inputs.find((el) => el.type === "email" || (el.placeholder || "").includes("@")) || null;
  }
  if (["location", "locationtext", "city", "ward", "area", "address", "constituency"].includes(q)) {
    return (
      inputs.find(
        (el) =>
          (el.placeholder || "").toLowerCase().includes("patel nagar") ||
          (el.placeholder || "").toLowerCase().includes("constituency")
      ) || null
    );
  }
  if (["complaintid", "trackingid", "referenceid", "id"].includes(q)) {
    return inputs.find((el) => (el.placeholder || "").toLowerCase().includes("pol-2026")) || null;
  }

  return null;
}

// Click button by text (excluding the VoiceAgent drawer itself)
function clickButtonByText(buttonText) {
  const q = String(buttonText || "").toLowerCase().trim();
  if (!q) return false;
  const buttons = Array.from(document.querySelectorAll("button, a, [role='button']")).filter(
    (btn) => !btn.closest("[data-voice-agent-drawer]")
  );

  const target = buttons.find((btn) => {
    const text = (btn.textContent || "").toLowerCase().trim();
    return text === q || (q.length > 2 && text.includes(q));
  });

  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.click();
    return true;
  }
  return false;
}

export default function VoiceAgent({ currentPage, navigate, lang, toggleLang, toggleMobile, goBack }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [status, setStatus] = useState("Ready"); // Ready, Listening..., Processing..., Executing...
  const [_transcript, setTranscript] = useState("");
  const [_reply, setReply] = useState("");
  const [logs, setLogs] = useState([]);
  const [textInput, setTextInput] = useState("");
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [voiceLang, setVoiceLang] = useState("auto"); // auto, hi, en-IN
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [availableDevices, setAvailableDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [messages, setMessages] = useState([]);

  const messagesRef = useRef([]);
  const chatBottomRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const currentAudioRef = useRef(null);
  const audioFetchAbortRef = useRef(null);
  const audioBlobUrlRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const streamRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserIntervalRef = useRef(null);
  const recognitionRef = useRef(null);
  const liveTranscriptRef = useRef("");

  const addLog = (msg) => {
    setLogs((prev) => [...prev.slice(-3), msg]);
  };

  const clearConversation = () => {
    messagesRef.current = [];
    setMessages([]);
    setTranscript("");
    setReply("");
    setLogs([]);
    setStatus("Ready");
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      } catch {}
      setIsPlayingAudio(false);
    }
  };

  // Auto-scroll chat to latest message
  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, logs]);

  // Enumerate Audio Devices
  useEffect(() => {
    async function loadDevices() {
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const audioInputs = devices.filter((d) => d.kind === "audioinput");
          setAvailableDevices(audioInputs);
          if (audioInputs.length > 0) {
            setSelectedDeviceId((prev) => prev || audioInputs[0].deviceId);
          }
        }
      } catch (e) {
        console.warn("Could not list audio devices:", e);
      }
    }
    loadDevices();
  }, []);

  // Unlock a persistent Audio element synchronously during a user gesture
  const unlockAudio = () => {
    try {
      if (!currentAudioRef.current) {
        currentAudioRef.current = new Audio();
      }
      const el = currentAudioRef.current;
      // Silent 1-frame WAV data URI to satisfy browser autoplay policy on user click
      if (!el.src || el.paused) {
        el.muted = true;
        el.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
        const p = el.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            el.pause();
            el.muted = false;
          }).catch(() => {
            el.muted = false;
          });
        }
      }
    } catch {}
  };

  // Play Authentic Indian Studio Neural Voice (MP3 fetched as Blob for reliable playback)
  const playIndianAudio = async (ttsUrl, fallbackText) => {
    const speakBrowserFallback = () => {
      if (fallbackText && window.speechSynthesis) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(fallbackText);
          u.lang = /[\u0900-\u097F]/.test(fallbackText) || lang === "HI" ? "hi-IN" : "en-IN";
          u.onstart = () => setIsPlayingAudio(true);
          u.onend = () => setIsPlayingAudio(false);
          u.onerror = () => setIsPlayingAudio(false);
          window.speechSynthesis.speak(u);
        } catch {
          setIsPlayingAudio(false);
        }
      } else {
        setIsPlayingAudio(false);
      }
    };

    try {
      if (audioFetchAbortRef.current) {
        audioFetchAbortRef.current.abort();
      }
      const abortCtrl = new AbortController();
      audioFetchAbortRef.current = abortCtrl;

      if (!currentAudioRef.current) {
        currentAudioRef.current = new Audio();
      }
      const audio = currentAudioRef.current;
      audio.pause();
      audio.muted = false;

      if (audioBlobUrlRef.current) {
        URL.revokeObjectURL(audioBlobUrlRef.current);
        audioBlobUrlRef.current = null;
      }

      const fullUrl = ttsUrl.startsWith("http") ? ttsUrl : `${MAIN_BACKEND_URL}${ttsUrl}`;
      const res = await fetch(fullUrl, { signal: abortCtrl.signal });
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);

      const blob = await res.blob();
      if (abortCtrl.signal.aborted || !blob.size) return;

      const blobUrl = URL.createObjectURL(blob);
      audioBlobUrlRef.current = blobUrl;
      audio.src = blobUrl;

      audio.onplay = () => setIsPlayingAudio(true);
      audio.onended = () => {
        setIsPlayingAudio(false);
        if (audioBlobUrlRef.current === blobUrl) {
          URL.revokeObjectURL(blobUrl);
          audioBlobUrlRef.current = null;
        }
      };
      audio.onerror = () => {
        if (audioBlobUrlRef.current === blobUrl) {
          URL.revokeObjectURL(blobUrl);
          audioBlobUrlRef.current = null;
        }
        speakBrowserFallback();
      };

      await audio.play();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      console.warn("Audio playback fallback:", err);
      speakBrowserFallback();
    }
  };

  // Sub-Second UI Action Runner
  const executeActions = async (actions) => {
    if (!Array.isArray(actions) || actions.length === 0) return;

    setStatus("⚡ Executing...");
    for (const action of actions) {
      if (action.type === "navigate" && action.page) {
        addLog(`Opening ${action.page}`);
        if (navigate) {
          navigate(action.page);
        } else if (window.__polisense_navigate) {
          window.__polisense_navigate(action.page);
        }
        await new Promise((r) => setTimeout(r, 220));
      } else if (action.type === "toggle_lang") {
        addLog("Switching Language");
        if (toggleLang) toggleLang();
      } else if (action.type === "toggle_mobile") {
        addLog("Toggling Mobile Simulator");
        if (toggleMobile) toggleMobile();
      } else if (action.type === "go_back") {
        addLog("Going back");
        if (goBack) goBack();
      } else if (action.type === "scroll") {
        addLog(`Scrolling ${action.direction || "down"}`);
        if (action.direction === "top") window.scrollTo({ top: 0, behavior: "smooth" });
        else if (action.direction === "bottom") window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
        else if (action.direction === "up") window.scrollBy({ top: -400, behavior: "smooth" });
        else window.scrollBy({ top: 400, behavior: "smooth" });
      } else if (action.type === "fill_speech_form" && action.data) {
        // Ensure we are on strategy-speech page first
        const activePg = window.__polisense_getCurrentPage ? window.__polisense_getCurrentPage() : currentPage;
        if (activePg !== "strategy-speech") {
          addLog("Opening strategy-speech");
          if (navigate) navigate("strategy-speech");
          else if (window.__polisense_navigate) window.__polisense_navigate("strategy-speech");
          await new Promise((r) => setTimeout(r, 250));
        }

        addLog("Filling Speech Details");
        const { topic, audience, language, template, duration, key_points, autoGenerate } = action.data;
        if (template) {
          const el = findInputElement("Template");
          if (el) setReactInputValue(el, template);
        }
        if (audience) {
          const el = findInputElement("Audience");
          if (el) setReactInputValue(el, audience);
        }
        if (language) {
          const el = findInputElement("Language");
          if (el) setReactInputValue(el, language);
        }
        if (duration) {
          const el = findInputElement("Duration");
          if (el) setReactInputValue(el, duration);
        }
        const topicText =
          topic ||
          (Array.isArray(key_points) ? key_points.join(", ") : typeof key_points === "string" ? key_points : "");
        if (topicText) {
          const el = findInputElement("Key Topics") || findInputElement("Topic") || findInputElement("description");
          if (el) setReactInputValue(el, topicText);
        }
        await new Promise((r) => setTimeout(r, 180));
        if (autoGenerate !== false && topicText) {
          addLog('Clicking "Generate Speech"');
          clickButtonByText("Generate Speech");
        }
      } else if (action.type === "fill_complaint_form" && action.data) {
        const d = action.data;

        // If tracking ID is passed on track page
        if (d.complaintId || d.trackingId) {
          const idEl = findInputElement("complaintId");
          if (idEl) {
            setReactInputValue(idEl, d.complaintId || d.trackingId);
            await new Promise((r) => setTimeout(r, 120));
            clickButtonByText("Track Live");
          }
          continue;
        }

        // Ensure we are on the register page
        const activePg = window.__polisense_getCurrentPage ? window.__polisense_getCurrentPage() : currentPage;
        if (activePg !== "register") {
          addLog("Opening Grievance Portal");
          if (navigate) navigate("register");
          else if (window.__polisense_navigate) window.__polisense_navigate("register");
          await new Promise((r) => setTimeout(r, 250));
        }

        addLog("Filling Complaint Form");

        // Step 1: Citizen Information
        const nameEl = findInputElement("Full Name");
        if (nameEl) {
          const nameVal = d.fullName || d.name || d.citizen || nameEl.value || "नागरिक (Citizen)";
          const phoneVal = d.phone || d.mobile || "+91 98765 43210";
          const emailVal = d.email || "citizen@india.gov.in";
          const locVal = d.locationText || d.location || d.area || d.city;

          setReactInputValue(nameEl, nameVal);
          const phoneEl = findInputElement("Phone Number");
          if (phoneEl && (!phoneEl.value || d.phone || d.mobile)) setReactInputValue(phoneEl, phoneVal);
          const emailEl = findInputElement("Email Address");
          if (emailEl && (!emailEl.value || d.email)) setReactInputValue(emailEl, emailVal);
          const locEl = findInputElement("locationText");
          if (locEl && locVal) setReactInputValue(locEl, locVal);

          // If complaint category or description is provided, advance to Step 2
          const hasStep2Data =
            d.category || d.complaint_type || d.type || d.department || d.description || d.complaint || d.issue || d.problem;
          if (hasStep2Data) {
            await new Promise((r) => setTimeout(r, 160));
            clickButtonByText("Continue to Complaint Details");
            await new Promise((r) => setTimeout(r, 220));
          }
        }

        // Step 2: Complaint Details (Category & Description)
        const rawCat = d.category || d.complaint_type || d.type || d.department || "";
        const rawDesc = d.description || d.complaint || d.issue || d.problem || d.details || "";
        if (rawCat || rawDesc) {
          const normalizedCat = normalizeComplaintCategory(rawCat, rawDesc);
          const catSelect = findInputElement("Category");
          if (catSelect) {
            setReactInputValue(catSelect, normalizedCat);
            addLog(`Category: ${normalizedCat}`);
          }
          if (rawDesc) {
            const finalDesc =
              rawDesc.trim().length >= 20
                ? rawDesc.trim()
                : `${rawDesc.trim()} — कृपया इस जन समस्या का शीघ्र समाधान किया जाए।`;
            const descArea = findInputElement("Description");
            if (descArea) {
              setReactInputValue(descArea, finalDesc);
              addLog("Filled complaint description");
            }
          }
        }

        // Optional auto-review / auto-submit if requested
        if (d.autoReview || d.autoSubmit) {
          await new Promise((r) => setTimeout(r, 200));
          clickButtonByText("Review Complaint");
          if (d.autoSubmit) {
            await new Promise((r) => setTimeout(r, 220));
            clickButtonByText("Submit Complaint");
          }
        }
      } else if (action.type === "fill_manifesto_form" && action.data) {
        const activePg = window.__polisense_getCurrentPage ? window.__polisense_getCurrentPage() : currentPage;
        if (activePg !== "strategy-manifesto") {
          addLog("Opening Manifesto Builder");
          if (navigate) navigate("strategy-manifesto");
          else if (window.__polisense_navigate) window.__polisense_navigate("strategy-manifesto");
          await new Promise((r) => setTimeout(r, 250));
        }
        addLog("Filling Manifesto Details");
        for (const [key, val] of Object.entries(action.data)) {
          if (key === "autoGenerate") continue;
          const el = findInputElement(key);
          if (el) setReactInputValue(el, val);
        }
        if (action.data.autoGenerate) {
          await new Promise((r) => setTimeout(r, 180));
          clickButtonByText("Generate Manifesto");
        }
      } else if (action.type === "click" && action.text) {
        addLog(`Clicking "${action.text}"`);
        const clicked = clickButtonByText(action.text);
        // Handle multi-step submit if user says "Submit Complaint" while still on Step 2
        if (!clicked && /submit/i.test(action.text)) {
          if (clickButtonByText("Review Complaint")) {
            await new Promise((r) => setTimeout(r, 220));
            clickButtonByText("Submit Complaint");
          }
        }
      }
    }
    setStatus("Done!");
    setTimeout(() => setStatus("Ready"), 1800);
  };

  const processResponse = (data) => {
    if (data.transcript) {
      setTranscript(data.transcript);
    }
    if (data.spoken_reply) {
      setReply(data.spoken_reply);
      const assistantMsg = {
        role: "assistant",
        content: data.spoken_reply,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        ttsUrl: data.tts_url,
      };
      messagesRef.current = [...messagesRef.current.slice(-10), assistantMsg];
      setMessages([...messagesRef.current]);
    }
    if (data.tts_url) {
      playIndianAudio(data.tts_url, data.spoken_reply);
    }
    if (data.actions && data.actions.length > 0) {
      executeActions(data.actions);
    } else {
      setStatus("Ready");
    }
  };

  // Start Recording Audio with Live Visualizer and Web Speech Recognition
  const startRecording = async () => {
    try {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (analyserIntervalRef.current) clearInterval(analyserIntervalRef.current);
      setRecordingSeconds(0);
      setTranscript("");
      setReply("");
      setVolumeLevel(0);
      liveTranscriptRef.current = "";

      const constraints = {
        audio: selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      // 1. Audio Level Meter (Visualizer)
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioContextClass();
        audioContextRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyserIntervalRef.current = setInterval(() => {
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
          const avg = sum / dataArray.length;
          setVolumeLevel(Math.min(100, Math.round(avg * 2.2)));
        }, 80);
      } catch (e) {
        console.warn("Visualizer init error:", e);
      }

      // 2. Parallel Web Speech Recognition for instant transcription
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = voiceLang === "hi" || lang === "HI" ? "hi-IN" : "en-IN";

          recognition.onresult = (event) => {
            let res = "";
            for (let i = 0; i < event.results.length; ++i) {
              res += event.results[i][0].transcript + " ";
            }
            const clean = res.trim();
            if (clean) {
              liveTranscriptRef.current = clean;
              setTranscript(clean);
            }
          };

          recognition.onerror = (e) => console.warn("Live speech error:", e.error);
          recognitionRef.current = recognition;
          recognition.start();
        } catch (e) {
          console.warn("Speech recognition error:", e);
        }
      }

      // 3. MediaRecorder
      audioChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        if (analyserIntervalRef.current) clearInterval(analyserIntervalRef.current);
        if (audioContextRef.current) {
          try { audioContextRef.current.close(); } catch {}
        }
        if (recognitionRef.current) {
          try { recognitionRef.current.stop(); } catch {}
        }

        await new Promise((r) => setTimeout(r, 120));

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }

        // If Web Speech got the transcript directly, use it for zero-latency execution
        if (liveTranscriptRef.current && liveTranscriptRef.current.trim().length > 2) {
          console.log("Using live speech text:", liveTranscriptRef.current);
          await sendCommandText(liveTranscriptRef.current);
          return;
        }

        // Otherwise send audio blob to backend
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        console.log("Recorded Audio Size:", audioBlob.size, "bytes");

        if (audioBlob.size > 1200) {
          await sendAudioToBackend(audioBlob);
        } else {
          setStatus("Ready");
          setReply("माइक से कोई आवाज़ नहीं आई। कृपया 2-3 सेकंड स्पष्ट बोलें।");
        }
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(100);
      setIsRecording(true);
      setStatus("🔴 Recording... Speak now!");

      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Mic error:", err);
      alert("Microphone permission denied. Please allow microphone access in your browser.");
      setIsRecording(false);
      setStatus("Mic Unavailable");
    }
  };

  // Stop Recording & Send
  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      setStatus("⚡ Processing your voice prompt...");
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const toggleRecordingState = () => {
    unlockAudio();
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const sendAudioToBackend = async (audioBlob) => {
    try {
      const formData = new FormData();
      formData.append("file", audioBlob, "voice_command.webm");
      formData.append("current_page", currentPage || "home");
      formData.append("lang", voiceLang === "auto" ? lang || "EN" : voiceLang);

      const outgoingHistory = messagesRef.current.map((m) => ({ role: m.role, content: m.content }));
      formData.append("history", JSON.stringify(outgoingHistory));

      const res = await fetch(`${MAIN_BACKEND_URL}/api/voice/process-audio`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.transcript && data.transcript.trim() && !data.transcript.includes("[म्यूट")) {
        const userMsg = {
          role: "user",
          content: data.transcript,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        messagesRef.current = [...messagesRef.current.slice(-10), userMsg];
        setMessages([...messagesRef.current]);
      }

      processResponse(data);
    } catch (err) {
      console.error("Audio error:", err);
      setStatus("Ready");
      setReply("Could not process voice. Please try again.");
    }
  };

  // Process text command
  const sendCommandText = async (cmdText) => {
    unlockAudio();
    const query = (cmdText || "").trim();
    if (!query) return;

    setTextInput("");
    setTranscript(query);
    setStatus("⚡ Processing...");

    const userMsg = {
      role: "user",
      content: query,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const outgoingHistory = messagesRef.current.map((m) => ({ role: m.role, content: m.content }));
    messagesRef.current = [...messagesRef.current.slice(-10), userMsg];
    setMessages([...messagesRef.current]);

    try {
      const res = await fetch(`${MAIN_BACKEND_URL}/api/voice/process-text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: query,
          current_page: currentPage || "home",
          lang: voiceLang === "auto" ? lang || "EN" : voiceLang,
          history: outgoingHistory,
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      processResponse(data);
    } catch (err) {
      console.error("Command error:", err);
      setStatus("Ready");
      setReply("Could not process command. Please try again.");
    }
  };

  const handleTextSubmit = async (e) => {
    e.preventDefault();
    await sendCommandText(textInput);
  };

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const quickPrompts = [
    "मुझे शिकायत दर्ज करनी है",
    "हाँ, पोर्टल पर ले चलो",
    "भाषण जनरेटर खोलो और किसानों के लिए भाषण लिखो",
    "वार रूम (War Room) खोलो",
    "शिकायत का स्टेटस ट्रैक करना है",
  ];

  return (
    <>
      {/* Floating Activation Pill (ONLY opens/closes the drawer) */}
      <div
        data-voice-agent-drawer="true"
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          gap: "10px",
        }}
      >
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2.5 px-5 py-3 rounded-full font-bold text-sm shadow-2xl transition-all hover:scale-105 active:scale-95"
          style={{
            background: isRecording
              ? "linear-gradient(135deg, #EF4444, #DC2626)"
              : "linear-gradient(135deg, #0B2447, #138808)",
            color: "#FFFFFF",
            border: "2px solid #FF9933",
            boxShadow: isRecording
              ? "0 0 25px rgba(239, 68, 68, 0.8)"
              : "0 8px 30px rgba(11, 36, 71, 0.35)",
            cursor: "pointer",
          }}
          title="Open Voice Assistant Panel"
        >
          <span style={{ fontSize: "18px" }}>
            {isRecording ? "🔴" : isPlayingAudio ? "🔊" : "🎙️"}
          </span>
          <span>
            {isRecording
              ? `Recording (${formatTimer(recordingSeconds)})`
              : isPlayingAudio
              ? "Speaking..."
              : isOpen
              ? "Vikasit Kanpur Voice"
              : "Voice Assistant"}
          </span>
          <span
            style={{
              fontSize: "10px",
              padding: "2px 8px",
              borderRadius: "12px",
              background: isRecording ? "rgba(0,0,0,0.3)" : "rgba(255, 255, 255, 0.22)",
              color: "#FFFFFF",
              fontWeight: 700,
            }}
          >
            {isRecording ? "Click to Finish" : "🇮🇳 EN / हिन्दी"}
          </span>
        </button>
      </div>

      {/* Expanded Voice Assistant Drawer */}
      {isOpen && (
        <div
          data-voice-agent-drawer="true"
          style={{
            position: "fixed",
            bottom: "86px",
            right: "24px",
            width: "390px",
            maxWidth: "94vw",
            background: "#FFFFFF",
            borderRadius: "24px",
            boxShadow: "0 20px 60px rgba(11, 36, 71, 0.22)",
            border: "1.5px solid #CBD5E1",
            borderTop: "4px solid #FF9933",
            zIndex: 9999,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            fontFamily: "Inter, sans-serif",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "16px 20px",
              background: "linear-gradient(135deg, #0B2447 0%, #173868 100%)",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  background: "linear-gradient(135deg, #138808, #FF9933)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "18px",
                }}
              >
                🎙️
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: "14px", fontWeight: "bold" }}>
                  Vikasit Kanpur Voice Assistant
                </h4>
                <p style={{ margin: 0, fontSize: "11px", color: "rgba(255,255,255,0.7)" }}>
                  Click to Record ➔ Click to Automate
                </p>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  style={{
                    background: "rgba(239, 68, 68, 0.22)",
                    border: "1px solid rgba(239, 68, 68, 0.5)",
                    color: "#FCA5A5",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: "pointer",
                    padding: "3px 8px",
                    borderRadius: "12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    transition: "all 0.15s",
                  }}
                  title="Clear all chat history"
                >
                  🗑️ <span>Clear Chat</span>
                </button>
              )}
              <button
                onClick={() => {
                  if (isRecording) stopRecording();
                  setIsOpen(false);
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "rgba(255,255,255,0.6)",
                  fontSize: "18px",
                  cursor: "pointer",
                  padding: "4px",
                }}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Accent & Status Bar */}
          <div
            style={{
              padding: "8px 16px",
              background: "#F8FAFC",
              borderBottom: "1px solid #E2E8F0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "11px",
              color: "#475569",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  background: isRecording
                    ? "#EF4444"
                    : isPlayingAudio
                    ? "#3B82F6"
                    : status !== "Ready"
                    ? "#10B981"
                    : "#64748B",
                  display: "inline-block",
                }}
              />
              <span style={{ fontWeight: 600 }}>
                {isPlayingAudio ? "🔊 Speaking..." : status}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <div style={{ display: "flex", gap: "3px" }}>
                {[
                  { id: "auto", label: "Auto" },
                  { id: "hi", label: "हिन्दी" },
                  { id: "en-IN", label: "EN-IN" },
                ].map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVoiceLang(v.id)}
                    style={{
                      fontSize: "10px",
                      fontWeight: 600,
                      padding: "2px 6px",
                      borderRadius: "8px",
                      border: voiceLang === v.id ? "1px solid #0B2447" : "1px solid #CBD5E1",
                      background: voiceLang === v.id ? "#0B2447" : "#FFFFFF",
                      color: voiceLang === v.id ? "#FFFFFF" : "#475569",
                      cursor: "pointer",
                    }}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  style={{
                    fontSize: "10px",
                    padding: "2px 6px",
                    borderRadius: "8px",
                    border: "1px solid #E2E8F0",
                    background: "#F1F5F9",
                    color: "#64748B",
                    cursor: "pointer",
                  }}
                  title="Clear conversation context"
                >
                  🔄 Reset
                </button>
              )}
            </div>
          </div>

          {/* Body Content */}
          <div
            style={{
              padding: "16px 20px",
              maxHeight: "390px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            {/* Click to Start / Click to Stop Big Button */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", margin: "4px 0" }}>
              <button
                type="button"
                onClick={toggleRecordingState}
                style={{
                  width: "82px",
                  height: "82px",
                  borderRadius: "50%",
                  background: isRecording
                    ? "radial-gradient(circle, #EF4444 0%, #B91C1C 100%)"
                    : "radial-gradient(circle, #0B2447 0%, #138808 100%)",
                  border: isRecording ? "4px solid #FCA5A5" : "4px solid #FF9933",
                  color: "#FFFFFF",
                  fontSize: "32px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  boxShadow: isRecording
                    ? "0 0 35px rgba(239, 68, 68, 0.85)"
                    : "0 6px 20px rgba(11, 36, 71, 0.25)",
                  transform: isRecording ? "scale(1.08)" : "scale(1)",
                  transition: "all 0.2s ease",
                }}
                title={isRecording ? "Click to Stop & Run Prompt" : "Click to Start Recording"}
              >
                {isRecording ? "⏹️" : "🎙️"}
              </button>

              {/* Live Volume Meter Bar */}
              {isRecording && (
                <div style={{ width: "160px", marginTop: "10px", display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div
                    style={{
                      width: "100%",
                      height: "8px",
                      background: "#E2E8F0",
                      borderRadius: "6px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(5, volumeLevel)}%`,
                        height: "100%",
                        background: volumeLevel > 25 ? "#10B981" : volumeLevel > 10 ? "#F59E0B" : "#EF4444",
                        transition: "width 0.08s ease-out",
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: 600,
                      marginTop: "4px",
                      color: volumeLevel > 10 ? "#10B981" : "#EF4444",
                    }}
                  >
                    {volumeLevel > 10 ? "🟢 Mic Sound Detected" : "⚠️ Mic Quiet / Check Unmute"}
                  </span>
                </div>
              )}

              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  marginTop: isRecording ? "6px" : "10px",
                  color: isRecording ? "#DC2626" : "#0B2447",
                  textAlign: "center",
                }}
              >
                {isRecording
                  ? `🔴 रिकॉर्डिंग चालू (${formatTimer(recordingSeconds)}) — बोलने के बाद यहाँ क्लिक करें`
                  : "माइक पर क्लिक करें और बोलें (Click to Start Recording)"}
              </div>
              <span style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>
                {isRecording
                  ? "Speak your full prompt, then click this button to run"
                  : "Click once, speak your prompt, then click to execute"}
              </span>

              {/* Mic Device Selector dropdown if multiple devices */}
              {availableDevices.length > 1 && !isRecording && (
                <div style={{ marginTop: "6px" }}>
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => setSelectedDeviceId(e.target.value)}
                    style={{
                      fontSize: "10px",
                      padding: "2px 8px",
                      borderRadius: "6px",
                      border: "1px solid #CBD5E1",
                      background: "#F8FAFC",
                      color: "#475569",
                      maxWidth: "240px",
                    }}
                  >
                    {availableDevices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        🎤 {d.label || "Microphone " + d.deviceId.slice(0, 5)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Conversational History Thread */}
            {messages.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0 2px 6px 2px",
                    borderBottom: "1px solid #E2E8F0",
                  }}
                >
                  <span style={{ fontSize: "10px", fontWeight: 700, color: "#64748B", letterSpacing: "0.5px" }}>
                    CONVERSATION ({messages.length})
                  </span>
                  <button
                    type="button"
                    onClick={clearConversation}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#DC2626",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "3px",
                      padding: "2px 4px",
                    }}
                    title="Clear chat history so it will not reflect again"
                  >
                    🗑️ Clear Chat
                  </button>
                </div>
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: m.role === "user" ? "flex-end" : "flex-start",
                    }}
                  >
                    <div
                      style={{
                        maxWidth: "92%",
                        borderRadius: m.role === "user" ? "14px 14px 2px 14px" : "14px 14px 14px 2px",
                        padding: "10px 14px",
                        fontSize: "12px",
                        lineHeight: "1.45",
                        background: m.role === "user" ? "#0B2447" : "#ECFDF5",
                        color: m.role === "user" ? "#FFFFFF" : "#065F46",
                        border: m.role === "user" ? "none" : "1px solid #A7F3D0",
                        boxShadow: "0 2px 5px rgba(0,0,0,0.04)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "10px",
                          fontWeight: 700,
                          marginBottom: "4px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                          color: m.role === "user" ? "#93C5FD" : "#047857",
                        }}
                      >
                        <span>{m.role === "user" ? "👤 YOU" : "👔 VIKASIT KANPUR MANAGER"}</span>
                        <span style={{ fontSize: "9px", opacity: 0.7 }}>{m.time}</span>
                      </div>
                      <div>{m.content}</div>
                      {m.role === "assistant" && (
                        <div style={{ marginTop: "6px", display: "flex", justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            onClick={() =>
                              playIndianAudio(
                                m.ttsUrl || `/api/voice/tts?text=${encodeURIComponent(m.content)}&lang=${voiceLang}`,
                                m.content
                              )
                            }
                            style={{
                              background: "rgba(16, 185, 129, 0.15)",
                              border: "none",
                              borderRadius: "10px",
                              cursor: "pointer",
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#047857",
                              padding: "2px 8px",
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                            title="Replay Voice Audio"
                          >
                            🔊 <span>Replay Voice</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                <div ref={chatBottomRef} />
              </div>
            ) : (
              <div
                style={{
                  background: "#F8FAFC",
                  borderRadius: "14px",
                  padding: "12px 14px",
                  border: "1px dashed #CBD5E1",
                  fontSize: "12px",
                  color: "#475569",
                  lineHeight: "1.5",
                }}
              >
                <div style={{ fontWeight: 700, color: "#0B2447", marginBottom: "4px" }}>
                  👔 Vikasit Kanpur Executive Platform Manager
                </div>
                मैं आपकी ओर से पूरा पोर्टल संचालित कर सकता हूँ। आप बातचीत करके शिकायत दर्ज करवा सकते हैं, भाषण तैयार करवा सकते हैं या चुनावी डेटा देख सकते हैं।
              </div>
            )}

            {/* Execution Logs */}
            {logs.length > 0 && (
              <div
                style={{
                  background: "#0B2447",
                  borderRadius: "12px",
                  padding: "8px 12px",
                  fontSize: "11px",
                  fontFamily: "monospace",
                  color: "#A7F3D0",
                  display: "flex",
                  flexDirection: "column",
                  gap: "2px",
                }}
              >
                {logs.map((log, idx) => (
                  <div key={idx}>⚡ {log}</div>
                ))}
              </div>
            )}

            {/* Quick Prompts */}
            <div>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748B", marginBottom: "6px" }}>
                CLICK TO TRY DIRECTLY (उदाहरण):
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                {quickPrompts.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendCommandText(p)}
                    style={{
                      textAlign: "left",
                      fontSize: "11px",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      background: "#F8FAFC",
                      border: "1px solid #E2E8F0",
                      color: "#334155",
                      cursor: "pointer",
                      transition: "background 0.15s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#EFF6FF")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#F8FAFC")}
                  >
                    💬 {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Text Input Footer */}
          <form
            onSubmit={handleTextSubmit}
            style={{
              padding: "12px 16px",
              background: "#F8FAFC",
              borderTop: "1px solid #E2E8F0",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            {/* Small Voice Command Mic Button beside writing box */}
            <button
              type="button"
              onClick={toggleRecordingState}
              style={{
                width: "36px",
                height: "36px",
                minWidth: "36px",
                borderRadius: "50%",
                background: isRecording
                  ? "linear-gradient(135deg, #EF4444, #DC2626)"
                  : "linear-gradient(135deg, #0B2447, #138808)",
                border: isRecording ? "2px solid #FCA5A5" : "1.5px solid #FF9933",
                color: "#FFFFFF",
                fontSize: "16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                boxShadow: isRecording
                  ? "0 0 12px rgba(239, 68, 68, 0.7)"
                  : "0 2px 8px rgba(11, 36, 71, 0.2)",
                transition: "all 0.2s ease",
                transform: isRecording ? "scale(1.08)" : "scale(1)",
              }}
              title={isRecording ? "Click to Stop & Execute Voice Command" : "Click to Speak Voice Command"}
            >
              {isRecording ? "⏹️" : "🎙️"}
            </button>

            <input
              type="text"
              placeholder={isRecording ? "🔴 Listening... Speak now..." : "यहाँ टाइप करें (Type command)..."}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: "20px",
                border: isRecording ? "1.5px solid #EF4444" : "1px solid #CBD5E1",
                fontSize: "12px",
                outline: "none",
                background: isRecording ? "#FEF2F2" : "#FFFFFF",
                color: "#1E293B",
              }}
            />
            <button
              type="submit"
              disabled={!textInput.trim() || isRecording}
              style={{
                padding: "8px 14px",
                borderRadius: "20px",
                background: textInput.trim() && !isRecording ? "#0B2447" : "#94A3B8",
                color: "#FFFFFF",
                border: "none",
                fontWeight: 600,
                fontSize: "12px",
                cursor: textInput.trim() && !isRecording ? "pointer" : "default",
              }}
            >
              Run
            </button>
          </form>
        </div>
      )}
    </>
  );
}
