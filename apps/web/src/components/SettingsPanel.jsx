import React, { useState, useEffect } from 'react';

const SettingsPanel = ({ token, user, onClose }) => {
  const [settings, setSettings] = useState({
    audioInput: '',
    audioOutput: '',
    videoDevice: '',
    ringtone: 'default',
    notifications: true,
    autoAnswer: false,
    callRecording: false,
    theme: 'dark'
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [devices, setDevices] = useState({
    audioInputs: [],
    audioOutputs: [],
    videoDevices: []
  });

  useEffect(() => {
    fetchSettings();
    fetchDevices();
  }, [token]);

  const fetchSettings = async () => {
    try {
      // In a real app, this would fetch from your API
      // For now, we'll use default settings
      setSettings({
        audioInput: 'default',
        audioOutput: 'default',
        videoDevice: 'default',
        ringtone: 'default',
        notifications: true,
        autoAnswer: false,
        callRecording: false,
        theme: 'dark'
      });
    } catch (err) {
      setError('Error fetching settings');
    } finally {
      setLoading(false);
    }
  };

  const fetchDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter(device => device.kind === 'audioinput');
      const audioOutputs = devices.filter(device => device.kind === 'audiooutput');
      const videoDevices = devices.filter(device => device.kind === 'videoinput');

      setDevices({
        audioInputs,
        audioOutputs,
        videoDevices
      });
    } catch (err) {
      console.error('Error fetching devices:', err);
    }
  };

  const saveSettings = async () => {
    try {
      // In a real app, this would save peripheral settings to your API
      console.log('Saving settings:', settings);

      // Update actual user profile
      const host = window.location.hostname;
      const res = await fetch(`http://${host}:5002/api/users/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ email: settings.email })
      });
      if (res.ok) alert('Settings saved successfully!');
      else alert('Failed to save user profile');

      onClose();
    } catch (err) {
      setError('Error saving settings');
    }
  };

  const testAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new AudioContext();
      const microphone = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      microphone.connect(analyser);

      // Play a test tone
      const oscillator = audioContext.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(440, audioContext.currentTime);
      oscillator.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.5);

      setTimeout(() => {
        stream.getTracks().forEach(track => track.stop());
      }, 1000);
    } catch (err) {
      alert('Error testing audio: ' + err.message);
    }
  };

  return (
    <div className="telly-app">
      <div className="glass-panel" style={{ maxWidth: 600, margin: '20px auto', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ margin: 0 }}>Settings</h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            ✕
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <div>Loading settings...</div>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--danger)' }}>
            {error}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Audio Settings */}
            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Audio Settings</h3>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Microphone</label>
                <select
                  value={settings.audioInput}
                  onChange={(e) => setSettings({ ...settings, audioInput: e.target.value })}
                  style={{ width: '100%', background: 'rgba(255,255,255,0.1)', border: '1px solid var(--panel-border)', color: 'white', padding: 8, borderRadius: 8 }}
                >
                  <option value="default">Default</option>
                  {devices.audioInputs.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Microphone ${device.deviceId.slice(0, 5)}`}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Speakers</label>
                <select
                  value={settings.audioOutput}
                  onChange={(e) => setSettings({ ...settings, audioOutput: e.target.value })}
                  style={{ width: '100%', background: 'rgba(255,255,255,0.1)', border: '1px solid var(--panel-border)', color: 'white', padding: 8, borderRadius: 8 }}
                >
                  <option value="default">Default</option>
                  {devices.audioOutputs.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Speaker ${device.deviceId.slice(0, 5)}`}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={testAudio}
                style={{
                  background: 'var(--primary)',
                  border: 'none',
                  color: 'white',
                  padding: '8px 16px',
                  borderRadius: 8,
                  cursor: 'pointer'
                }}
              >
                Test Audio
              </button>
            </div>

            {/* Video Settings */}
            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Video Settings</h3>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Camera</label>
                <select
                  value={settings.videoDevice}
                  onChange={(e) => setSettings({ ...settings, videoDevice: e.target.value })}
                  style={{ width: '100%', background: 'rgba(255,255,255,0.1)', border: '1px solid var(--panel-border)', color: 'white', padding: 8, borderRadius: 8 }}
                >
                  <option value="default">Default</option>
                  {devices.videoDevices.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Camera ${device.deviceId.slice(0, 5)}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Call Settings */}
            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Call Settings</h3>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Ringtone</label>
                <select
                  value={settings.ringtone}
                  onChange={(e) => setSettings({ ...settings, ringtone: e.target.value })}
                  style={{ width: '100%', background: 'rgba(255,255,255,0.1)', border: '1px solid var(--panel-border)', color: 'white', padding: 8, borderRadius: 8 }}
                >
                  <option value="default">Default</option>
                  <option value="classic">Classic</option>
                  <option value="modern">Modern</option>
                  <option value="gentle">Gentle</option>
                </select>
              </div>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.notifications}
                    onChange={(e) => setSettings({ ...settings, notifications: e.target.checked })}
                    style={{ width: 18, height: 18 }}
                  />
                  <span style={{ fontSize: 14 }}>Enable notifications</span>
                </label>
              </div>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.autoAnswer}
                    onChange={(e) => setSettings({ ...settings, autoAnswer: e.target.checked })}
                    style={{ width: 18, height: 18 }}
                  />
                  <span style={{ fontSize: 14 }}>Auto-answer calls</span>
                </label>
              </div>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.callRecording}
                    onChange={(e) => setSettings({ ...settings, callRecording: e.target.checked })}
                    style={{ width: 18, height: 18 }}
                  />
                  <span style={{ fontSize: 14 }}>Enable call recording</span>
                </label>
              </div>
            </div>

            {/* Appearance */}
            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Appearance</h3>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>Theme</label>
                <select
                  value={settings.theme}
                  onChange={(e) => setSettings({ ...settings, theme: e.target.value })}
                  style={{ width: '100%', background: 'rgba(255,255,255,0.1)', border: '1px solid var(--panel-border)', color: 'white', padding: 8, borderRadius: 8 }}
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                  <option value="auto">Auto</option>
                </select>
              </div>
            </div>

            {/* Account Info */}
            <div>
              <h3 style={{ margin: '0 0 15px', fontSize: 16 }}>Account</h3>

              <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: 16 }}>
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Username</div>
                  <div style={{ fontSize: 16, fontWeight: 'bold' }}>{user.username}</div>
                </div>
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Telly ID</div>
                  <div style={{ fontSize: 16, fontWeight: 'bold' }}>{user.tellyId}</div>
                </div>
                {user.email && (
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Email</div>
                    <div style={{ fontSize: 16, fontWeight: 'bold' }}>{user.email}</div>
                  </div>
                )}
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Account Type</div>
                  <div style={{ fontSize: 16, fontWeight: 'bold' }}>
                    {user.isPremium ? 'Premium' : 'Free'}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                onClick={onClose}
                style={{
                  background: 'transparent',
                  border: '1px solid var(--panel-border)',
                  color: 'white',
                  padding: '8px 16px',
                  borderRadius: 8,
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                onClick={saveSettings}
                style={{
                  background: 'var(--primary)',
                  border: 'none',
                  color: 'white',
                  padding: '8px 16px',
                  borderRadius: 8,
                  cursor: 'pointer'
                }}
              >
                Save Settings
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export { SettingsPanel };
export default SettingsPanel;