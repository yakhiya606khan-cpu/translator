import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Copy,
  Check,
  ArrowLeftRight,
  Sun,
  Moon,
  Search,
  ChevronDown,
  MessageCircle,
  Send,
  Download,
  Trash2,
  ClipboardPaste,
  Languages,
  RotateCcw
} from 'lucide-react';
import { LANGUAGES } from './languages';
import { urduToRoman } from './urduTransliterator';

function LanguageSearchSelect({ selectedCode, onSelect, label }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);

  const selectedLang = LANGUAGES.find((l) => l.code === selectedCode) || LANGUAGES[0];

  const filtered = LANGUAGES.filter(
    (l) =>
      l.name.toLowerCase().includes(query.toLowerCase()) ||
      l.native.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="lang-picker" ref={wrapRef}>
      <button
        type="button"
        className="lang-trigger"
        onClick={() => setOpen(!open)}
        aria-label={label}
      >
        <span>
          {selectedLang.name} ({selectedLang.native})
        </span>
        <ChevronDown size={16} />
      </button>

      {open && (
        <div className="lang-dropdown">
          <div className="lang-search-wrap">
            <Search size={14} />
            <input
              type="text"
              placeholder="Search language..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <div className="lang-list">
            {filtered.map((lang) => (
              <button
                key={lang.code}
                type="button"
                className={`lang-option ${lang.code === selectedCode ? 'selected' : ''}`}
                onClick={() => {
                  onSelect(lang.code);
                  setOpen(false);
                  setQuery('');
                }}
              >
                <span>{lang.name}</span>
                <span style={{ opacity: 0.75 }}>{lang.native}</span>
              </button>
            ))}
            {filtered.length === 0 && (
              <div style={{ padding: '8px', fontSize: '0.82rem', opacity: 0.7 }}>
                No language found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [sourceLang, setSourceLang] = useState('roman-ur');
  const [targetLang, setTargetLang] = useState('ur');
  const [urduScriptMode, setUrduScriptMode] = useState('urdu');

  const [sourceText, setSourceText] = useState('');
  const [interimVoiceText, setInterimVoiceText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);

  const [theme, setTheme] = useState(() => localStorage.getItem('app-theme') || 'light');

  const [listeningSide, setListeningSide] = useState(null);
  const recognitionRef = useRef(null);
  const manualStopRef = useRef(false);

  const [copied, setCopied] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  const [waConnected, setWaConnected] = useState(false);
  const [waNumber, setWaNumber] = useState('');
  const [waIncomingMsg, setWaIncomingMsg] = useState('');
  const [waHistory, setWaHistory] = useState([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('app-theme', theme);
  }, [theme]);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) {
      alert(
        'App install karne ke liye browser menu (3 dots) mein "Install App" ya "Add to Home Screen" par click karein!'
      );
      return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  // Manual Translate Handler
  const handleTranslateNow = async () => {
    const textToTranslate = (sourceText + (interimVoiceText ? ' ' + interimVoiceText : '')).trim();
    if (!textToTranslate) return;

    const srcObj = LANGUAGES.find((l) => l.code === sourceLang) || LANGUAGES[0];
    const tgtObj = LANGUAGES.find((l) => l.code === targetLang) || LANGUAGES[1];

    setIsTranslating(true);
    try {
      const slParam = srcObj.isRomanUrdu ? 'auto' : srcObj.translateCode;
      const tlParam = tgtObj.translateCode;

      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${slParam}&tl=${tlParam}&dt=t&q=${encodeURIComponent(
        textToTranslate
      )}`;
      const res = await fetch(url);
      const data = await res.json();
      const result = data[0]?.map((item) => item[0]).join('') || '';
      setTranslatedText(result);
    } catch (err) {
      setTranslatedText('Translation error — internet connection check karein.');
    } finally {
      setIsTranslating(false);
    }
  };

  const displayedRightText =
    (targetLang === 'ur' && urduScriptMode === 'roman') || targetLang === 'roman-ur'
      ? urduToRoman(translatedText)
      : translatedText;

  // Clear Handlers (Always visible buttons so user can clear anytime!)
  const handleClearLeft = () => {
    manualStopRef.current = true;
    recognitionRef.current?.stop();
    setListeningSide(null);
    setSourceText('');
    setInterimVoiceText('');
  };

  const handleClearRight = () => {
    manualStopRef.current = true;
    recognitionRef.current?.stop();
    setListeningSide(null);
    setTranslatedText('');
  };

  const handleClearAll = () => {
    manualStopRef.current = true;
    recognitionRef.current?.stop();
    setListeningSide(null);
    setSourceText('');
    setInterimVoiceText('');
    setTranslatedText('');
  };

  // Exact Verbatim Continuous Voice Recognition
  const toggleVoiceInput = (side) => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Aapka browser Voice Typing support nahi karta. Chrome ya Edge use karein.');
      return;
    }

    if (listeningSide === side) {
      manualStopRef.current = true;
      recognitionRef.current?.stop();
      setListeningSide(null);
      setInterimVoiceText('');
      return;
    }

    manualStopRef.current = true;
    recognitionRef.current?.stop();

    setTimeout(() => {
      manualStopRef.current = false;
      const recognition = new SpeechRecognition();
      const activeLangCode = side === 'left' ? sourceLang : targetLang;
      const langObj = LANGUAGES.find((l) => l.code === activeLangCode);

      recognition.lang = langObj ? langObj.speechCode : 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setListeningSide(side);
        setInterimVoiceText('');
      };

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalChunk += piece;
          } else {
            interimChunk += piece;
          }
        }

        if (side === 'left') {
          if (finalChunk) {
            setSourceText((prev) => {
              const spacer = prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : '';
              return prev + spacer + finalChunk.trim();
            });
            setInterimVoiceText('');
          } else {
            setInterimVoiceText(interimChunk);
          }
        } else {
          if (finalChunk) {
            setTranslatedText((prev) => {
              const spacer = prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : '';
              return prev + spacer + finalChunk.trim();
            });
          }
        }
      };

      recognition.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          manualStopRef.current = true;
          setListeningSide(null);
        }
      };

      recognition.onend = () => {
        if (!manualStopRef.current) {
          try {
            recognition.start();
          } catch {
            setListeningSide(null);
          }
        } else {
          setListeningSide(null);
          setInterimVoiceText('');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    }, 120);
  };

  const handleSwapLanguages = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setSourceText(displayedRightText);
    setTranslatedText(sourceText);
  };

  const handleCopy = () => {
    if (!displayedRightText) return;
    navigator.clipboard.writeText(displayedRightText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSendToWhatsApp = () => {
    if (!displayedRightText.trim()) return;
    const cleanPhone = waNumber.replace(/[^0-9]/g, '');
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(displayedRightText)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(displayedRightText)}`;

    setWaHistory((prev) => [
      {
        id: Date.now(),
        type: 'Sent to WhatsApp',
        original: sourceText,
        translated: displayedRightText
      },
      ...prev
    ]);
    window.open(waUrl, '_blank');
  };

  const handleTranslateIncomingWhatsApp = () => {
    if (!waIncomingMsg.trim()) return;
    setSourceText(waIncomingMsg);
    setWaHistory((prev) => [
      {
        id: Date.now(),
        type: 'Incoming WhatsApp Message',
        original: waIncomingMsg,
        translated: 'Loaded into Left Box ↑ (Click Translate)'
      },
      ...prev
    ]);
    setWaIncomingMsg('');
  };

  const handlePasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setWaIncomingMsg(clip);
        setSourceText(clip);
      }
    } catch {
      alert('Clipboard access allow karein ya message neeche box mein paste karein.');
    }
  };

  const leftCombinedValue =
    listeningSide === 'left' && interimVoiceText
      ? `${sourceText}${sourceText ? ' ' : ''}${interimVoiceText}`
      : sourceText;

  return (
    <div className="app-container">
      {/* Top Navbar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">ترجمہ</div>
          <div>
            <h1>Smart Voice Translator</h1>
            <span>Exact Voice Typing • Translate Button • Roman & Sahi Urdu • WhatsApp</span>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-clear"
            onClick={handleClearAll}
            title="Dono boxes ek saath clear karein"
          >
            <RotateCcw size={16} />
            Clear All
          </button>

          <button
            type="button"
            className="btn btn-whatsapp"
            onClick={() => setWaConnected(!waConnected)}
          >
            <MessageCircle size={17} />
            {waConnected ? 'WhatsApp Connected' : 'Connect WhatsApp'}
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            title="Switch Light / Dark Mode"
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>

          <button type="button" className="btn btn-primary" onClick={handleInstallApp}>
            <Download size={17} />
            Install App
          </button>
        </div>
      </header>

      {/* Main Translator: Left Input Box, Center Translate Button, Right Bigger Output Box */}
      <main className="translator-grid">
        {/* LEFT SIDE BOX */}
        <section className="box-card">
          <div className="box-header">
            <span className="box-label">Left • Likhein ya Bolein</span>
            <LanguageSearchSelect
              selectedCode={sourceLang}
              onSelect={setSourceLang}
              label="Source Language"
            />
          </div>

          {listeningSide === 'left' && (
            <div className="voice-live-badge">
              ● Mic On — Jo bolein ge wohi exact likha jayega...
            </div>
          )}

          <textarea
            className={`text-area ${sourceLang === 'ur' ? 'urdu-font' : ''}`}
            dir={sourceLang === 'ur' || sourceLang === 'ar' || sourceLang === 'ps' ? 'rtl' : 'ltr'}
            placeholder="Yahan likhein ya Voice dabaa kar bolein... Phir Translate button dabayein!"
            value={leftCombinedValue}
            onChange={(e) => {
              setInterimVoiceText('');
              setSourceText(e.target.value);
            }}
          />

          <div className="box-footer">
            <div className="action-group">
              <button
                type="button"
                className={`btn ${listeningSide === 'left' ? 'btn-recording' : 'btn-primary'}`}
                onClick={() => toggleVoiceInput('left')}
              >
                {listeningSide === 'left' ? <MicOff size={16} /> : <Mic size={16} />}
                {listeningSide === 'left' ? 'Stop Mic' : 'Voice'}
              </button>

              <button
                type="button"
                className="btn btn-translate-big"
                onClick={handleTranslateNow}
                disabled={!leftCombinedValue.trim() || isTranslating}
              >
                <Languages size={17} />
                {isTranslating ? 'Translating...' : 'Translate'}
              </button>
            </div>

            {/* Always-Visible Clear Button for Left Box */}
            <button
              type="button"
              className="btn btn-clear"
              onClick={handleClearLeft}
              title="Left box clear karein"
            >
              <Trash2 size={16} />
              Clear
            </button>
          </div>
        </section>

        {/* CENTER CONTROLS (Swap + Translate Button) */}
        <div className="center-controls">
          <button
            type="button"
            className="swap-btn"
            onClick={handleSwapLanguages}
            title="Swap Languages"
          >
            <ArrowLeftRight size={19} />
          </button>

          <button
            type="button"
            className="btn btn-translate-big"
            onClick={handleTranslateNow}
            disabled={!leftCombinedValue.trim() || isTranslating}
            title="Translate Left to Right"
          >
            <Languages size={18} />
            Translate
          </button>
        </div>

        {/* RIGHT SIDE BIGGER BOX */}
        <section className="box-card">
          <div className="box-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span className="box-label">Right • Translation</span>
              {(targetLang === 'ur' || targetLang === 'roman-ur') && (
                <div className="urdu-toggle-group">
                  <button
                    type="button"
                    className={`urdu-toggle-btn ${
                      targetLang === 'ur' && urduScriptMode === 'urdu' ? 'active' : ''
                    }`}
                    onClick={() => {
                      setTargetLang('ur');
                      setUrduScriptMode('urdu');
                    }}
                  >
                    صحیح اردو (Urdu)
                  </button>
                  <button
                    type="button"
                    className={`urdu-toggle-btn ${
                      urduScriptMode === 'roman' || targetLang === 'roman-ur' ? 'active' : ''
                    }`}
                    onClick={() => setUrduScriptMode('roman')}
                  >
                    Roman Urdu
                  </button>
                </div>
              )}
            </div>

            <LanguageSearchSelect
              selectedCode={targetLang}
              onSelect={(code) => {
                setTargetLang(code);
                if (code === 'roman-ur') setUrduScriptMode('roman');
                if (code === 'ur') setUrduScriptMode('urdu');
              }}
              label="Target Language"
            />
          </div>

          <div
            className={`output-area ${
              targetLang === 'ur' && urduScriptMode === 'urdu' ? 'urdu-font' : ''
            }`}
            dir={
              targetLang === 'ur' && urduScriptMode === 'urdu'
                ? 'rtl'
                : targetLang === 'ar' || targetLang === 'ps'
                ? 'rtl'
                : 'ltr'
            }
          >
            {isTranslating ? (
              <span style={{ opacity: 0.6 }}>Translate ho raha hai...</span>
            ) : displayedRightText ? (
              displayedRightText
            ) : (
              <span style={{ opacity: 0.45 }}>
                Left side par likhein ya bolein, phir <strong>Translate</strong> button dabayein...
              </span>
            )}
          </div>

          <div className="box-footer">
            <div className="action-group">
              <button
                type="button"
                className={`btn ${listeningSide === 'right' ? 'btn-recording' : ''}`}
                onClick={() => toggleVoiceInput('right')}
              >
                {listeningSide === 'right' ? <MicOff size={16} /> : <Mic size={16} />}
                {listeningSide === 'right' ? 'Stop Mic' : 'Voice'}
              </button>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleCopy}
                disabled={!displayedRightText.trim()}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Copied' : 'Copy'}
              </button>

              {/* Always-Visible Clear Button for Right Box */}
              <button
                type="button"
                className="btn btn-clear"
                onClick={handleClearRight}
                title="Right box clear karein"
              >
                <Trash2 size={16} />
                Clear
              </button>
            </div>

            {waConnected && (
              <button
                type="button"
                className="btn btn-whatsapp"
                onClick={handleSendToWhatsApp}
                disabled={!displayedRightText.trim()}
              >
                <Send size={15} />
                Send to WhatsApp
              </button>
            )}
          </div>
        </section>
      </main>

      {/* WHATSAPP CONNECT PANEL */}
      {waConnected && (
        <section className="whatsapp-drawer">
          <div className="wa-header">
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                WhatsApp Message Translator Bridge
              </h2>
              <p style={{ fontSize: '0.82rem', opacity: 0.75 }}>
                WhatsApp ka message paste karke Left box mein layein ya translated message seedha WhatsApp par bhejein.
              </p>
            </div>
            <span className="wa-status">● Connected</span>
          </div>

          <div className="wa-grid">
            <div>
              <label style={{ fontSize: '0.83rem', fontWeight: 600 }}>
                1. WhatsApp ka Message Left Box mein Layein:
              </label>
              <div className="wa-input-row">
                <input
                  type="text"
                  className="wa-phone-input"
                  placeholder="WhatsApp message yahan paste karein..."
                  value={waIncomingMsg}
                  onChange={(e) => setWaIncomingMsg(e.target.value)}
                />
                <button type="button" className="btn" onClick={handlePasteFromClipboard}>
                  <ClipboardPaste size={15} />
                  Paste
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleTranslateIncomingWhatsApp}
                >
                  Load
                </button>
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.83rem', fontWeight: 600 }}>
                2. Translated Message WhatsApp par Bhejein:
              </label>
              <div className="wa-input-row">
                <input
                  type="text"
                  className="wa-phone-input"
                  placeholder="Number (e.g. 923001234567) ya khali chhorein"
                  value={waNumber}
                  onChange={(e) => setWaNumber(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-whatsapp"
                  onClick={handleSendToWhatsApp}
                  disabled={!displayedRightText.trim()}
                >
                  <Send size={15} />
                  WhatsApp Send
                </button>
              </div>
            </div>
          </div>

          {waHistory.length > 0 && (
            <div className="wa-feed">
              {waHistory.map((item) => (
                <div key={item.id} className="wa-msg-card">
                  <strong style={{ fontSize: '0.76rem', color: '#16a34a' }}>{item.type}:</strong>{' '}
                  <span>{item.original}</span> → <strong>{item.translated}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
