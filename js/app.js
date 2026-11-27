/**
 * Live Journey - Controlador Central da Aplicação (App.js)
 * Coordena interface, abas, mapas interativos Leaflet, gráficos e eventos
 */

window.App = {
  activeTab: 'camera',
  map: null,
  routePolyline: null,
  userMarker: null,
  audienceChart: null,
  speedChart: null,
  deferredInstallPrompt: null,

  async init() {
    console.log('[Live Journey] Inicializando App...');

    // Inicializa IndexedDB
    await StorageManager.init();

    // Inicializa Telemetria
    TelemetryManager.init();

    // Carrega configurações salvas no formulário
    this.populateSettingsForm();

    // Configura listeners de Telemetria
    TelemetryManager.addListener((snapshot) => this.onTelemetryUpdate(snapshot));

    // Inicializa Câmera
    const videoEl = document.getElementById('cameraPreview');
    const canvasEl = document.getElementById('cameraOverlayCanvas');
    const pixEl = document.getElementById('cameraPixOverlay');
    if (videoEl) {
      await CameraManager.init(videoEl, canvasEl, pixEl);
      CameraManager.updatePixOverlay();
    }

    // Inicializa Mapa Leaflet na aba Journey
    this.initMap();

    // Inicializa YouTube Manager
    YouTubeManager.init();

    // Inicializa Dashboard Hub
    DashboardHubManager.init();

    // Atualiza Galeria de Vídeos Offline
    this.renderVideoGallery();

    // Inicializa Gráficos (Chart.js)
    this.initCharts();

    // Escuta evento de instalação PWA
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      const installBtn = document.getElementById('installAppBtn');
      if (installBtn) installBtn.style.display = 'inline-flex';
    });

    // Inicia rastreamento real de localização pelo navegador por padrão
    const gpsStarted = TelemetryManager.startTracking();
    if (!gpsStarted) {
      TelemetryManager.startSimulation();
    }

    // Busca clima inicial
    WeatherManager.getWeather(-23.5505, -46.6333).then((w) => this.onWeatherUpdate(w));

    // Verifica parâmetros de URL (ex: ?tab=car ou ?tab=journey)
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get('tab');
    if (tabParam) {
      this.switchTab(tabParam);
    }

    console.log('[Live Journey] App pronto para a estrada!');
  },

  switchTab(tabName) {
    this.activeTab = tabName;
    document.querySelectorAll('.tab-content').forEach((el) => el.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach((el) => el.classList.remove('active'));

    const targetTab = document.getElementById(`tab-${tabName}`);
    const targetNav = document.getElementById(`nav-${tabName}`);

    if (targetTab) targetTab.classList.add('active');
    if (targetNav) targetNav.classList.add('active');

    // Redimensiona mapa quando a aba journey é aberta
    if (tabName === 'journey' && this.map) {
      setTimeout(() => this.map.invalidateSize(), 200);
    }

    // Atualiza gráficos se abrir dashboard
    if (tabName === 'dashboard' && this.audienceChart) {
      setTimeout(() => this.audienceChart.resize(), 200);
    }
  },

  initMap() {
    const mapContainer = document.getElementById('journeyMap');
    if (!mapContainer || typeof L === 'undefined') return;

    // Ponto inicial: São Paulo
    this.map = L.map('journeyMap', {
      zoomControl: false,
      attributionControl: false
    }).setView([-23.5505, -46.6333], 13);

    // Camada OpenStreetMap gratuita (sem necessidade de API Key) com estilo noturno via CSS
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(this.map);

    L.control.zoom({ position: 'bottomright' }).addTo(this.map);

    // Linha de trajeto neon cyan/purple
    this.routePolyline = L.polyline([], {
      color: '#00f2fe',
      weight: 5,
      opacity: 0.85,
      smoothFactor: 1
    }).addTo(this.map);

    // Ícone do veículo com bússola direcional
    const carIcon = L.divIcon({
      className: 'custom-car-marker',
      html: `
        <div class="marker-pulse-ring"></div>
        <div class="marker-car-core" id="mapCarPointer">
          <i class="fas fa-location-arrow"></i>
        </div>
      `,
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });

    this.userMarker = L.marker([-23.5505, -46.6333], { icon: carIcon }).addTo(this.map);
  },

  onTelemetryUpdate(data) {
    const pos = data.pos;
    const trip = data.trip;
    const loc = data.location;
    const settings = StorageManager.getSettings();

    // 1. Atualiza Indicadores Globais no Header
    const headerSpeed = document.getElementById('headerSpeed');
    const headerCity = document.getElementById('headerCity');
    const headerDist = document.getElementById('headerDistance');
    if (headerSpeed) headerSpeed.textContent = `${trip.currentSpeedKmH} km/h`;
    if (headerCity) headerCity.textContent = loc.city ? `${loc.city}, ${loc.state}` : 'Na Rodovia';
    if (headerDist) headerDist.textContent = `${trip.totalDistanceKm} km`;

    // 2. Atualiza Câmera HUD
    const camSpeed = document.getElementById('camSpeedValue');
    const camLoc = document.getElementById('camLocationText');
    const camAlt = document.getElementById('camAltitudeValue');
    if (camSpeed) camSpeed.textContent = trip.currentSpeedKmH;
    if (camLoc) camLoc.textContent = `${loc.city} • ${loc.road || 'Em Trânsito'}`;
    if (camAlt) camAlt.textContent = `${pos.altitude}m`;

    // 3. Atualiza Modo Carro HUD
    const carSpeed = document.getElementById('carBigSpeed');
    const carSpeedBar = document.getElementById('carSpeedBar');
    const carHeading = document.getElementById('carHeadingDeg');
    const carHeadingDir = document.getElementById('carHeadingDir');
    const carCompassArrow = document.getElementById('carCompassArrow');
    const carAlt = document.getElementById('carAltitude');
    const carOdo = document.getElementById('carOdometer');
    const carAvg = document.getElementById('carAvgSpeed');
    const carMax = document.getElementById('carMaxSpeed');
    const carCityRoad = document.getElementById('carCityRoad');
    const carSpeedLimitSign = document.getElementById('carSpeedLimitSign');
    const carSpeedAlertBadge = document.getElementById('carSpeedAlertBadge');

    if (carSpeed) carSpeed.textContent = trip.currentSpeedKmH;
    if (carAlt) carAlt.textContent = `${pos.altitude}m`;
    if (carOdo) carOdo.textContent = `${trip.totalDistanceKm} km`;
    if (carAvg) carAvg.textContent = `${trip.averageSpeedKmH} km/h`;
    if (carMax) carMax.textContent = `${trip.maxSpeedKmH} km/h`;
    if (carCityRoad) carCityRoad.textContent = `${loc.city} • ${loc.road}`;

    // Barra circular de velocidade (0 a 160 km/h)
    if (carSpeedBar) {
      const pct = Math.min(100, (trip.currentSpeedKmH / 160) * 100);
      carSpeedBar.style.width = `${pct}%`;
    }

    // Alerta de Limite de Velocidade
    const speedLimit = settings.speedLimit || 110;
    if (carSpeedLimitSign) carSpeedLimitSign.textContent = speedLimit;
    if (trip.currentSpeedKmH > speedLimit) {
      if (carSpeedAlertBadge) carSpeedAlertBadge.style.display = 'flex';
      if (carSpeed) carSpeed.classList.add('speed-warning');
    } else {
      if (carSpeedAlertBadge) carSpeedAlertBadge.style.display = 'none';
      if (carSpeed) carSpeed.classList.remove('speed-warning');
    }

    // Bússola e Heading
    if (carHeading) carHeading.textContent = `${pos.heading}°`;
    if (carHeadingDir) carHeadingDir.textContent = this.degreesToCompass(pos.heading);
    if (carCompassArrow) carCompassArrow.style.transform = `rotate(${pos.heading}deg)`;

    // 4. Atualiza Mapa Leaflet
    if (this.map && this.userMarker) {
      const newLatLng = [pos.lat, pos.lng];
      this.userMarker.setLatLng(newLatLng);

      const pointer = document.getElementById('mapCarPointer');
      if (pointer) {
        pointer.style.transform = `rotate(${pos.heading - 45}deg)`;
      }

      if (this.routePolyline) {
        this.routePolyline.addLatLng(newLatLng);
      }

      // Auto-centraliza se a aba estiver aberta
      if (this.activeTab === 'journey') {
        this.map.panTo(newLatLng, { animate: true, duration: 0.5 });
      }
    }

    // 5. Atualiza Estatísticas da Jornada
    const jDist = document.getElementById('journeyDistance');
    const jAvg = document.getElementById('journeyAvgSpeed');
    const jMax = document.getElementById('journeyMaxSpeed');
    const jCities = document.getElementById('journeyCitiesCount');
    const jCitiesList = document.getElementById('journeyCitiesList');

    if (jDist) jDist.textContent = `${trip.totalDistanceKm} km`;
    if (jAvg) jAvg.textContent = `${trip.averageSpeedKmH} km/h`;
    if (jMax) jMax.textContent = `${trip.maxSpeedKmH} km/h`;
    if (jCities) jCities.textContent = trip.citiesVisited.length;
    if (jCitiesList) {
      jCitiesList.innerHTML = trip.citiesVisited.map((c) => `<span class="city-pill">📍 ${c}</span>`).join(' ');
    }

    // 6. Atualiza gráfico de telemetria
    if (this.speedChart) {
      this.speedChart.data.labels.push(new Date().toLocaleTimeString('pt-BR', { second: '2-digit' }));
      this.speedChart.data.datasets[0].data.push(trip.currentSpeedKmH);
      if (this.speedChart.data.labels.length > 15) {
        this.speedChart.data.labels.shift();
        this.speedChart.data.datasets[0].data.shift();
      }
      this.speedChart.update('none');
    }
  },

  onWeatherUpdate(w) {
    const wIcon = document.getElementById('headerWeatherIcon');
    const wTemp = document.getElementById('headerWeatherTemp');
    const camWeather = document.getElementById('camWeatherBadge');

    if (wIcon) wIcon.textContent = w.conditionIcon;
    if (wTemp) wTemp.textContent = `${w.temperature}°C`;
    if (camWeather) camWeather.innerHTML = `${w.conditionIcon} ${w.temperature}°C`;

    const carTemp = document.getElementById('carWeatherTemp');
    const carCond = document.getElementById('carWeatherDesc');
    if (carTemp) carTemp.textContent = `${w.temperature}°C`;
    if (carCond) carCond.textContent = `${w.conditionIcon} ${w.conditionText}`;
  },

  degreesToCompass(deg) {
    const val = Math.floor((deg / 22.5) + 0.5);
    const arr = ['N', 'NNE', 'NE', 'ENE', 'L', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
    return arr[val % 16];
  },

  initCharts() {
    if (typeof Chart === 'undefined') return;

    // Gráfico de Audiência no Dashboard
    const ctxAudience = document.getElementById('audienceChartCanvas');
    if (ctxAudience) {
      this.audienceChart = new Chart(ctxAudience, {
        type: 'line',
        data: {
          labels: ['14:00', '14:05', '14:10', '14:15', '14:20', '14:25', '14:30', '14:35', '14:40'],
          datasets: [
            {
              label: 'Espectadores Simultâneos',
              data: YouTubeManager.audienceHistory,
              borderColor: '#ff0055',
              backgroundColor: 'rgba(255, 0, 85, 0.15)',
              borderWidth: 3,
              fill: true,
              tension: 0.4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
            y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } }
          }
        }
      });
    }

    // Gráfico de Velocidade na aba Journey
    const ctxSpeed = document.getElementById('speedTelemetryChart');
    if (ctxSpeed) {
      this.speedChart = new Chart(ctxSpeed, {
        type: 'line',
        data: {
          labels: ['0', '1', '2', '3', '4', '5'],
          datasets: [
            {
              label: 'Velocidade (km/h)',
              data: [0, 45, 60, 75, 80, 70],
              borderColor: '#00f2fe',
              backgroundColor: 'rgba(0, 242, 254, 0.12)',
              borderWidth: 2,
              fill: true,
              tension: 0.3
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { display: false },
            y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } }
          }
        }
      });
    }
  },

  toggleSimulationMode() {
    const btn = document.getElementById('toggleSimBtn');
    if (TelemetryManager.isSimulating) {
      TelemetryManager.stopSimulation();
      TelemetryManager.startTracking();
      if (btn) btn.innerHTML = '<i class="fas fa-satellite-dish"></i> GPS Real Ativo';
    } else {
      TelemetryManager.stopTracking();
      TelemetryManager.startSimulation();
      if (btn) btn.innerHTML = '<i class="fas fa-route"></i> Simulação Ativa';
    }
  },

  async addQuickWaypoint() {
    const pos = TelemetryManager.currentPosition;
    const loc = TelemetryManager.locationDetails;
    const title = prompt('Nome do ponto de parada na estrada:', `Parada em ${loc.city}`);
    if (title) {
      const wp = await StorageManager.saveWaypoint({
        title,
        lat: pos.lat,
        lng: pos.lng,
        city: loc.city,
        speed: pos.speedKmH,
        altitude: pos.altitude
      });
      alert(`✅ Ponto de interesse "${title}" salvo com sucesso no histórico da viagem!`);
    }
  },

  toggleHudMirror() {
    const hudContainer = document.getElementById('carHudContainer');
    if (hudContainer) {
      hudContainer.classList.toggle('mirrored');
    }
  },

  async renderVideoGallery() {
    const container = document.getElementById('videoGalleryContainer');
    if (!container) return;

    const videos = await StorageManager.getVideos();
    if (videos.length === 0) {
      container.innerHTML = `
        <div class="empty-state glass-panel">
          <i class="fas fa-video-slash"></i>
          <p>Nenhum vídeo gravado ainda.</p>
          <span>Use o botão "Gravar Offline" na aba Câmera durante a viagem para gravar com total segurança.</span>
        </div>
      `;
      return;
    }

    container.innerHTML = videos
      .map((vid) => {
        const sizeMb = (vid.size / (1024 * 1024)).toFixed(1);
        const mins = Math.floor(vid.duration / 60);
        const secs = vid.duration % 60;
        const durStr = `${mins}m ${secs}s`;
        const city = vid.telemetry?.location?.city || 'Viagem';

        return `
          <div class="video-card glass-panel animate-fade">
            <div class="video-card-header">
              <div>
                <h4>📍 ${city}</h4>
                <span class="video-date">${vid.dateStr}</span>
              </div>
              <span class="video-badge">GRAVADO OFFLINE</span>
            </div>
            <div class="video-card-meta">
              <span>⏱️ Duração: <strong>${durStr}</strong></span>
              <span>💾 Tamanho: <strong>${sizeMb} MB</strong></span>
            </div>
            <div class="video-card-actions">
              <button class="btn-action primary" onclick="App.playVideo('${vid.id}')">
                <i class="fas fa-play"></i> Reproduzir
              </button>
              <button class="btn-action secondary" onclick="App.downloadVideo('${vid.id}')">
                <i class="fas fa-download"></i> Baixar Vídeo
              </button>
              <button class="btn-icon delete-btn" onclick="App.deleteVideo('${vid.id}')" title="Excluir">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  },

  async playVideo(id) {
    const videos = await StorageManager.getVideos();
    const target = videos.find((v) => v.id === id);
    if (!target) return;

    const modal = document.getElementById('videoPlayerModal');
    const player = document.getElementById('modalVideoPlayer');
    if (modal && player) {
      player.src = URL.createObjectURL(target.blob);
      modal.classList.add('active');
      player.play();
    }
  },

  closeVideoModal() {
    const modal = document.getElementById('videoPlayerModal');
    const player = document.getElementById('modalVideoPlayer');
    if (player) {
      player.pause();
      player.src = '';
    }
    if (modal) modal.classList.remove('active');
  },

  async downloadVideo(id) {
    const videos = await StorageManager.getVideos();
    const target = videos.find((v) => v.id === id);
    if (!target) return;

    const a = document.createElement('a');
    a.href = URL.createObjectURL(target.blob);
    a.download = `LiveJourney_${target.id}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  },

  async deleteVideo(id) {
    if (confirm('Tem certeza que deseja apagar esta gravação?')) {
      await StorageManager.deleteVideo(id);
      this.renderVideoGallery();
    }
  },

  populateSettingsForm() {
    const s = StorageManager.getSettings();
    const pixKeyInput = document.getElementById('settingPixKey');
    const pixNameInput = document.getElementById('settingPixName');
    const pixCityInput = document.getElementById('settingPixCity');
    const pixAmountInput = document.getElementById('settingPixAmount');
    const pixShowCheck = document.getElementById('settingPixShow');
    const pixPosSelect = document.getElementById('settingPixPosition');
    const speedLimitInput = document.getElementById('settingSpeedLimit');
    const originInput = document.getElementById('settingOriginCity');
    const destInput = document.getElementById('settingDestCity');

    if (pixKeyInput) pixKeyInput.value = s.pixKey || '';
    if (pixNameInput) pixNameInput.value = s.pixName || '';
    if (pixCityInput) pixCityInput.value = s.pixCity || '';
    if (pixAmountInput) pixAmountInput.value = s.pixAmount || '';
    if (pixShowCheck) pixShowCheck.checked = !!s.pixShowOnVideo;
    if (pixPosSelect) pixPosSelect.value = s.pixPosition || 'top-right';
    if (speedLimitInput) speedLimitInput.value = s.speedLimit || 110;
    if (originInput) originInput.value = s.originCity || '';
    if (destInput) destInput.value = s.destinationCity || '';

    this.updateObsLink();
  },

  saveSettingsFromForm() {
    const newSettings = {
      pixKey: document.getElementById('settingPixKey')?.value.trim() || '',
      pixName: document.getElementById('settingPixName')?.value.trim() || '',
      pixCity: document.getElementById('settingPixCity')?.value.trim() || '',
      pixAmount: document.getElementById('settingPixAmount')?.value.trim() || '',
      pixShowOnVideo: document.getElementById('settingPixShow')?.checked ?? true,
      pixPosition: document.getElementById('settingPixPosition')?.value || 'top-right',
      speedLimit: parseInt(document.getElementById('settingSpeedLimit')?.value || '110', 10),
      originCity: document.getElementById('settingOriginCity')?.value.trim() || '',
      destinationCity: document.getElementById('settingDestCity')?.value.trim() || ''
    };

    StorageManager.saveSettings(newSettings);
    CameraManager.updatePixOverlay();
    alert('✅ Configurações salvas e aplicadas em tempo real em todas as telas e overlays!');
  },

  updateObsLink() {
    const linkEl = document.getElementById('obsBrowserSourceUrl');
    if (linkEl) {
      const origin = window.location.origin + window.location.pathname.replace('index.html', '');
      linkEl.value = `${origin}overlay.html`;
    }
  },

  copyObsLink() {
    const linkEl = document.getElementById('obsBrowserSourceUrl');
    if (linkEl) {
      linkEl.select();
      navigator.clipboard.writeText(linkEl.value);
      alert('📋 Link do Overlay copiado! Cole no OBS Studio ou PRISM Live Studio como "Fonte de Navegador" (Browser Source).');
    }
  },

  copyPixPayload() {
    const s = StorageManager.getSettings();
    const payload = PixManager.generatePayload({
      key: s.pixKey,
      name: s.pixName,
      city: s.pixCity,
      amount: s.pixAmount ? parseFloat(s.pixAmount) : null
    });
    navigator.clipboard.writeText(payload);
    alert('📋 Código Pix Copia e Cola copiado com sucesso!');
  },

  triggerInstallApp() {
    if (this.deferredInstallPrompt) {
      this.deferredInstallPrompt.prompt();
      this.deferredInstallPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('Usuário aceitou a instalação do Live Journey');
        }
        this.deferredInstallPrompt = null;
      });
    } else {
      alert('Para instalar no seu celular ou PC:\n\n• No Android (Chrome): Toque nos 3 pontinhos e escolha "Instalar aplicativo" ou "Adicionar à tela inicial".\n• No iPhone (Safari): Toque no ícone Compartilhar e selecione "Adicionar à Tela de Início".\n• No Computador: Clique no ícone de instalar na barra de endereços.');
    }
  }
};

window.onVideoRecorded = (videoItem) => {
  App.renderVideoGallery();
  alert(`🎥 Gravação salva com sucesso na galeria do app! Duração: ${videoItem.duration}s (${(videoItem.size / 1024 / 1024).toFixed(1)} MB).`);
};

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(
      (reg) => console.log('[Live Journey] Service Worker registrado:', reg.scope),
      (err) => console.warn('[Live Journey] Falha ao registrar SW:', err)
    );
  });
}

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
