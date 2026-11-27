/**
 * Live Journey - Módulo de Câmera, Gravação Offline e Overlay PIX
 * Permite transmissão ao vivo, gravação local de segurança com telemetria e QR Code Pix dinâmico
 */

const CameraManager = {
  videoStream: null,
  mediaRecorder: null,
  recordedChunks: [],
  isRecording: false,
  isPaused: false,
  recordStartTime: 0,
  recordTimerInterval: null,
  currentFacingMode: 'environment', // 'environment' (estrada/veículo) ou 'user' (selfie/piloto)
  audioMuted: false,

  videoElement: null,
  canvasOverlay: null,
  pixOverlayContainer: null,
  externalStreamActive: false,
  selectedDeviceId: null,

  async init(videoEl, canvasEl, pixContainerEl) {
    this.videoElement = videoEl;
    this.canvasOverlay = canvasEl;
    this.pixOverlayContainer = pixContainerEl;
    await this.populateCameraDevices();
    await this.startCamera();
  },

  async populateCameraDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter((d) => d.kind === 'videoinput');
      const selectEl = document.getElementById('cameraDeviceSelect');
      if (selectEl && videoDevices.length > 0) {
        selectEl.innerHTML = videoDevices
          .map((d, idx) => `<option value="${d.deviceId}">${d.label || 'Câmera ' + (idx + 1)}</option>`)
          .join('');
      }
    } catch (e) {
      console.warn('[Live Journey Câmera] Erro ao listar câmeras:', e);
    }
  },

  async switchToDevice(deviceId) {
    this.selectedDeviceId = deviceId;
    this.stopExternalStream();
    return this.startCamera(null, deviceId);
  },

  useExternalDdpaiStream(url) {
    if (!url) return;
    this.externalStreamActive = true;
    if (this.videoStream) {
      this.videoStream.getTracks().forEach((t) => t.stop());
    }

    const imgEl = document.getElementById('ddpaiMjpegPreview');
    if (this.videoElement) this.videoElement.style.display = 'none';

    if (url.toLowerCase().includes('.mp4') || url.toLowerCase().includes('.m3u8')) {
      if (imgEl) imgEl.style.display = 'none';
      if (this.videoElement) {
        this.videoElement.style.display = 'block';
        this.videoElement.srcObject = null;
        this.videoElement.src = url;
        this.videoElement.play().catch((e) => console.warn('Erro ao reproduzir stream DDPAI:', e));
      }
    } else {
      if (imgEl) {
        imgEl.style.display = 'block';
        imgEl.src = url;
      }
    }
    console.log('[Live Journey] Conectado ao stream externo DDPAI:', url);
  },

  stopExternalStream() {
    this.externalStreamActive = false;
    const imgEl = document.getElementById('ddpaiMjpegPreview');
    if (imgEl) {
      imgEl.style.display = 'none';
      imgEl.src = '';
    }
    if (this.videoElement) {
      this.videoElement.style.display = 'block';
      this.videoElement.src = '';
    }
  },

  async startCamera(facingMode = null, deviceId = null) {
    if (facingMode) this.currentFacingMode = facingMode;

    if (this.videoStream) {
      this.videoStream.getTracks().forEach((track) => track.stop());
    }

    try {
      const videoConstraints = deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
        : {
            facingMode: { ideal: this.currentFacingMode },
            width: { ideal: 1920, min: 1280 },
            height: { ideal: 1080, min: 720 },
            frameRate: { ideal: 30 }
          };

      const constraints = {
        video: videoConstraints,
        audio: true
      };

      this.videoStream = await navigator.mediaDevices.getUserMedia(constraints);
      if (this.videoElement) {
        this.videoElement.srcObject = this.videoStream;
        this.videoElement.play().catch((e) => console.log('Autoplay com interação necessária:', e));
      }

      console.log(`[Live Journey Câmera] Ativa no modo: ${this.currentFacingMode}`);
      return true;
    } catch (err) {
      console.warn('[Live Journey Câmera] Não foi possível acessar a câmera real ou permissão pendente:', err.message);
      // Cria stream simulada com canvas para funcionamento ininterrupto mesmo sem webcam física
      this.createFallbackSimulatedStream();
      return false;
    }
  },

  toggleCameraFlip() {
    this.currentFacingMode = this.currentFacingMode === 'environment' ? 'user' : 'environment';
    return this.startCamera(this.currentFacingMode);
  },

  toggleAudio() {
    if (!this.videoStream) return false;
    const audioTracks = this.videoStream.getAudioTracks();
    if (audioTracks.length > 0) {
      this.audioMuted = !this.audioMuted;
      audioTracks.forEach((t) => (t.enabled = !this.audioMuted));
      return !this.audioMuted;
    }
    return false;
  },

  // GRAVAÇÃO DE VÍDEO OFFLINE (Garante que se perder o 4G/5G a gravação fica salva no aparelho)
  startRecording() {
    if (!this.videoStream) {
      alert('Inicie a câmera antes de gravar.');
      return false;
    }

    this.recordedChunks = [];
    const mimeTypes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4'
    ];

    let selectedMime = '';
    for (const type of mimeTypes) {
      if (MediaRecorder.isTypeSupported(type)) {
        selectedMime = type;
        break;
      }
    }

    try {
      this.mediaRecorder = new MediaRecorder(this.videoStream, {
        mimeType: selectedMime || undefined,
        videoBitsPerSecond: 3500000 // 3.5 Mbps Full HD
      });
    } catch (e) {
      console.warn('Fallback para MediaRecorder padrão:', e);
      this.mediaRecorder = new MediaRecorder(this.videoStream);
    }

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };

    this.mediaRecorder.onstop = async () => {
      clearInterval(this.recordTimerInterval);
      const blob = new Blob(this.recordedChunks, { type: selectedMime || 'video/webm' });
      const durationSeconds = Math.floor((Date.now() - this.recordStartTime) / 1000);

      // Salva no banco de dados local IndexedDB
      const videoRecord = await StorageManager.saveVideo({
        blob,
        duration: durationSeconds,
        telemetry: TelemetryManager.getSnapshot()
      });

      console.log('[Live Journey Gravador] Vídeo salvo com sucesso:', videoRecord.id);
      if (window.onVideoRecorded) {
        window.onVideoRecorded(videoRecord);
      }
    };

    this.mediaRecorder.start(1000); // Fatias de 1 segundo
    this.isRecording = true;
    this.isPaused = false;
    this.recordStartTime = Date.now();

    this.startRecordTimer();
    return true;
  },

  pauseRecording() {
    if (this.mediaRecorder && this.isRecording) {
      if (!this.isPaused) {
        this.mediaRecorder.pause();
        this.isPaused = true;
      } else {
        this.mediaRecorder.resume();
        this.isPaused = false;
      }
      return this.isPaused;
    }
    return false;
  },

  stopRecording() {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.isRecording = false;
      this.isPaused = false;
      clearInterval(this.recordTimerInterval);
      return true;
    }
    return false;
  },

  startRecordTimer() {
    clearInterval(this.recordTimerInterval);
    const timerEl = document.getElementById('recordTimer');
    this.recordTimerInterval = setInterval(() => {
      if (this.isRecording && !this.isPaused && timerEl) {
        const elapsed = Math.floor((Date.now() - this.recordStartTime) / 1000);
        const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
        const secs = String(elapsed % 60).padStart(2, '0');
        timerEl.textContent = `${mins}:${secs}`;
      }
    }, 1000);
  },

  // Fallback com animação de estrada cyberpunk caso o dispositivo não tenha câmera acessível
  createFallbackSimulatedStream() {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');

    let offset = 0;
    const drawMockRoad = () => {
      ctx.fillStyle = '#060a17';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Céu gradiente noturno
      const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.55);
      skyGrad.addColorStop(0, '#040711');
      skyGrad.addColorStop(1, '#131b2e');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height * 0.55);

      // Montanhas ao fundo
      ctx.fillStyle = '#0a1020';
      ctx.beginPath();
      ctx.moveTo(0, canvas.height * 0.55);
      for (let x = 0; x <= canvas.width; x += 80) {
        ctx.lineTo(x, canvas.height * 0.55 - Math.sin(x * 0.01) * 60 - 20);
      }
      ctx.lineTo(canvas.width, canvas.height * 0.55);
      ctx.fill();

      // Asfalto
      const roadGrad = ctx.createLinearGradient(0, canvas.height * 0.55, 0, canvas.height);
      roadGrad.addColorStop(0, '#10141f');
      roadGrad.addColorStop(1, '#080b12');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(canvas.width * 0.45, canvas.height * 0.55);
      ctx.lineTo(canvas.width * 0.55, canvas.height * 0.55);
      ctx.lineTo(canvas.width * 0.95, canvas.height);
      ctx.lineTo(canvas.width * 0.05, canvas.height);
      ctx.closePath();
      ctx.fill();

      // Faixas centrais em movimento
      ctx.strokeStyle = '#00f2fe';
      ctx.lineWidth = 6;
      ctx.setLineDash([40, 30]);
      ctx.lineDashOffset = -offset;
      ctx.beginPath();
      ctx.moveTo(canvas.width * 0.5, canvas.height * 0.55);
      ctx.lineTo(canvas.width * 0.5, canvas.height);
      ctx.stroke();

      offset = (offset + 4) % 70;
      requestAnimationFrame(drawMockRoad);
    };
    drawMockRoad();

    this.videoStream = canvas.captureStream(30);
    if (this.videoElement) {
      this.videoElement.srcObject = this.videoStream;
      this.videoElement.play().catch(() => {});
    }
  },

  // Atualiza QR Code do PIX na tela
  updatePixOverlay() {
    const settings = StorageManager.getSettings();
    const qrCanvas = document.getElementById('cameraPixCanvas');
    const pixWrapper = document.getElementById('cameraPixOverlay');
    const pixKeyText = document.getElementById('cameraPixKeyText');

    if (!qrCanvas || !pixWrapper) return;

    if (!settings.pixShowOnVideo || !settings.pixKey) {
      pixWrapper.style.display = 'none';
      return;
    }

    pixWrapper.style.display = 'flex';
    pixWrapper.className = `pix-hud-overlay pos-${settings.pixPosition || 'top-right'}`;

    const payload = PixManager.generatePayload({
      key: settings.pixKey,
      name: settings.pixName,
      city: settings.pixCity,
      amount: settings.pixAmount ? parseFloat(settings.pixAmount) : null,
      description: 'Apoio Live Journey'
    });

    PixManager.renderToCanvas(qrCanvas, payload, { size: 140, darkColor: '#000000', lightColor: '#ffffff' });

    if (pixKeyText) {
      pixKeyText.textContent = settings.pixKey;
    }
  }
};

window.CameraManager = CameraManager;
