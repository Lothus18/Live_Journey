/**
 * Live Journey - Módulo Dashboard Hub
 * Permite selecionar dashboards pré-configurados ou adicionar painéis externos (URLs, IFrames, JSON)
 */

const DashboardHubManager = {
  // Dashboards prontos de alta tecnologia
  presets: [
    {
      id: 'cockpit',
      title: 'Cockpit Automotivo HUD',
      icon: '🚗',
      description: 'Velocímetro digital em grande formato, bússola de estrada, altímetro e odômetro parcial.',
      type: 'internal',
      component: 'car-hud'
    },
    {
      id: 'weather-station',
      title: 'Estação Meteorológica Nomad',
      icon: '🌦️',
      description: 'Temperatura, sensação térmica, umidade, vento, chance de chuva e alertas da serra.',
      type: 'internal',
      component: 'weather-detail'
    },
    {
      id: 'stream-pro',
      title: 'Painel Streamer Pro YouTube',
      icon: '📊',
      description: 'Espectadores em tempo real, chat dinâmico, monitor de bitrate e doações via Pix.',
      type: 'internal',
      component: 'youtube-analytics'
    },
    {
      id: 'windy-radar',
      title: 'Radar de Vento e Chuva (Windy)',
      icon: '🌀',
      description: 'Mapa de satélite ao vivo com radar meteorológico da região em tempo real.',
      type: 'iframe',
      url: 'https://embed.windy.com/embed2.html?lat=-23.55&lon=-46.63&detailLat=-23.55&detailLon=-46.63&width=650&height=450&zoom=8&level=surface&overlay=radar&product=radar&menu=&message=&marker=&calendar=now&pressure=&type=map&location=coordinates&detail=&metricWind=km%2Fh&metricTemp=%C2%B0C&radarRange=-1'
    },
    {
      id: 'flightradar',
      title: 'Tráfego Aéreo & Fronteiras',
      icon: '✈️',
      description: 'Acompanhamento do tráfego aéreo na rota da viagem.',
      type: 'iframe',
      url: 'https://www.flightradar24.com/simple_index.php?lat=-23.55&lon=-46.63&z=8'
    }
  ],

  customDashboards: [],

  init() {
    this.loadCustomDashboards();
    this.renderHubList();
  },

  loadCustomDashboards() {
    try {
      const saved = localStorage.getItem('lj_custom_dashboards');
      if (saved) {
        this.customDashboards = JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Erro ao carregar dashboards customizados:', e);
    }
  },

  saveCustomDashboards() {
    try {
      localStorage.setItem('lj_custom_dashboards', JSON.stringify(this.customDashboards));
    } catch (e) {
      console.error('Erro ao salvar dashboards customizados:', e);
    }
  },

  addDashboardFromUrl(title, url, description = '') {
    if (!url) return false;
    
    // Higienização básica de segurança
    try {
      const parsedUrl = new URL(url);
      const newDash = {
        id: 'dash_' + Date.now(),
        title: title || parsedUrl.hostname,
        icon: '🌐',
        description: description || `Painel externo incorporado de ${parsedUrl.hostname}`,
        type: 'iframe',
        url: parsedUrl.toString()
      };

      this.customDashboards.push(newDash);
      this.saveCustomDashboards();
      this.renderHubList();
      return newDash;
    } catch (e) {
      alert('URL inválida. Verifique se o link começa com https://');
      return false;
    }
  },

  importFromJson(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (Array.isArray(parsed)) {
        this.customDashboards.push(...parsed);
      } else if (parsed.title && (parsed.url || parsed.widgets)) {
        this.customDashboards.push({
          id: 'dash_' + Date.now(),
          title: parsed.title,
          icon: parsed.icon || '📊',
          description: parsed.description || 'Dashboard importado via JSON',
          type: parsed.url ? 'iframe' : 'json_widgets',
          url: parsed.url,
          widgets: parsed.widgets
        });
      }
      this.saveCustomDashboards();
      this.renderHubList();
      return true;
    } catch (e) {
      alert('Erro no formato JSON: ' + e.message);
      return false;
    }
  },

  removeCustomDashboard(id) {
    this.customDashboards = this.customDashboards.filter((d) => d.id !== id);
    this.saveCustomDashboards();
    this.renderHubList();
  },

  renderHubList() {
    const container = document.getElementById('hubCardsContainer');
    if (!container) return;

    const allDashboards = [...this.presets, ...this.customDashboards];

    container.innerHTML = allDashboards
      .map((dash) => {
        const isCustom = dash.id.startsWith('dash_');
        return `
          <div class="hub-card glass-panel animate-fade">
            <div class="hub-card-header">
              <span class="hub-card-icon">${dash.icon || '📊'}</span>
              <div class="hub-card-title-group">
                <h4>${dash.title}</h4>
                <span class="hub-card-badge ${dash.type}">${dash.type.toUpperCase()}</span>
              </div>
              ${
                isCustom
                  ? `<button class="btn-icon delete-btn" onclick="DashboardHubManager.removeCustomDashboard('${dash.id}')" title="Remover"><i class="fas fa-trash"></i></button>`
                  : ''
              }
            </div>
            <p class="hub-card-desc">${dash.description}</p>
            <div class="hub-card-footer">
              <button class="btn-action primary" onclick="DashboardHubManager.openDashboard('${dash.id}')">
                <i class="fas fa-arrow-up-right-from-square"></i> Abrir Painel
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  },

  openDashboard(id) {
    const all = [...this.presets, ...this.customDashboards];
    const target = all.find((d) => d.id === id);
    if (!target) return;

    const modal = document.getElementById('hubViewerModal');
    const titleEl = document.getElementById('hubViewerTitle');
    const contentEl = document.getElementById('hubViewerContent');

    if (!modal || !contentEl) return;

    titleEl.textContent = target.title;
    contentEl.innerHTML = '';

    if (target.type === 'iframe') {
      const iframe = document.createElement('iframe');
      iframe.src = target.url;
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-forms');
      iframe.setAttribute('allowfullscreen', 'true');
      iframe.className = 'hub-iframe';
      contentEl.appendChild(iframe);
    } else if (target.component === 'car-hud') {
      // Abre a aba do Modo Carro diretamente
      window.App.switchTab('car');
      return;
    } else if (target.component === 'youtube-analytics') {
      window.App.switchTab('dashboard');
      return;
    } else if (target.component === 'weather-detail') {
      const snap = WeatherManager.cachedData || WeatherManager.getDefaultWeather();
      contentEl.innerHTML = `
        <div class="weather-hub-view glass-panel">
          <div class="weather-hero">
            <span class="weather-huge-icon">${snap.conditionIcon}</span>
            <div class="weather-hero-data">
              <h2>${snap.temperature}°C</h2>
              <p class="desc">${snap.conditionText}</p>
              <span class="sub">Sensação de ${snap.apparentTemperature}°C</span>
            </div>
          </div>
          <div class="weather-grid">
            <div class="w-card"><span>💨 Vento:</span> <strong>${snap.windSpeedKmH} km/h</strong></div>
            <div class="w-card"><span>💧 Umidade:</span> <strong>${snap.humidity}%</strong></div>
            <div class="w-card"><span>🌧️ Prob. Chuva:</span> <strong>${snap.rainProb}%</strong></div>
            <div class="w-card"><span>⛰️ Altitude:</span> <strong>${snap.elevation}m</strong></div>
          </div>
        </div>
      `;
    }

    modal.classList.add('active');
  },

  closeModal() {
    const modal = document.getElementById('hubViewerModal');
    const contentEl = document.getElementById('hubViewerContent');
    if (modal) modal.classList.remove('active');
    if (contentEl) contentEl.innerHTML = '';
  }
};

window.DashboardHubManager = DashboardHubManager;
