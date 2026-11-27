/**
 * Live Journey - Módulo de Telemetria, GPS & Rastreamento em Tempo Real
 * Suporta GPS nativo de alta precisão e Modo Simulação de Viagem Veicular
 */

const TelemetryManager = {
  watchId: null,
  isTracking: false,
  isSimulating: false,
  simInterval: null,

  currentPosition: {
    lat: -23.55052,
    lng: -46.633308,
    accuracy: 10,
    altitude: 760,
    speedKmH: 0,
    heading: 0,
    timestamp: Date.now()
  },

  locationDetails: {
    city: 'São Paulo',
    state: 'SP',
    country: 'Brasil',
    road: 'Av. Paulista'
  },

  trip: {
    startTime: Date.now(),
    totalDistanceKm: 0,
    maxSpeedKmH: 0,
    averageSpeedKmH: 0,
    speedSamples: [],
    routePoints: [],
    citiesVisited: new Set(['São Paulo']),
    origin: 'São Paulo, SP',
    destination: 'Ubatuba, SP'
  },

  listeners: [],
  broadcastChannel: null,
  geocodingCache: new Map(),

  init() {
    if (window.BroadcastChannel) {
      this.broadcastChannel = new BroadcastChannel('live_journey_telemetry');
    }
    const settings = StorageManager.getSettings();
    if (settings.originCity) this.trip.origin = settings.originCity;
    if (settings.destinationCity) this.trip.destination = settings.destinationCity;
  },

  addListener(callback) {
    this.listeners.push(callback);
  },

  notifyListeners() {
    const data = this.getSnapshot();
    this.listeners.forEach((cb) => {
      try { cb(data); } catch (e) { console.error('Erro em listener de telemetria:', e); }
    });

    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage(data);
    }
  },

  getSnapshot() {
    return {
      pos: { ...this.currentPosition },
      location: { ...this.locationDetails },
      trip: {
        startTime: this.trip.startTime,
        durationSeconds: Math.floor((Date.now() - this.trip.startTime) / 1000),
        totalDistanceKm: Number(this.trip.totalDistanceKm.toFixed(2)),
        currentSpeedKmH: Math.round(this.currentPosition.speedKmH),
        maxSpeedKmH: Math.round(this.trip.maxSpeedKmH),
        averageSpeedKmH: Math.round(this.trip.averageSpeedKmH),
        origin: this.trip.origin,
        destination: this.trip.destination,
        citiesVisited: Array.from(this.trip.citiesVisited)
      },
      isSimulating: this.isSimulating,
      isTracking: this.isTracking
    };
  },

  // Iniciar Rastreamento Real de GPS / Localização do Navegador
  startTracking() {
    if (this.isSimulating) this.stopSimulation();
    if (!navigator.geolocation) {
      console.warn('Geolocalização não suportada no navegador');
      return false;
    }

    this.isTracking = true;
    this.trip.startTime = Date.now();

    const headerCity = document.getElementById('headerCity');
    if (headerCity) headerCity.textContent = 'Obtendo GPS...';

    // Solicita posição imediata para disparar o prompt do navegador e obter fix rápido
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.handleGeoSuccess(pos);
        if (window.WeatherManager && window.App) {
          WeatherManager.getWeather(pos.coords.latitude, pos.coords.longitude, true)
            .then((w) => App.onWeatherUpdate(w));
        }
      },
      (err) => {
        console.warn('[Live Journey GPS] Alta precisão falhou, tentando localização padrão do navegador:', err.message);
        // Fallback para localização padrão (Wi-Fi / Rede / IP do navegador)
        navigator.geolocation.getCurrentPosition(
          (pos) => this.handleGeoSuccess(pos),
          (err2) => this.handleGeoError(err2),
          { enableHighAccuracy: false, maximumAge: 30000, timeout: 15000 }
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 8000 }
    );

    const options = {
      enableHighAccuracy: true,
      maximumAge: 2000,
      timeout: 15000
    };

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.handleGeoSuccess(pos),
      (err) => this.handleGeoError(err),
      options
    );

    console.log('[Live Journey GPS] Rastreamento ativo');
    return true;
  },

  stopTracking() {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.isTracking = false;
    this.notifyListeners();
  },

  handleGeoSuccess(pos) {
    const coords = pos.coords;
    const now = pos.timestamp || Date.now();

    // Converte m/s para km/h
    let rawSpeed = coords.speed !== null && coords.speed !== undefined && !isNaN(coords.speed) ? coords.speed * 3.6 : 0;
    if (rawSpeed < 0) rawSpeed = 0;

    const prevPos = this.currentPosition;
    let distanceDeltaKm = 0;

    if (prevPos.lat && prevPos.lng && (prevPos.lat !== coords.latitude || prevPos.lng !== coords.longitude)) {
      distanceDeltaKm = this.calculateHaversine(prevPos.lat, prevPos.lng, coords.latitude, coords.longitude);
      // Se não houver speed nativo, calcula pela distância e tempo
      if (rawSpeed === 0 && prevPos.timestamp && distanceDeltaKm > 0) {
        const timeDiffHours = (now - prevPos.timestamp) / 3600000;
        if (timeDiffHours > 0 && timeDiffHours < 0.05) {
          rawSpeed = distanceDeltaKm / timeDiffHours;
        }
      }
    }

    // Filtra ruídos de GPS estático
    if (rawSpeed < 2.5) rawSpeed = 0;

    this.currentPosition = {
      lat: coords.latitude,
      lng: coords.longitude,
      accuracy: coords.accuracy || 10,
      altitude: Math.round(coords.altitude || 750),
      speedKmH: rawSpeed,
      heading: coords.heading !== null && !isNaN(coords.heading) ? Math.round(coords.heading) : prevPos.heading,
      timestamp: now
    };

    // Atualiza viagem
    if (distanceDeltaKm > 0.005) {
      this.trip.totalDistanceKm += distanceDeltaKm;
      this.trip.routePoints.push([coords.latitude, coords.longitude]);
      if (this.trip.routePoints.length > 2000) {
        this.trip.routePoints.shift(); // Evita consumo excessivo de memória
      }
    }

    if (rawSpeed > this.trip.maxSpeedKmH) {
      this.trip.maxSpeedKmH = rawSpeed;
    }

    this.trip.speedSamples.push(rawSpeed);
    if (this.trip.speedSamples.length > 100) this.trip.speedSamples.shift();
    const sum = this.trip.speedSamples.reduce((a, b) => a + b, 0);
    this.trip.averageSpeedKmH = sum / this.trip.speedSamples.length;

    // Geocodificação reversa periódica
    this.reverseGeocode(coords.latitude, coords.longitude);
    this.notifyListeners();
  },

  handleGeoError(err) {
    console.warn('[Live Journey GPS] Falha ao obter localização:', err.message);
    const headerCity = document.getElementById('headerCity');
    if (headerCity) {
      if (err.code === 1) {
        headerCity.textContent = 'GPS bloqueado (clique p/ ativar)';
      } else {
        headerCity.textContent = 'Sinal GPS indisponível';
      }
    }
  },

  calculateHaversine(lat1, lon1, lat2, lon2) {
    const R = 6371; // Raio da Terra em km
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  },

  async reverseGeocode(lat, lng) {
    const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    if (this.geocodingCache.has(key)) {
      this.locationDetails = this.geocodingCache.get(key);
      this.trip.citiesVisited.add(this.locationDetails.city);
      return;
    }

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`;
      const resp = await fetch(url, { headers: { 'Accept-Language': 'pt-BR,pt;q=0.9' } });
      if (resp.ok) {
        const json = await resp.json();
        const addr = json.address || {};
        const city = addr.city || addr.town || addr.municipality || addr.village || 'Na Estrada';
        const state = addr.state_code || addr.state || 'BR';
        const road = addr.road || addr.highway || 'Rodovia';

        this.locationDetails = {
          city,
          state,
          country: addr.country || 'Brasil',
          road
        };
        this.trip.citiesVisited.add(city);
        this.geocodingCache.set(key, this.locationDetails);
        this.notifyListeners();
      }
    } catch (e) {
      // Ignora falhas de rede se estiver em local remoto
    }
  },

  // MODO SIMULAÇÃO DE VIAGEM EM AUTOMÓVEL (Excelente para testes, demonstração e transmissão indoor)
  startSimulation() {
    if (this.isTracking) this.stopTracking();
    this.isSimulating = true;
    this.trip.startTime = Date.now();
    this.trip.totalDistanceKm = 0;
    this.trip.maxSpeedKmH = 0;
    this.trip.speedSamples = [];
    this.trip.routePoints = [];
    this.trip.citiesVisited = new Set(['São Paulo', 'São Bernardo do Campo']);

    // Rota cênica simulada descendo a serra para o litoral (Rodovia dos Imigrantes)
    const simulatedWaypoints = [
      { lat: -23.5505, lng: -46.6333, city: 'São Paulo', road: 'Av. 23 de Maio', targetSpeed: 65, alt: 760 },
      { lat: -23.6000, lng: -46.6150, city: 'São Paulo', road: 'Rod. dos Imigrantes', targetSpeed: 95, alt: 755 },
      { lat: -23.7100, lng: -46.5700, city: 'São Bernardo do Campo', road: 'Rod. dos Imigrantes', targetSpeed: 105, alt: 740 },
      { lat: -23.8200, lng: -46.5200, city: 'Serra do Mar', road: 'Descida da Serra', targetSpeed: 75, alt: 420 },
      { lat: -23.9100, lng: -46.4500, city: 'Cubatão', road: 'Trecho Baixada', targetSpeed: 90, alt: 15 },
      { lat: -23.9600, lng: -46.3300, city: 'Santos', road: 'Orla da Praia', targetSpeed: 50, alt: 3 }
    ];

    let wpIndex = 0;
    let currentSpeed = 40;
    let currentAlt = 760;

    clearInterval(this.simInterval);
    this.simInterval = setInterval(() => {
      const target = simulatedWaypoints[wpIndex];
      // Aceleração suave ou frenagem
      if (currentSpeed < target.targetSpeed) {
        currentSpeed += 2.5 + (Math.random() * 2);
      } else if (currentSpeed > target.targetSpeed) {
        currentSpeed -= 2.0;
      }
      currentSpeed += (Math.random() * 4 - 2); // Variação natural
      if (currentSpeed < 10) currentSpeed = 10;

      // Deslocamento simulado
      const deltaKm = (currentSpeed / 3600); // km por segundo
      this.trip.totalDistanceKm += deltaKm;
      
      // Altitude gradual
      if (currentAlt > target.alt) currentAlt -= 4;
      else if (currentAlt < target.alt) currentAlt += 2;

      this.currentPosition = {
        lat: target.lat + (Math.random() * 0.005 - 0.0025),
        lng: target.lng + (Math.random() * 0.005 - 0.0025),
        accuracy: 4,
        altitude: Math.round(currentAlt),
        speedKmH: Math.round(currentSpeed),
        heading: (140 + Math.sin(Date.now() / 3000) * 15 + 360) % 360,
        timestamp: Date.now()
      };

      this.locationDetails = {
        city: target.city,
        state: 'SP',
        country: 'Brasil',
        road: target.road
      };

      this.trip.citiesVisited.add(target.city);
      this.trip.routePoints.push([this.currentPosition.lat, this.currentPosition.lng]);

      if (currentSpeed > this.trip.maxSpeedKmH) {
        this.trip.maxSpeedKmH = currentSpeed;
      }

      this.trip.speedSamples.push(currentSpeed);
      if (this.trip.speedSamples.length > 50) this.trip.speedSamples.shift();
      const sum = this.trip.speedSamples.reduce((a, b) => a + b, 0);
      this.trip.averageSpeedKmH = sum / this.trip.speedSamples.length;

      // Avança na rota a cada 20 segundos
      if (Math.random() < 0.06 && wpIndex < simulatedWaypoints.length - 1) {
        wpIndex++;
      }

      this.notifyListeners();
    }, 1000);

    console.log('[Live Journey] Modo Simulação de Viagem Ativado');
    this.notifyListeners();
  },

  stopSimulation() {
    clearInterval(this.simInterval);
    this.simInterval = null;
    this.isSimulating = false;
    this.currentPosition.speedKmH = 0;
    this.notifyListeners();
  }
};

window.TelemetryManager = TelemetryManager;
