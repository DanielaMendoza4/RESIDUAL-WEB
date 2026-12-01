import { useEffect, useState } from "react";

const estadoInicial = {
  provincia: "",
  distrito: "",
  prestador: "",
  periodo: "",
};

const formatoCloro = new Intl.NumberFormat("es-PE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
});

function PrediccionPlaceholder() {
  const [catalogos, setCatalogos] = useState(null);
  const [formulario, setFormulario] = useState(estadoInicial);
  const [cargandoCatalogos, setCargandoCatalogos] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function cargarCatalogos() {
      try {
        const response = await fetch("/api/catalogos", {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.detail ?? "No se pudieron cargar las opciones.");
        setCatalogos(data);
      } catch (requestError) {
        if (requestError.name !== "AbortError") {
          setError(requestError.message || "No se pudo conectar con la API.");
        }
      } finally {
        if (!controller.signal.aborted) setCargandoCatalogos(false);
      }
    }

    cargarCatalogos();
    return () => controller.abort();
  }, []);

  const distritos = formulario.provincia
    ? (catalogos?.distritos_por_provincia[formulario.provincia] ?? [])
    : [];

  function actualizarCampo(event) {
    const { name, value } = event.target;
    setFormulario((actual) => ({
      ...actual,
      [name]: value,
      ...(name === "provincia" ? { distrito: "" } : {}),
    }));
    setResultado(null);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setEnviando(true);
    setError("");
    setResultado(null);

    try {
      const response = await fetch("/api/prediccion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formulario),
      });
      const data = await response.json();
      if (!response.ok) {
        const detail = Array.isArray(data.detail)
          ? data.detail.map((item) => item.msg).join(" ")
          : data.detail;
        throw new Error(detail || "No se pudo generar la estimación.");
      }
      setResultado(data);
    } catch (requestError) {
      setError(requestError.message || "No se pudo conectar con la API.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section aria-labelledby="prediction-heading" className="prediction-view">
      <div className="prediction-intro">
        <span className="section-kicker">MODELO DE MACHINE LEARNING</span>
        <h2 id="prediction-heading">Predicción de cloro residual</h2>
        <p>
          Estima el nivel de cloro residual según el territorio, el prestador y
          el periodo.
        </p>
      </div>

      <form
        className="prediction-card"
        onSubmit={handleSubmit}
        aria-busy={enviando}
      >
        <div className="prediction-card-heading">
          <div>
            <span className="section-kicker">DATOS DE ENTRADA</span>
            <h3>Características del registro</h3>
          </div>
          <span className="demo-badge">Demostración académica</span>
        </div>

        <div className="prediction-fields">
          <label className="form-field">
            <span>Provincia</span>
            <select
              name="provincia"
              value={formulario.provincia}
              onChange={actualizarCampo}
              required
              disabled={!catalogos}
            >
              <option value="">Selecciona una provincia</option>
              {catalogos?.provincias.map((provincia) => (
                <option key={provincia} value={provincia}>
                  {provincia}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span>Distrito</span>
            <select
              name="distrito"
              value={formulario.distrito}
              onChange={actualizarCampo}
              required
              disabled={!formulario.provincia || !catalogos}
            >
              <option value="">Selecciona un distrito</option>
              {distritos.map((distrito) => (
                <option key={distrito} value={distrito}>
                  {distrito}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span>Prestador</span>
            <select
              name="prestador"
              value={formulario.prestador}
              onChange={actualizarCampo}
              required
              disabled={!catalogos}
            >
              <option value="">Selecciona un prestador</option>
              {catalogos?.prestadores.map((prestador) => (
                <option key={prestador} value={prestador}>
                  {prestador}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span>Periodo</span>
            <input
              name="periodo"
              type="month"
              min="2025-03"
              value={formulario.periodo}
              onChange={actualizarCampo}
              required
            />
          </label>
        </div>

        <button
          className="prediction-submit"
          type="submit"
          disabled={!catalogos || enviando}
        >
          {enviando ? "Calculando estimación…" : "Estimar cloro residual"}
          <span aria-hidden="true">→</span>
        </button>

        <div aria-live="polite" className="prediction-result">
          {cargandoCatalogos && <p>Cargando opciones del dataset…</p>}
          {!cargandoCatalogos && error && (
            <p className="prediction-error" role="alert">
              {error}
            </p>
          )}
          {enviando && <p>Consultando el modelo…</p>}
          {resultado && (
            <>
              <p>Estimación de cloro residual</p>
              <strong>
                {formatoCloro.format(resultado.prediccion_clo_resid)} mg/L
              </strong>
              <p>{resultado.nota}</p>
            </>
          )}
          {!cargandoCatalogos && !error && !enviando && !resultado && (
            <p>
              El resultado es una estimación académica y no reemplaza una
              medición de campo.
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

export default PrediccionPlaceholder;
