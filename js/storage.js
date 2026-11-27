/**
 * Live Journey - Camada de Armazenamento Offline IndexedDB & LocalStorage
 * Guarda vídeos gravados offline, rotas de viagem, waypoints e preferências
 */

const StorageManager = {
  db: null,
  DB_NAME: 'LiveJourneyDB',
  DB_VERSION: 1,

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Tabela de gravações de vídeo offline
        if (!db.objectStoreNames.contains('videos')) {
          const videoStore = db.createObjectStore('videos', { keyPath: 'id' });
          videoStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // Tabela de rotas e jornadas
        if (!db.objectStoreNames.contains('trips')) {
          const tripStore = db.createObjectStore('trips', { keyPath: 'id' });
          tripStore.createIndex('startTime', 'startTime', { unique: false });
        }

        // Tabela de waypoints / pontos de interesse marcados na viagem
        if (!db.objectStoreNames.contains('waypoints')) {
          const wpStore = db.createObjectStore('waypoints', { keyPath: 'id' });
          wpStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        console.log('[Live Journey Storage] IndexedDB inicializado com sucesso');
        resolve(this.db);
      };

      request.onerror = (event) => {
        console.error('[Live Journey Storage] Erro ao abrir IndexedDB:', event.target.error);
        reject(event.target.error);
      };
    });
  },

  // Salvar vídeo gravado offline
  async saveVideo(videoData) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('videos', 'readwrite');
      const store = tx.objectStore('videos');
      const item = {
        id: 'vid_' + Date.now(),
        timestamp: Date.now(),
        dateStr: new Date().toLocaleString('pt-BR'),
        duration: videoData.duration || 0,
        size: videoData.blob.size,
        mimeType: videoData.blob.type,
        blob: videoData.blob,
        telemetry: videoData.telemetry || {}
      };
      const req = store.add(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  },

  // Listar vídeos gravados
  async getVideos() {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('videos', 'readonly');
      const store = tx.objectStore('videos');
      const req = store.getAll();
      req.onsuccess = () => {
        // Ordena pelos mais recentes
        const list = req.result.sort((a, b) => b.timestamp - a.timestamp);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  },

  // Deletar vídeo por ID
  async deleteVideo(id) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('videos', 'readwrite');
      const store = tx.objectStore('videos');
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  },

  // Salvar viagem/trajeto completo
  async saveTrip(trip) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('trips', 'readwrite');
      const store = tx.objectStore('trips');
      const item = {
        id: trip.id || 'trip_' + Date.now(),
        startTime: trip.startTime || Date.now(),
        endTime: Date.now(),
        origin: trip.origin || 'Origem não informada',
        destination: trip.destination || 'Destino não informado',
        totalDistanceKm: trip.totalDistanceKm || 0,
        averageSpeedKmH: trip.averageSpeedKmH || 0,
        maxSpeedKmH: trip.maxSpeedKmH || 0,
        routePoints: trip.routePoints || [],
        citiesVisited: trip.citiesVisited || []
      };
      const req = store.put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  },

  // Listar todas as viagens
  async getTrips() {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('trips', 'readonly');
      const store = tx.objectStore('trips');
      const req = store.getAll();
      req.onsuccess = () => {
        const list = req.result.sort((a, b) => b.startTime - a.startTime);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  },

  // Salvar Ponto de Interesse (Waypoint) durante a live na estrada
  async saveWaypoint(wp) {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('waypoints', 'readwrite');
      const store = tx.objectStore('waypoints');
      const item = {
        id: 'wp_' + Date.now(),
        timestamp: Date.now(),
        title: wp.title || 'Parada na Estrada',
        note: wp.note || '',
        lat: wp.lat,
        lng: wp.lng,
        city: wp.city || '',
        speed: wp.speed || 0,
        altitude: wp.altitude || 0
      };
      const req = store.add(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  },

  async getWaypoints() {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('waypoints', 'readonly');
      const store = tx.objectStore('waypoints');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  // Configurações em LocalStorage com valores padrão profissionais
  getSettings() {
    const defaultSettings = {
      pixKey: 'contato.livejourney@gmail.com',
      pixName: 'LIVE JOURNEY STREAM',
      pixCity: 'SAO PAULO',
      pixAmount: '',
      pixShowOnVideo: true,
      pixPosition: 'top-right', // top-left, top-right, bottom-left, bottom-right
      pixScale: 1.0,
      
      youtubeChannelId: '',
      youtubeStreamKey: '',
      
      speedLimit: 110, // km/h alerta sonoro
      speedAlertEnabled: true,
      hudMirror: false, // Modo reflexo no para-brisa
      highContrastMode: true,
      
      originCity: 'São Paulo, SP',
      destinationCity: 'Rio de Janeiro, RJ',
      
      activeDashboards: [
        { id: 'internal_speed', title: 'Velocímetro & Telemetria', active: true },
        { id: 'internal_weather', title: 'Clima & Altitude', active: true },
        { id: 'internal_yt', title: 'Estatísticas YouTube', active: true }
      ],
      customHubUrls: []
    };

    try {
      const stored = localStorage.getItem('lj_settings');
      if (stored) {
        return { ...defaultSettings, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('Erro ao ler settings:', e);
    }
    return defaultSettings;
  },

  saveSettings(newSettings) {
    try {
      const current = this.getSettings();
      const merged = { ...current, ...newSettings };
      localStorage.setItem('lj_settings', JSON.stringify(merged));
      // Notifica outras abas / OBS overlay via BroadcastChannel
      if (window.BroadcastChannel) {
        const bc = new BroadcastChannel('live_journey_channel');
        bc.postMessage({ type: 'SETTINGS_UPDATED', settings: merged });
        bc.close();
      }
      return merged;
    } catch (e) {
      console.error('Erro ao salvar settings:', e);
    }
  }
};

window.StorageManager = StorageManager;
