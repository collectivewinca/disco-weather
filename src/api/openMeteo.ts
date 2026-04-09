export type GeocodeResult = {
  name: string
  latitude: number
  longitude: number
  country?: string
  admin1?: string
}

export type CurrentWeather = {
  temperatureC: number
  windSpeedKmh: number
  windDirectionDegrees?: number
  weatherCode?: number
  timeIso?: string
  relativeHumidity?: number
  apparentTemperatureC?: number
}

export class OpenMeteoError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'OpenMeteoError'
  }
}

export async function geocodeCity(query: string, signal?: AbortSignal): Promise<GeocodeResult> {
  const q = query.trim()
  if (!q) throw new OpenMeteoError('City is required')

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
  url.searchParams.set('name', q)
  url.searchParams.set('count', '1')
  url.searchParams.set('language', 'en')
  url.searchParams.set('format', 'json')

  const res = await fetch(url, { signal })
  if (!res.ok) throw new OpenMeteoError(`Geocoding failed (${res.status})`)
  const json = (await res.json()) as any

  const first = json?.results?.[0]
  if (!first) throw new OpenMeteoError(`No results for "${q}"`)

  return {
    name: first.name,
    latitude: first.latitude,
    longitude: first.longitude,
    country: first.country,
    admin1: first.admin1,
  }
}

export async function getCurrentWeather(lat: number, lon: number, signal?: AbortSignal): Promise<CurrentWeather> {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.searchParams.set('latitude', String(lat))
  url.searchParams.set('longitude', String(lon))
  url.searchParams.set('current', 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m')
  url.searchParams.set('timezone', 'auto')

  const res = await fetch(url, { signal })
  if (!res.ok) throw new OpenMeteoError(`Weather fetch failed (${res.status})`)
  const json = (await res.json()) as any
  const cur = json?.current
  if (!cur) throw new OpenMeteoError('Weather data missing')

  return {
    temperatureC: cur.temperature_2m,
    apparentTemperatureC: cur.apparent_temperature,
    relativeHumidity: cur.relative_humidity_2m,
    weatherCode: cur.weather_code,
    windSpeedKmh: cur.wind_speed_10m,
    windDirectionDegrees: cur.wind_direction_10m,
    timeIso: cur.time,
  }
}
