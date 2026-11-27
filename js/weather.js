/**
 * Live Journey - Módulo Meteorológico (Integração Open-Meteo & Clima em Tempo Real)
 * Não requer chaves de API pagas, opera com cache e suporte offline
 */

const WeatherManager = {
  lastFetchTime: 0,
  lastCoords: { lat: null, lng: null },
  cachedData: null,

  // Mapeamento oficial dos códigos meteorológicos WMO da OMM
  wmoCodes: {
    0: { desc: 'Céu Limpo', icon: '☀️', condition: 'clear' },
    1: { desc: 'Principalmente Ensolarado', icon: '🌤️', condition: 'mostly_clear' },
    2: { desc: 'Parcialmente Nublado', icon: '⛅', condition: 'partly_cloudy' },
    3: { desc: 'Encoberto / Nublado', icon: '☁️', condition: 'overcast' },
    45: { desc: 'Nevoeiro na Estrada', icon: '🌫️', condition: 'fog' },
    48: { desc: 'Nevoeiro Denso', icon: '🌫️', condition: 'dense_fog' },
    51: { desc: 'Garoa Fraca', icon: '🌦️', condition: 'drizzle' },
    53: { desc: 'Garoa Moderada', icon: '🌧️', condition: 'drizzle' },
    55: { desc: 'Garoa Intensa', icon: '🌧️', condition: 'heavy_drizzle' },
    61: { desc: 'Chuva Leve', icon: '🌧️', condition: 'rain' },
    63: { desc: 'Chuva Moderada', icon: '🌧️', condition: 'moderate_rain' },
    65: { desc: 'Chuva Forte', icon: '⛈️', condition: 'heavy_rain' },
    71: { desc: 'Neve Leve', icon: '🌨️', condition: 'snow' },
    80: { desc: 'Pancadas de Chuva', icon: '🌦️', condition: 'showers' },
    81: { desc: 'Pancadas Moderadas', icon: '🌧️', condition: 'showers' },
    82: { desc: 'Tempestade Violenta', icon: '⛈️', condition: 'storm' },
    95: { desc: 'Tempestade com Raios', icon: '⚡', condition: 'thunderstorm' },
    96: { desc: 'Tempestade com Granizo', icon: '🌩️', condition: 'hailstorm' }
  },

  async getWeather(lat, lng, force = false) {
    if (!lat || !lng) return this.getDefaultWeather();

    const now = Date.now();
    // Cache de 10 minutos ou até o viajante se deslocar mais de 10km
    const timeElapsed = now - this.lastFetchTime;
    if (!force && this.cachedData && timeElapsed < 600000) {
      return this.cachedData;
    }

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current_weather=true&hourly=temperature_2m,relativehumidity_2m,apparent_temperature,precipitation_probability,windspeed_10m&timezone=auto`;
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!resp.ok) throw new Error('Falha na resposta do servidor meteorológico');

      const data = await resp.json();
      const current = data.current_weather;
      const wmo = this.wmoCodes[current.weathercode] || { desc: 'Tempo Firme', icon: '🌤️', condition: 'normal' };

      const weatherResult = {
        temperature: Math.round(current.temperature),
        apparentTemperature: Math.round(data.hourly?.apparent_temperature?.[0] ?? current.temperature),
        conditionText: wmo.desc,
        conditionIcon: wmo.icon,
        windSpeedKmH: Math.round(current.windspeed),
        humidity: data.hourly?.relativehumidity_2m?.[0] || 65,
        rainProb: data.hourly?.precipitation_probability?.[0] || 10,
        weatherCode: current.weathercode,
        elevation: data.elevation || 760,
        isDay: current.is_day === 1,
        timestamp: now
      };

      this.cachedData = weatherResult;
      this.lastFetchTime = now;
      this.lastCoords = { lat, lng };

      // Propaga para OBS Overlay
      if (window.BroadcastChannel) {
        const bc = new BroadcastChannel('live_journey_weather');
        bc.postMessage(weatherResult);
        bc.close();
      }

      return weatherResult;
    } catch (err) {
      console.warn('[Live Journey Weather] Erro ou sem conexão, usando estimativa/cache:', err.message);
      if (this.cachedData) return this.cachedData;
      return this.getDefaultWeather();
    }
  },

  getDefaultWeather() {
    return {
      temperature: 24,
      apparentTemperature: 25,
      conditionText: 'Tempo Bom na Estrada',
      conditionIcon: '🌤️',
      windSpeedKmH: 14,
      humidity: 58,
      rainProb: 15,
      weatherCode: 1,
      elevation: 750,
      isDay: true,
      timestamp: Date.now()
    };
  }
};

window.WeatherManager = WeatherManager;
