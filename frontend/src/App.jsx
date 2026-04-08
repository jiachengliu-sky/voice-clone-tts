import { useState, useRef } from 'react';

function App() {
  // Step 1: Voice Cloning State
  const [audioFile, setAudioFile] = useState(null);
  const [audioFileUrl, setAudioFileUrl] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [testCloneAudio, setTestCloneAudio] = useState(null);
  const [cloneStatus, setCloneStatus] = useState("idle"); // idle, testing, tested, kept
  const [cloneName, setCloneName] = useState("");
  
  // Step 2: Voice Generation State
  const [text, setText] = useState("");
  const [generationGoal, setGenerationGoal] = useState("");
  const [retouchedTextPreview, setRetouchedTextPreview] = useState(null);
  const [generatedAudio, setGeneratedAudio] = useState(null);
  
  // Shared Processing State
  const [isProcessing, setIsProcessing] = useState(""); // '' or 'cloning_test' or 'retouching' or 'generating_final'
  
  const fileInputRef = useRef();
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // --- Step 1 Handlers ---
  const handleFileUpload = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAudioFile(file);
      setAudioFileUrl(URL.createObjectURL(file));
      setCloneStatus("idle");
      setTestCloneAudio(null);
    }
  };

  const startRecording = async () => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorderRef.current = new MediaRecorder(stream);
        audioChunksRef.current = [];

        mediaRecorderRef.current.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };

        mediaRecorderRef.current.onstop = () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const file = new File([audioBlob], "recorded_sample.webm", { type: 'audio/webm' });
          setAudioFile(file);
          setAudioFileUrl(URL.createObjectURL(file));
          setCloneStatus("idle");
          setTestCloneAudio(null);
        };

        mediaRecorderRef.current.start();
        setIsRecording(true);
      } catch (err) {
        console.error("Microphone access denied", err);
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const testClone = async () => {
    if (!audioFile) return;
    setIsProcessing("cloning_test");
    setCloneStatus("testing");
    try {
      const formData = new FormData();
      formData.append("text", "Hi, I am your voice clone. Do you like this version? Should we keep it or discard it?");
      formData.append("reference_audio", audioFile);

      const response = await fetch('/api/clone', {
        method: 'POST',
        body: formData
      });
      
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setTestCloneAudio(url);
      setCloneStatus("tested");
    } catch (err) {
      console.error(err);
      setCloneStatus("idle");
    } finally {
      setIsProcessing("");
    }
  };

  const keepClone = () => {
    setCloneStatus("kept");
  };

  const discardClone = () => {
    setTestCloneAudio(null);
    setAudioFile(null);
    setAudioFileUrl(null);
    setCloneStatus("idle");
    setCloneName("");
  };

  // --- Step 2 Handlers ---
  const applyGoal = async () => {
    if (!text || !generationGoal) return;
    setIsProcessing("retouching");
    setRetouchedTextPreview(null);
    try {
      const response = await fetch('/api/retouch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, prompt: generationGoal })
      });
      const data = await response.json();
      setRetouchedTextPreview(data.text);
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing("");
    }
  };

  const generateFinalVoice = async () => {
    if (!text) return;
    setIsProcessing("generating_final");
    try {
      const formData = new FormData();
      formData.append("text", text);
      // Pass the clone audio if it was kept
      if (cloneStatus === "kept" && audioFile) {
        formData.append("reference_audio", audioFile);
      }

      const response = await fetch('/api/clone', {
        method: 'POST',
        body: formData
      });
      
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setGeneratedAudio(url);
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing("");
    }
  };

  return (
    <div className="app-container">
      <header>
        <h1>AI Voice Studio</h1>
        <p>Your Voice, Digitized. Perfect with Qwen.</p>
      </header>

      <div className="grid">
        {/* Left Panel: Step 1 Voice Cloning */}
        <div className="panel">
          <h2>1. Voice Cloning</h2>
          <p style={{fontSize: '0.85rem', color: 'var(--text-second)'}}>
            Record or upload a sample of your voice to start cloning.
          </p>
          
          <div className="file-upload" onClick={() => fileInputRef.current.click()}>
            {audioFile ? `🎵 ${audioFile.name}` : '📁 Click to upload sample (.wav, .mp3)'}
            <input 
              type="file" 
              ref={fileInputRef} 
              style={{display: 'none'}} 
              accept="audio/*"
              onChange={handleFileUpload}
            />
          </div>
          
          <div className="ai-actions" style={{justifyContent: 'center', marginTop: '-8px'}}>
            <button className="btn btn-secondary" onClick={isRecording ? stopRecording : startRecording}>
              {isRecording ? "🛑 Stop Recording" : "🎤 Record Voice Sample"}
            </button>
          </div>

          {audioFileUrl && cloneStatus !== "kept" && (
            <div style={{marginTop: '16px'}}>
              <label>Preview Reference Source:</label>
              <audio controls className="audio-player" src={audioFileUrl} />
            </div>
          )}

          <button 
            className="btn" 
            style={{marginTop: '20px'}} 
            onClick={testClone}
            disabled={!audioFile || isProcessing === "cloning_test" || cloneStatus === "testing" || cloneStatus === "kept"}
          >
            {isProcessing === "cloning_test" ? <span className="loader"/> : "🧪 Test Clone Audio"}
          </button>

          {cloneStatus === "tested" && testCloneAudio && (
            <div style={{marginTop: '20px', background: 'rgba(255,255,255,0.05)', padding: '16px', borderRadius: '12px'}}>
              <label>Review Clone:</label>
              <audio controls className="audio-player" src={testCloneAudio} autoPlay>
                Your browser does not support the audio element.
              </audio>
              <div className="ai-actions" style={{marginTop: '12px'}}>
                <button className="btn" style={{background: 'var(--success)'}} onClick={keepClone}>✅ Keep & Save</button>
                <button className="btn btn-secondary" onClick={discardClone}>🗑️ Discard</button>
              </div>
            </div>
          )}

          {cloneStatus === "kept" && (
            <div className="form-group" style={{marginTop: '20px'}}>
              <label style={{color: 'var(--success)'}}>✅ Voice Clone Saved!</label>
              <input 
                type="text" 
                placeholder="Name your clone (e.g. Corporate Voice)" 
                value={cloneName}
                onChange={(e) => setCloneName(e.target.value)}
              />
              <button className="btn btn-secondary" style={{marginTop: '10px'}} onClick={discardClone}>Retake Voice Sample</button>
            </div>
          )}
        </div>

        {/* Right Panel: Step 2 Voice Generation */}
        <div className="panel">
          <h2>2. Voice Generation</h2>
          <p style={{fontSize: '0.85rem', color: 'var(--text-second)'}}>
            Generate speech using your configured AI voice.
          </p>
          
          <div className="form-group">
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
               <label>Speech Script</label>
            </div>
            <textarea 
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type your script here..."
            />
            <small style={{fontSize: '0.75rem', color: '#fbbf24', marginTop: '-4px'}}>
              💡 <b>Tip:</b> Keep clips under ~50 words or 300 characters for optimal naturalness and to avoid hallucination loops.
            </small>
          </div>

          <div className="form-group" style={{marginTop: '16px'}}>
            <label>AI Voice Directing ✨</label>
            <p style={{fontSize: '0.75rem', color: 'var(--text-second)', marginTop: '-4px', marginBottom: '4px'}}>
              Describe your goal (tone, temperature) to rewrite the script before generating.
            </p>
            <div style={{display: 'flex', gap: '8px'}}>
              <input 
                type="text" 
                placeholder="e.g. Excited sports commentator, temp 0.8" 
                value={generationGoal}
                onChange={(e) => setGenerationGoal(e.target.value)}
              />
              <button 
                className="btn btn-secondary" 
                onClick={applyGoal} 
                disabled={!text || !generationGoal || isProcessing === "retouching"}
                style={{whiteSpace: 'nowrap'}}
              >
                {isProcessing === "retouching" ? "..." : "Apply Goal"}
              </button>
            </div>
            
            {retouchedTextPreview && (
              <div style={{marginTop: '12px', background: 'rgba(99, 102, 241, 0.1)', border: '1px solid var(--accent-color)', borderRadius: '12px', padding: '16px'}}>
                <label style={{color: 'var(--accent-color)'}}>✨ Proposed Script Improvements:</label>
                <div style={{marginTop: '8px', fontSize: '0.9rem', whiteSpace: 'pre-wrap', color: 'var(--text-main)'}}>
                  {retouchedTextPreview}
                </div>
                <div className="ai-actions" style={{marginTop: '12px'}}>
                  <button className="btn" style={{background: 'var(--success)'}} onClick={() => { setText(retouchedTextPreview); setRetouchedTextPreview(null); setGenerationGoal(''); }}>Accept & Replace</button>
                  <button className="btn btn-secondary" onClick={() => setRetouchedTextPreview(null)}>Reject</button>
                </div>
              </div>
            )}
          </div>

          <button 
            className="btn" 
            style={{marginTop: 'auto'}} 
            onClick={generateFinalVoice}
            disabled={!text || isProcessing === "generating_final"}
          >
            {isProcessing === "generating_final" ? <span className="loader"/> : "🎙️ Generate Custom Speech"}
          </button>

          {generatedAudio && (
            <div style={{marginTop: '20px'}}>
              <label>Final Output:</label>
              <audio controls className="audio-player" src={generatedAudio} autoPlay>
                Your browser does not support the audio element.
              </audio>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
