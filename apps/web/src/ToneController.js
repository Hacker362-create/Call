// Procedurally synthesizes classic telecom tones using the browser's native AudioContext
export class ToneService {
    constructor() {
        this.ctx = null;
        this.osc1 = null;
        this.osc2 = null;
        this.gain = null;
        this.intervalId = null;
    }

    _getContext() {
        if (!this.ctx || this.ctx.state === 'closed') {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        return this.ctx;
    }

    _setupNodes(freq1, freq2) {
        const ctx = this._getContext();
        if (ctx.state === 'suspended') ctx.resume();

        this.osc1 = ctx.createOscillator();
        this.osc1.type = 'sine';
        this.osc1.frequency.value = freq1;

        this.osc2 = ctx.createOscillator();
        this.osc2.type = 'sine';
        this.osc2.frequency.value = freq2;

        this.gain = ctx.createGain();
        this.osc1.connect(this.gain);
        this.osc2.connect(this.gain);
        this.gain.connect(ctx.destination);

        this.osc1.start();
        this.osc2.start();
    }

    // European CCITT/African telecom ringback standard (400Hz + 450Hz, 1s on, 2s off)
    playRingback() {
        this.stop();
        this._setupNodes(400, 450);
        this.gain.gain.value = 0.5; // ON

        let isOn = true;
        this.intervalId = setInterval(() => {
            isOn = !isOn;
            if (this.gain) {
                this.gain.gain.setTargetAtTime(isOn ? 0.5 : 0, this._getContext().currentTime, 0.05);
            }
        }, 1500); // Consistent 1.5s toggle for ring/silence
    }

    // American/Universal busy tone (480Hz + 620Hz, 0.5s on, 0.5s off)
    playBusyTone() {
        this.stop();
        this._setupNodes(480, 620);
        let isOn = true;
        this.intervalId = setInterval(() => {
            isOn = !isOn;
            if (this.gain) this.gain.gain.setTargetAtTime(isOn ? 0.5 : 0, this._getContext().currentTime, 0.02);
        }, 500);

        // Auto terminate busy tone after 3 seconds
        setTimeout(() => this.stop(), 3000);
    }

    // Incoming call ringer standard (typically ~400Hz mixed with 25Hz modulation, simulating physical bell)
    playRinging() {
        this.stop();
        this._setupNodes(400, 425);
        this.gain.gain.value = 0;

        let cycle = 0;
        this.intervalId = setInterval(() => {
            // 0.4s on, 0.2s off, 0.4s on, 2s off
            if (this.gain) {
                if (cycle === 0 || cycle === 2) this.gain.gain.setTargetAtTime(0.7, this._getContext().currentTime, 0.05);
                else this.gain.gain.setTargetAtTime(0, this._getContext().currentTime, 0.05);
            }
            cycle = (cycle + 1) % 15;
        }, 200);
    }

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }

        // Safely ramp down gain before disconnecting
        try {
            if (this.gain && this.ctx && this.ctx.state !== 'closed') {
                this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
            }
        } catch (_) { /* ignore */ }

        setTimeout(() => {
            try { if (this.osc1) { this.osc1.stop(); this.osc1.disconnect(); } } catch (_) { /* already stopped */ }
            try { if (this.osc2) { this.osc2.stop(); this.osc2.disconnect(); } } catch (_) { /* already stopped */ }
            try { if (this.gain) this.gain.disconnect(); } catch (_) { /* ignore */ }
            this.osc1 = null;
            this.osc2 = null;
            this.gain = null;
        }, 100);
    }
}
