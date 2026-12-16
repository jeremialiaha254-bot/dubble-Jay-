interface ChannelNodeGraph {
  gain: GainNode;
  analyser: AnalyserNode;
  source?: AudioNode;
  cleanup?: () => void;
  dataArray: Uint8Array<ArrayBuffer>;
  freqArray: Uint8Array<ArrayBuffer>;
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private masterDataArray: Uint8Array<ArrayBuffer> | null = null;
  private masterFreqArray: Uint8Array<ArrayBuffer> | null = null;
  private destination: MediaStreamAudioDestinationNode | null = null;
  private channels = new Map<string, ChannelNodeGraph>();
  private desiredLevels = new Map<string, { volume: number; effectiveMuted: boolean }>();
  private mediaElementSources = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();
  private monitorEnabled = false;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterAnalyser = this.ctx.createAnalyser();
      this.masterAnalyser.fftSize = 256;
      this.masterAnalyser.smoothingTimeConstant = 0.72;
      this.masterDataArray = new Uint8Array(
        new ArrayBuffer(this.masterAnalyser.frequencyBinCount)
      );
      this.masterFreqArray = new Uint8Array(
        new ArrayBuffer(this.masterAnalyser.frequencyBinCount)
      );
      this.destination = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.masterAnalyser);
      this.masterGain.connect(this.destination);
      if (this.monitorEnabled) {
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public resume() {
    this.ensureContext();
  }

  public setMonitorOutput(enabled: boolean) {
    this.monitorEnabled = enabled;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    try {
      this.masterGain.disconnect(ctx.destination);
    } catch {
      // ignore if not connected
    }
    if (enabled) {
      this.masterGain.connect(ctx.destination);
    }
  }

  public getMixedAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.destination?.stream || null;
  }

  private ensureChannelGraph(channelId: string): ChannelNodeGraph {
    const ctx = this.ensureContext();
    let graph = this.channels.get(channelId);
    if (!graph) {
      const gain = ctx.createGain();
      const desired = this.desiredLevels.get(channelId);
      if (desired) {
        gain.gain.value = desired.effectiveMuted
          ? 0
          : Math.max(0, Math.min(1.5, desired.volume));
      }
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      gain.connect(analyser);
      if (this.masterGain) {
        analyser.connect(this.masterGain);
      }
      graph = {
        gain,
        analyser,
        dataArray: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
        freqArray: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
      };
      this.channels.set(channelId, graph);
    }
    return graph;
  }

  public attachMediaStream(channelId: string, stream: MediaStream) {
    const ctx = this.ensureContext();
    const graph = this.ensureChannelGraph(channelId);
    if (graph.cleanup) {
      graph.cleanup();
    }
    if (stream.getAudioTracks().length === 0) return;

    const source = ctx.createMediaStreamSource(stream);
    source.connect(graph.gain);
    graph.source = source;
    graph.cleanup = () => {
      try {
        source.disconnect();
      } catch {
        // ignore
      }
    };
  }

  public attachMediaElement(channelId: string, element: HTMLMediaElement): boolean {
    const ctx = this.ensureContext();
    const graph = this.ensureChannelGraph(channelId);
    try {
      let source = this.mediaElementSources.get(element);
      if (!source) {
        source = ctx.createMediaElementSource(element);
        this.mediaElementSources.set(element, source);
      }
      try {
        source.disconnect();
      } catch {
        // ignore
      }
      source.connect(graph.gain);
      graph.source = source;
      graph.cleanup = () => {
        try {
          source?.disconnect(graph.gain);
        } catch {
          // ignore
        }
      };
      return true;
    } catch {
      return false;
    }
  }

  public startAmbientPad(channelId: string) {
    const ctx = this.ensureContext();
    const graph = this.ensureChannelGraph(channelId);
    if (graph.cleanup) {
      graph.cleanup();
    }

    // Soft warm studio chord pad (C3 + G3 + D4 filtered)
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.12;

    const freqs = [130.81, 196.0, 293.66];
    const oscs = freqs.map((f) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      osc.connect(filter);
      osc.start();
      return osc;
    });

    filter.connect(padGain);
    padGain.connect(graph.gain);

    graph.source = padGain;
    graph.cleanup = () => {
      oscs.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // ignore
        }
      });
      try {
        filter.disconnect();
        padGain.disconnect();
      } catch {
        // ignore
      }
    };
  }

  public detachChannel(channelId: string) {
    const graph = this.channels.get(channelId);
    if (!graph) return;
    if (graph.cleanup) {
      graph.cleanup();
      graph.cleanup = undefined;
    }
    graph.source = undefined;
  }

  public updateChannelLevel(channelId: string, volume: number, effectiveMuted: boolean) {
    this.desiredLevels.set(channelId, { volume, effectiveMuted });
    const graph = this.channels.get(channelId);
    if (!graph || !this.ctx) return;
    const target = effectiveMuted ? 0 : Math.max(0, Math.min(1.5, volume));
    graph.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  public getChannelMeter(channelId: string): { peak: number; db: number } {
    const graph = this.channels.get(channelId);
    if (!graph || !graph.source) {
      return { peak: 0, db: -60 };
    }
    graph.analyser.getByteTimeDomainData(graph.dataArray);
    let maxDev = 0;
    for (let i = 0; i < graph.dataArray.length; i++) {
      const dev = Math.abs(graph.dataArray[i] - 128) / 128;
      if (dev > maxDev) maxDev = dev;
    }
    const db = maxDev > 0.0008 ? Math.max(-60, Math.min(0, 20 * Math.log10(maxDev))) : -60;
    const normalized = Math.max(0, Math.min(1, (db + 60) / 60));
    return { peak: normalized, db: Math.round(db) };
  }

  public getMasterMeter(): { peak: number; db: number } {
    if (!this.masterAnalyser || !this.masterDataArray) {
      return { peak: 0, db: -60 };
    }
    this.masterAnalyser.getByteTimeDomainData(this.masterDataArray);
    let maxDev = 0;
    for (let i = 0; i < this.masterDataArray.length; i++) {
      const dev = Math.abs(this.masterDataArray[i] - 128) / 128;
      if (dev > maxDev) maxDev = dev;
    }
    const db = maxDev > 0.0008 ? Math.max(-60, Math.min(0, 20 * Math.log10(maxDev))) : -60;
    const normalized = Math.max(0, Math.min(1, (db + 60) / 60));
    return { peak: normalized, db: Math.round(db) };
  }

  public getSpectrumData(channelId?: string): Uint8Array | null {
    if (channelId && channelId !== 'master') {
      const graph = this.channels.get(channelId);
      if (!graph || !graph.source) return null;
      graph.analyser.getByteFrequencyData(graph.freqArray);
      return graph.freqArray;
    }
    if (!this.masterAnalyser || !this.masterFreqArray) return null;
    this.masterAnalyser.getByteFrequencyData(this.masterFreqArray);
    return this.masterFreqArray;
  }

  public dispose() {
    this.channels.forEach((g) => g.cleanup?.());
    this.channels.clear();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
