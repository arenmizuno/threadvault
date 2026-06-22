export interface WeatherData {
  temp: number;        // Celsius
  description: string;
  icon: string;
  city: string;
  condition: 'cold' | 'cool' | 'warm' | 'hot' | 'rainy' | 'snowy';
}

export async function getWeather(): Promise<WeatherData | null> {
  try {
    const pos = await new Promise<GeolocationPosition>((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
    );
    const { latitude, longitude } = pos.coords;

    // Open-Meteo is completely free, no API key needed
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,wind_speed_10m&temperature_unit=celsius`;
    const geoUrl = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`;

    const [weatherRes, geoRes] = await Promise.all([
      fetch(url),
      fetch(geoUrl, { headers: { 'User-Agent': 'ThreadVault/1.0' } }),
    ]);

    const weatherData = await weatherRes.json();
    const geoData = await geoRes.json();

    const temp = Math.round(weatherData.current.temperature_2m);
    const code = weatherData.current.weather_code;
    const city = geoData.address?.city || geoData.address?.town || geoData.address?.village || 'Your City';

    const { description, icon, condition } = parseWeatherCode(code, temp);

    return { temp, description, icon, city, condition };
  } catch {
    return null;
  }
}

function parseWeatherCode(code: number, temp: number): { description: string; icon: string; condition: WeatherData['condition'] } {
  // WMO Weather interpretation codes
  if (code === 0) return { description: 'Clear sky', icon: '☀️', condition: temp > 25 ? 'hot' : temp > 15 ? 'warm' : temp > 5 ? 'cool' : 'cold' };
  if (code <= 2) return { description: 'Partly cloudy', icon: '⛅', condition: temp > 25 ? 'hot' : temp > 15 ? 'warm' : temp > 5 ? 'cool' : 'cold' };
  if (code <= 48) return { description: 'Cloudy / Foggy', icon: '🌫️', condition: temp > 15 ? 'cool' : 'cold' };
  if (code <= 67) return { description: 'Rainy', icon: '🌧️', condition: 'rainy' };
  if (code <= 77) return { description: 'Snowy', icon: '❄️', condition: 'snowy' };
  if (code <= 82) return { description: 'Rain showers', icon: '🌦️', condition: 'rainy' };
  if (code <= 99) return { description: 'Thunderstorm', icon: '⛈️', condition: 'rainy' };
  return { description: 'Unknown', icon: '🌡️', condition: 'cool' };
}
