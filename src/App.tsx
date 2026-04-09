import { useEffect, useMemo, useRef, useState } from 'react'
import { geocodeCity, getCurrentWeather, OpenMeteoError, type CurrentWeather, type GeocodeResult } from './api/openMeteo'
import { cToF, weatherCodeLabel } from './lib/weatherCodes'

type Unit = 'C' | 'F'

type ViewState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; place: GeocodeResult; weather: CurrentWeather }
  | { kind: 'error'; message: string }

const LS_CITY = 'discoWeather:lastCity'
const LS_UNIT = 'discoWeather:unit'

export default function App() {
  const [city, setCity] = useState(() => localStorage.getItem(LS_CITY) ?? 'San Francisco')
  const [unit, setUnit] = useState<Unit>(() => (localStorage.getItem(LS_UNIT) as Unit) ?? 'C')
  const [state, setState] = useState<ViewState>({ kind: 'idle' })

  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    localStorage.setItem(LS_CITY, city)
  }, [city])

  useEffect(() => {
    localStorage.setItem(LS_UNIT, unit)
  }, [unit])

  async function runSearch(q: string) {
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac

    setState({ kind: 'loading' })
    try {
      const place = await geocodeCity(q, ac.signal)
      const weather = await getCurrentWeather(place.latitude, place.longitude, ac.signal)
      setState({ kind: 'ready', place, weather })
    } catch (e: any) {
      if (e?.name === 'AbortError') return
      const msg = e instanceof OpenMeteoError ? e.message : 'Something went wrong'
      setState({ kind: 'error', message: msg })
    }
  }

  useEffect(() => {
    runSearch(city)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const display = useMemo(() => {
    if (state.kind !== 'ready') return null
    const tC = state.weather.temperatureC
    const feelsC = state.weather.apparentTemperatureC

    const temp = unit === 'C' ? tC : cToF(tC)
    const feels = feelsC == null ? null : unit === 'C' ? feelsC : cToF(feelsC)

    return {
      temp: Math.round(temp),
      feels: feels == null ? null : Math.round(feels),
      unit,
      humidity: state.weather.relativeHumidity,
      wind: Math.round(state.weather.windSpeedKmh),
      condition: weatherCodeLabel(state.weather.weatherCode),
      time: state.weather.timeIso,
    }
  }, [state, unit])

  return (
    <div className="page">
      <div className="bg" aria-hidden="true" />

      <header className="header">
        <div>
          <div className="kicker">Disco Weather</div>
          <h1 className="title">Neon, glow, and real-time conditions.</h1>
        </div>

        <div className="unitToggle" role="group" aria-label="Units">
          <button className={unit === 'C' ? 'pill active' : 'pill'} onClick={() => setUnit('C')}>
            °C
          </button>
          <button className={unit === 'F' ? 'pill active' : 'pill'} onClick={() => setUnit('F')}>
            °F
          </button>
        </div>
      </header>

      <main className="card">
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            runSearch(city)
          }}
        >
          <label className="label" htmlFor="city">
            City
          </label>
          <div className="searchRow">
            <input
              id="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="input"
              placeholder="Try: Tokyo, London, Mumbai"
              autoComplete="off"
            />
            <button className="btn" type="submit">
              Spin
            </button>
          </div>
        </form>

        {state.kind === 'loading' && <div className="status">Finding the vibe…</div>}
        {state.kind === 'error' && <div className="status error">{state.message}</div>}

        {state.kind === 'ready' && display && (
          <section className="weather">
            <div className="place">
              <div className="placeName">
                {state.place.name}
                {state.place.admin1 ? `, ${state.place.admin1}` : ''}
              </div>
              <div className="placeMeta">{state.place.country}</div>
            </div>

            <div className="bigTemp">
              {display.temp}
              <span className="deg">°{display.unit}</span>
            </div>

            <div className="summary">{display.condition}</div>

            <div className="grid">
              <div className="stat">
                <div className="statLabel">Feels like</div>
                <div className="statValue">{display.feels == null ? '—' : `${display.feels}°${display.unit}`}</div>
              </div>
              <div className="stat">
                <div className="statLabel">Humidity</div>
                <div className="statValue">{display.humidity == null ? '—' : `${display.humidity}%`}</div>
              </div>
              <div className="stat">
                <div className="statLabel">Wind</div>
                <div className="statValue">{display.wind} km/h</div>
              </div>
              <div className="stat">
                <div className="statLabel">Updated</div>
                <div className="statValue">{display.time ? new Date(display.time).toLocaleString() : '—'}</div>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        Data: Open-Meteo. Built with React.
      </footer>
    </div>
  )
}
