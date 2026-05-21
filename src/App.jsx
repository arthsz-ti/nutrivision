import { useState, useRef, useCallback } from "react";

// ── Paleta de cores ────────────────────────────────────────────────────────
const C = {
  primary:      "#2D6A4F",
  primaryLight: "#52B788",
  accent:       "#D8F3DC",
  surface:      "#F8FDF9",
  textDark:     "#1B1F1C",
  textMedium:   "#4A5568",
  textLight:    "#718096",
  cardBg:       "#FFFFFF",
  divider:      "#E2E8F0",
};

// ── Componentes auxiliares ─────────────────────────────────────────────────
function Bar({ value, max, color }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div style={{ background: C.accent, borderRadius: 6, height: 8, overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 6, transition: "width 1.1s cubic-bezier(.16,1,.3,1)" }} />
    </div>
  );
}

function StatCard({ emoji, label, value, unit, color, max }) {
  return (
    <div style={{ background: C.cardBg, borderRadius: 18, border: `1px solid ${C.divider}`, padding: "16px 16px 14px", boxShadow: "0 2px 8px rgba(0,0,0,.04)" }}>
      <div style={{ fontSize: 22, marginBottom: 8 }}>{emoji}</div>
      <p style={{ margin: "0 0 4px", fontSize: 11, fontWeight: 600, color: C.textLight, letterSpacing: "0.5px", textTransform: "uppercase" }}>{label}</p>
      <p style={{ margin: "0 0 10px", fontSize: 24, fontWeight: 700, color: C.textDark, letterSpacing: "-0.5px" }}>
        {value}<span style={{ fontSize: 13, fontWeight: 500, color: C.textLight, marginLeft: 2 }}>{unit}</span>
      </p>
      <Bar value={parseFloat(value) || 0} max={max} color={color} />
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <p style={{ margin: "0 0 12px", fontSize: 10, fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase", color: C.textLight }}>
      {children}
    </p>
  );
}

// ── Mini Histograma SVG ────────────────────────────────────────────────────
function HistogramBar({ data, color, label }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data, 1);
  const step = Math.floor(data.length / 64);
  const sampled = [];
  for (let i = 0; i < data.length; i += step > 0 ? step : 1) sampled.push(data[i]);
  const w = 4;
  const totalW = sampled.length * (w + 1);
  return (
    <div style={{ marginBottom: 12 }}>
      <p style={{ margin: "0 0 4px", fontSize: 11, color: C.textLight }}>{label}</p>
      <svg width={Math.min(totalW, 320)} height={60} style={{ display: "block" }}>
        {sampled.map((v, i) => {
          const h = Math.max(2, (v / max) * 56);
          return <rect key={i} x={i * (w + 1)} y={60 - h} width={w} height={h} fill={color} opacity={0.8} rx={1} />;
        })}
      </svg>
    </div>
  );
}

// ── Imagem processada com label ────────────────────────────────────────────
function ProcessedImg({ b64, label, badge }) {
  if (!b64) return null;
  return (
    <div style={{ borderRadius: 12, overflow: "hidden", border: `1px solid ${C.divider}`, position: "relative" }}>
      <img src={`data:image/jpeg;base64,${b64}`} alt={label} style={{ width: "100%", display: "block", maxHeight: 200, objectFit: "cover" }} />
      <div style={{ position: "absolute", bottom: 8, left: 8, background: "rgba(0,0,0,.65)", borderRadius: 8, padding: "3px 8px", backdropFilter: "blur(4px)" }}>
        <p style={{ margin: 0, fontSize: 10, fontWeight: 600, color: "#fff", letterSpacing: "0.5px" }}>{label}</p>
        {badge && <p style={{ margin: 0, fontSize: 9, color: "rgba(255,255,255,.7)" }}>{badge}</p>}
      </div>
    </div>
  );
}

// ── Abas de resultado ──────────────────────────────────────────────────────
const TABS = [
  { id: "nutrition", label: "🥗 Nutrição" },
  { id: "filters",   label: "🖼️ Filtros" },
  { id: "colors",    label: "🎨 Cores" },
  { id: "histogram", label: "📊 Histograma" },
  { id: "segment",   label: "✂️ Segmentação" },
  { id: "ai",        label: "🤖 IA" },
];

// ══════════════════════════════════════════════════════════════════════════════
// COMPONENTE PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════
export default function NutriVision() {
  const [image,    setImage]    = useState(null);
  const [file,     setFile]     = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [loadStep, setLoadStep] = useState(0);
  const [result,   setResult]   = useState(null);
  const [error,    setError]    = useState("");
  const [drag,     setDrag]     = useState(false);
  const [activeTab,setActiveTab]= useState("nutrition");
  const inputRef = useRef();

  const STEPS = [
    "Identificando alimentos...",
    "Processando imagem com OpenCV...",
    "Analisando histograma e cores...",
    "Consultando IA Gemini Vision...",
  ];

  const upload = (f) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f);
    setImage(URL.createObjectURL(f));
    setResult(null);
    setError("");
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault(); setDrag(false); upload(e.dataTransfer.files[0]);
  }, []);

  const analyze = async () => {
    if (!file) return;
    setLoading(true); setError(""); setResult(null); setLoadStep(0);
    const timer = setInterval(() => setLoadStep(s => Math.min(s + 1, 3)), 900);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const resp = await fetch("/api/analyze", { method: "POST", body: fd });
      if (!resp.ok) throw new Error(`Erro ${resp.status}`);
      const data = await resp.json();
      setResult(data);
      setActiveTab("nutrition");
    } catch (e) {
      setError("Erro ao analisar: " + e.message);
    } finally {
      clearInterval(timer); setLoading(false);
    }
  };

  const reset = () => {
    setImage(null); setFile(null); setResult(null); setError(""); setActiveTab("nutrition");
  };

  const cv = result?.cv;

  // ── Totais nutricionais ──────────────────────────────────────────────────
  const totals = result ? {
    kcal:    result.foods.reduce((s, f) => s + f.kcal, 0),
    protein: result.foods.reduce((s, f) => s + (f.protein_g || 0), 0),
    carb:    result.foods.reduce((s, f) => s + (f.carb_g || 0), 0),
    fat:     result.foods.reduce((s, f) => s + (f.fat_g || 0), 0),
  } : null;

  return (
    <div style={{ minHeight: "100vh", background: C.surface, fontFamily: "'SF Pro Display',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      <style>{`
        @keyframes fadeUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:none} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        .tr-hover:hover td { background: rgba(45,106,79,.03) !important; }
        .tab-btn:hover { border-color: #52B788 !important; background: #D8F3DC !important; }
      `}</style>

      {/* ── Header ── */}
      <header style={{ background: C.surface, borderBottom: `1px solid ${C.divider}`, position: "sticky", top: 0, zIndex: 100, height: 60, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: C.primary, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 4px 12px ${C.primary}44`, fontSize: 18 }}>🌿</div>
          <div>
            <p style={{ margin: 0, fontSize: 17, fontWeight: 700, color: C.textDark, letterSpacing: "-0.3px", lineHeight: 1.1 }}>
              Nutri<span style={{ color: C.primaryLight }}>Vision</span>
            </p>
            <p style={{ margin: 0, fontSize: 10, fontWeight: 600, color: C.textLight, letterSpacing: "1px", textTransform: "uppercase" }}>Pipeline de IA + OpenCV</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ background: C.accent, color: C.primary, fontSize: 11, fontWeight: 600, padding: "4px 10px", borderRadius: 20 }}>✨ Gemini Vision</span>
          {result && (
            <button onClick={reset} style={{ background: "transparent", border: `1px solid ${C.divider}`, color: C.textLight, borderRadius: 10, padding: "6px 14px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
              ↩ Nova análise
            </button>
          )}
        </div>
      </header>

      <main style={{ maxWidth: 900, margin: "0 auto", padding: "28px 20px 64px" }}>

        {/* ════════ ESTADO INICIAL ════════ */}
        {!result && (
          <>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <p style={{ margin: "0 0 10px", fontSize: 11, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase", color: C.primaryLight }}>Análise nutricional com IA + OpenCV</p>
              <h1 style={{ margin: "0 0 10px", fontSize: "clamp(26px,5vw,42px)", fontWeight: 700, color: C.textDark, letterSpacing: "-0.8px", lineHeight: 1.1 }}>
                O que há no seu <em style={{ fontStyle: "italic", color: C.primary }}>prato?</em>
              </h1>
              <p style={{ margin: 0, color: C.textLight, fontSize: 15 }}>Foto da refeição → pipeline completo de visão computacional + análise nutricional IA</p>
            </div>

            <div style={{ maxWidth: 520, margin: "0 auto" }}>
              {!image ? (
                <div
                  onDragOver={e => { e.preventDefault(); setDrag(true); }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={handleDrop}
                  onClick={() => inputRef.current.click()}
                  style={{ border: `2px dashed ${drag ? C.primary : C.divider}`, borderRadius: 20, background: drag ? C.accent : C.cardBg, padding: "52px 24px", textAlign: "center", cursor: "pointer", transition: "all .2s" }}
                >
                  <div style={{ fontSize: 40, marginBottom: 12 }}>📸</div>
                  <p style={{ margin: "0 0 6px", fontWeight: 700, color: C.textDark, fontSize: 16 }}>Arraste uma foto aqui</p>
                  <p style={{ margin: "0 0 20px", color: C.textLight, fontSize: 12 }}>JPG · PNG · WEBP · até 10 MB</p>
                  <div style={{ display: "inline-block", background: C.primary, color: "#fff", padding: "10px 26px", borderRadius: 12, fontWeight: 600, fontSize: 14, boxShadow: `0 4px 14px ${C.primary}44` }}>
                    Escolher imagem
                  </div>
                  <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => upload(e.target.files[0])} />
                </div>
              ) : (
                <div style={{ borderRadius: 20, overflow: "hidden", border: `1.5px solid ${C.divider}`, position: "relative" }}>
                  <img src={image} alt="Prato" style={{ width: "100%", maxHeight: 380, objectFit: "cover", display: "block" }} />
                  <button onClick={reset} style={{ position: "absolute", top: 12, right: 12, background: "rgba(27,31,28,.72)", border: "none", color: "#fff", borderRadius: 9, padding: "6px 14px", cursor: "pointer", fontSize: 12, fontWeight: 600, backdropFilter: "blur(6px)" }}>
                    ✕ Remover
                  </button>
                </div>
              )}

              {error && (
                <div style={{ background: "#FEF0EE", border: "1px solid #FBCAB9", borderRadius: 12, padding: "12px 16px", marginTop: 14, color: "#8B2214", fontSize: 13 }}>
                  ⚠️ {error}
                </div>
              )}

              {loading ? (
                <div style={{ marginTop: 14, background: C.accent, borderRadius: 16, padding: 20, textAlign: "center", border: `1px solid ${C.primaryLight}55` }}>
                  <div style={{ fontSize: 24, display: "inline-block", animation: "spin .9s linear infinite", marginBottom: 8 }}>⟳</div>
                  <p style={{ margin: 0, color: C.primary, fontWeight: 600, fontSize: 14 }}>{STEPS[loadStep]}</p>
                </div>
              ) : (
                <button
                  onClick={analyze}
                  disabled={!image}
                  style={{ width: "100%", marginTop: 14, padding: 16, borderRadius: 14, border: "none", background: image ? C.primary : C.divider, color: image ? "#fff" : C.textLight, fontSize: 15, fontWeight: 700, cursor: image ? "pointer" : "not-allowed", boxShadow: image ? `0 4px 18px ${C.primary}44` : "none", transition: "all .2s" }}
                >
                  {image ? "🔍 Analisar com NutriVision AI" : "Selecione uma imagem"}
                </button>
              )}
            </div>

            {/* Feature cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12, marginTop: 32, maxWidth: 640, marginLeft: "auto", marginRight: "auto" }}>
              {[
                { icon: "🥗", title: "Identificação IA", desc: "Gemini Vision detecta alimentos" },
                { icon: "🖼️", title: "OpenCV", desc: "Filtros, bordas, binarização" },
                { icon: "📊", title: "Histograma", desc: "Análise de luminosidade" },
                { icon: "🎨", title: "HSV + Cores", desc: "Segmentação por cor" },
              ].map(f => (
                <div key={f.title} style={{ background: C.cardBg, borderRadius: 16, border: `1px solid ${C.divider}`, padding: "16px 14px" }}>
                  <span style={{ fontSize: 22 }}>{f.icon}</span>
                  <p style={{ margin: "8px 0 2px", fontWeight: 700, fontSize: 13, color: C.textDark }}>{f.title}</p>
                  <p style={{ margin: 0, fontSize: 12, color: C.textLight }}>{f.desc}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ════════ RESULTADOS ════════ */}
        {result && totals && (
          <div style={{ animation: "fadeUp .45s ease" }}>

            {/* Resumo do prato */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 16, marginBottom: 20, alignItems: "start" }}>
              <div style={{ borderRadius: 18, overflow: "hidden", border: `1.5px solid ${C.divider}` }}>
                <img src={image} alt="Prato" style={{ width: "100%", objectFit: "cover", display: "block", maxHeight: 240 }} />
              </div>
              <div>
                <p style={{ margin: "0 0 5px", fontSize: 10, fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase", color: C.primaryLight }}>Refeição identificada</p>
                <h2 style={{ margin: "0 0 16px", fontSize: 22, fontWeight: 700, color: C.textDark, letterSpacing: "-0.4px", lineHeight: 1.2 }}>
                  {result.meal_label || "Refeição Analisada"}
                </h2>

                {/* Pills macro */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
                  {[
                    { label: "Calorias",     val: `${Math.round(result.totals.kcal)} kcal`, bg: "#FFF8E1", color: "#92400E" },
                    { label: "Proteínas",    val: `${result.totals.protein_g.toFixed(1)}g`,  bg: "#E8F5E9", color: "#1B5E20" },
                    { label: "Carboidratos", val: `${result.totals.carb_g.toFixed(1)}g`,     bg: "#E3F2FD", color: "#0D47A1" },
                    { label: "Gorduras",     val: `${result.totals.fat_g.toFixed(1)}g`,      bg: "#FCE4EC", color: "#880E4F" },
                  ].map(p => (
                    <div key={p.label} style={{ background: p.bg, borderRadius: 10, padding: "7px 12px" }}>
                      <p style={{ margin: 0, fontSize: 9, fontWeight: 700, color: p.color, textTransform: "uppercase", letterSpacing: "0.5px" }}>{p.label}</p>
                      <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: p.color }}>{p.val}</p>
                    </div>
                  ))}
                </div>

                {/* Barra de macros */}
                <p style={{ margin: "0 0 6px", fontSize: 10, fontWeight: 600, color: C.textLight, textTransform: "uppercase", letterSpacing: "1px" }}>Distribuição de macros</p>
                <div style={{ display: "flex", height: 8, borderRadius: 6, overflow: "hidden" }}>
                  {[
                    { val: result.totals.carb_g,    color: "#1E88E5" },
                    { val: result.totals.protein_g, color: C.primary },
                    { val: result.totals.fat_g,     color: "#F4511E" },
                  ].map((m, i) => {
                    const tot = (result.totals.carb_g + result.totals.protein_g + result.totals.fat_g) || 1;
                    return <div key={i} style={{ width: `${(m.val / tot * 100).toFixed(1)}%`, background: m.color, transition: "width 1.2s cubic-bezier(.16,1,.3,1)" }} />;
                  })}
                </div>
                <div style={{ display: "flex", gap: 14, marginTop: 6 }}>
                  {[["#1E88E5", "Carb"], [C.primary, "Prot"], ["#F4511E", "Gord"]].map(([c, l]) => (
                    <div key={l} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: c }} />
                      <span style={{ fontSize: 11, color: C.textLight }}>{l}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ── Abas de resultado ── */}
            <div style={{ display: "flex", gap: 6, overflowX: "auto", marginBottom: 20, paddingBottom: 4 }}>
              {TABS.map(t => (
                <button
                  key={t.id}
                  className="tab-btn"
                  onClick={() => setActiveTab(t.id)}
                  style={{
                    padding: "8px 14px", borderRadius: 10, border: `1.5px solid ${activeTab === t.id ? C.primary : C.divider}`,
                    background: activeTab === t.id ? C.accent : C.cardBg, color: activeTab === t.id ? C.primary : C.textMedium,
                    fontWeight: 600, fontSize: 12, cursor: "pointer", whiteSpace: "nowrap", transition: "all .15s",
                  }}
                >{t.label}</button>
              ))}
            </div>

            {/* ════ ABA: NUTRIÇÃO ════ */}
            {activeTab === "nutrition" && (
              <div style={{ animation: "fadeUp .3s ease" }}>
                {/* Stat cards */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12, marginBottom: 20 }}>
                  <StatCard emoji="🔥" label="Calorias"     value={Math.round(result.totals.kcal)}          unit="kcal" color="#F4511E" max={800} />
                  <StatCard emoji="💪" label="Proteínas"    value={result.totals.protein_g.toFixed(1)}       unit="g"    color={C.primary} max={60} />
                  <StatCard emoji="🌾" label="Carboidratos" value={result.totals.carb_g.toFixed(1)}          unit="g"    color="#1E88E5" max={120} />
                  <StatCard emoji="🧈" label="Gorduras"     value={result.totals.fat_g.toFixed(1)}           unit="g"    color="#F4511E" max={60} />
                </div>

                {/* Tabela de alimentos */}
                <div style={{ background: C.cardBg, borderRadius: 18, border: `1px solid ${C.divider}`, overflow: "hidden", marginBottom: 20, boxShadow: "0 2px 8px rgba(0,0,0,.04)" }}>
                  <div style={{ padding: "14px 20px 10px", borderBottom: `1px solid ${C.divider}`, display: "flex", alignItems: "center", gap: 10 }}>
                    <SectionTitle>Alimentos detectados</SectionTitle>
                    <span style={{ background: C.accent, color: C.primary, fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 20 }}>{result.foods.length} itens</span>
                  </div>
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr style={{ background: "#FAFAFA" }}>
                          {["Alimento", "Peso", "Kcal", "Prot.", "Carb.", "Gord.", "Confiança"].map(h => (
                            <th key={h} style={{ padding: "9px 14px", fontSize: 10, fontWeight: 700, letterSpacing: "1px", textTransform: "uppercase", color: C.textLight, textAlign: "left", borderBottom: `1px solid ${C.divider}`, whiteSpace: "nowrap" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.foods.map((f, i) => (
                          <tr key={i} className="tr-hover" style={{ borderBottom: i < result.foods.length - 1 ? `1px solid ${C.divider}88` : "none" }}>
                            <td style={{ padding: "12px 14px", fontWeight: 600, color: C.textDark, fontSize: 13 }}>{f.name}</td>
                            <td style={{ padding: "12px 14px", color: C.textLight, fontSize: 12, fontFamily: "monospace" }}>{f.weight_g}g</td>
                            <td style={{ padding: "12px 14px", fontWeight: 700, color: "#C0392B", fontSize: 13, fontFamily: "monospace" }}>{Math.round(f.kcal)}</td>
                            <td style={{ padding: "12px 14px", color: C.primary, fontSize: 12, fontFamily: "monospace" }}>{(f.protein_g || 0).toFixed(1)}g</td>
                            <td style={{ padding: "12px 14px", color: "#1E88E5", fontSize: 12, fontFamily: "monospace" }}>{(f.carb_g || 0).toFixed(1)}g</td>
                            <td style={{ padding: "12px 14px", color: C.textMedium, fontSize: 12, fontFamily: "monospace" }}>{(f.fat_g || 0).toFixed(1)}g</td>
                            <td style={{ padding: "12px 14px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <div style={{ width: 40, height: 5, background: C.divider, borderRadius: 3, overflow: "hidden" }}>
                                  <div style={{ width: `${f.confidence || 80}%`, height: "100%", background: (f.confidence || 80) >= 90 ? C.primaryLight : (f.confidence || 80) >= 75 ? "#F59E0B" : "#EF4444", borderRadius: 3 }} />
                                </div>
                                <span style={{ fontSize: 10, color: C.textLight }}>{f.confidence || 80}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                        <tr style={{ background: C.accent }}>
                          <td style={{ padding: "10px 14px", fontWeight: 700, color: C.textDark, fontSize: 12 }}>Total</td>
                          <td style={{ padding: "10px 14px", color: C.textMedium, fontSize: 12 }}>—</td>
                          <td style={{ padding: "10px 14px", fontWeight: 700, color: "#C0392B", fontSize: 13, fontFamily: "monospace" }}>{Math.round(result.totals.kcal)}</td>
                          <td style={{ padding: "10px 14px", fontWeight: 700, color: C.primary, fontSize: 12, fontFamily: "monospace" }}>{result.totals.protein_g.toFixed(1)}g</td>
                          <td style={{ padding: "10px 14px", fontWeight: 700, color: "#1E88E5", fontSize: 12, fontFamily: "monospace" }}>{result.totals.carb_g.toFixed(1)}g</td>
                          <td style={{ padding: "10px 14px", fontWeight: 700, color: C.textMedium, fontSize: 12, fontFamily: "monospace" }}>{result.totals.fat_g.toFixed(1)}g</td>
                          <td />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Dica nutricional */}
                {result.tips && (
                  <div style={{ background: `linear-gradient(135deg, ${C.primary} 0%, #40916C 100%)`, borderRadius: 20, padding: "20px 22px", display: "flex", gap: 14, boxShadow: `0 6px 20px ${C.primary}44` }}>
                    <div style={{ fontSize: 28, flexShrink: 0 }}>💡</div>
                    <div>
                      <div style={{ display: "inline-block", background: "rgba(255,255,255,.18)", borderRadius: 20, padding: "3px 10px", marginBottom: 8 }}>
                        <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: "#fff", letterSpacing: "1px", textTransform: "uppercase" }}>Dica Nutricional · IA</p>
                      </div>
                      <p style={{ margin: 0, fontSize: 14, color: "#fff", lineHeight: 1.65 }}>{result.tips}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ════ ABA: FILTROS (Etapa 2) ════ */}
            {activeTab === "filters" && cv?.cv_available && (
              <div style={{ animation: "fadeUp .3s ease" }}>
                <div style={{ background: C.cardBg, borderRadius: 18, border: `1px solid ${C.divider}`, padding: 20, marginBottom: 16 }}>
                  <SectionTitle>Etapa 2 – Processamento de Imagem com OpenCV</SectionTitle>
                  <p style={{ margin: "0 0 16px", fontSize: 13, color: C.textMedium, lineHeight: 1.6 }}>
                    Aplicação de filtros clássicos de visão computacional: escala de cinza, Gaussian Blur para redução de ruído,
                    detecção de bordas com algoritmo Canny, unsharp mask para nitidez e ajuste de brilho/contraste.
                  </p>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
                    <ProcessedImg b64={cv.original_b64} label="Original" badge="Imagem de entrada" />
                    <ProcessedImg b64={cv.filters?.gray}   label="Escala de Cinza" badge="cv2.cvtColor → GRAY" />
                    <ProcessedImg b64={cv.filters?.blur}   label="Gaussian Blur" badge="Kernel 15×15, σ=0" />
                    <ProcessedImg b64={cv.filters?.edges}  label="Bordas (Canny)" badge="Threshold 50/150" />
                    <ProcessedImg b64={cv.filters?.sharp}  label="Nitidez" badge="Unsharp mask α=1.5" />
                    <ProcessedImg b64={cv.filters?.bright} label="Brilho/Contraste" badge="α=1.2 β=30" />
                  </div>
                </div>
              </div>
            )}
            {activeTab === "filters" && !cv?.cv_available && <CvUnavailable />}

            {/* ════ ABA: CORES / HSV (Etapa 3) ════ */}
            {activeTab === "colors" && cv?.cv_available && (
              <div style={{ animation: "fadeUp .3s ease" }}>
                <div style={{ background: C.cardBg, borderRadius: 18, border: `1px solid ${C.divider}`, padding: 20, marginBottom: 16 }}>
                  <SectionTitle>Etapa 3 – Análise de Cores e Conversão HSV</SectionTitle>
                  <p style={{ margin: "0 0 16px", fontSize: 13, color: C.textMedium, lineHeight: 1.6 }}>
                    Separação dos canais RGB, conversão para espaço HSV (Hue, Saturation, Value) e criação de máscaras
                    de cor para identificar regiões de vegetais (verde) e proteínas/molhos (vermelho/laranja).
                  </p>

                  {/* Métricas HSV */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 16 }}>
                    {[
                      { label: "Hue médio", value: `${cv.colors?.hsv_h_mean}°`, desc: "Matiz dominante" },
                      { label: "Saturação", value: `${cv.colors?.hsv_s_mean}`, desc: "Intensidade da cor" },
                      { label: "Valor (V)",  value: `${cv.colors?.hsv_v_mean}`, desc: "Brilho/luminosidade" },
                    ].map(m => (
                      <div key={m.label} style={{ background: C.accent, borderRadius: 12, padding: "12px 14px" }}>
                        <p style={{ margin: "0 0 2px", fontSize: 10, fontWeight: 700, color: C.primary, textTransform: "uppercase", letterSpacing: "0.5px" }}>{m.label}</p>
                        <p style={{ margin: "0 0 2px", fontSize: 20, fontWeight: 700, color: C.textDark }}>{m.value}</p>
                        <p style={{ margin: 0, fontSize: 11, color: C.textLight }}>{m.desc}</p>
                      </div>
                    ))}
                  </div>

                  {/* Perfil de cor */}
                  {cv.colors?.color_profile && (
                    <div style={{ background: "#FFF8E1", border: "1px solid #FDE68A", borderRadius: 12, padding: "10px 14px", marginBottom: 16 }}>
                      <p style={{ margin: 0, fontSize: 13, color: "#92400E", fontWeight: 600 }}>🎨 {cv.colors.color_profile}</p>
                    </div>
                  )}

                  {/* Imagens */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12 }}>
                    <ProcessedImg b64={cv.colors?.channel_r}  label="Canal R (Vermelho)" badge="Separação RGB" />
                    <ProcessedImg b64={cv.colors?.channel_g}  label="Canal G (Verde)"    badge="Separação RGB" />
                    <ProcessedImg b64={cv.colors?.channel_b}  label="Canal B (Azul)"     badge="Separação RGB" />
                    <ProcessedImg b64={cv.colors?.mask_green} label="Máscara Verde"       badge="HSV [35–85]" />
                    <ProcessedImg b64={cv.colors?.mask_red}   label="Máscara Vermelha"    badge="HSV [0–20]" />
                  </div>
                </div>
              </div>
            )}
            {activeTab === "colors" && !cv?.cv_available && <CvUnavailable />}

            {/* ════ ABA: HISTOGRAMA (Etapa 4) ════ */}
            {activeTab === "histogram" && cv?.cv_available && (
              <div style={{ animation: "fadeUp .3s ease" }}>
                <div style={{ background: C.cardBg, borderRadius: 18, border: `1px solid ${C.divider}`, padding: 20, marginBottom: 16 }}>
                  <SectionTitle>Etapa 4 – Histograma e Análise de Luminosidade</SectionTitle>
                  <p style={{ margin: "0 0 16px", fontSize: 13, color: C.textMedium, lineHeight: 1.6 }}>
                    O histograma mostra a distribuição de intensidade dos pixels (0=preto, 255=branco).
                    Permite detectar excesso de brilho, subexposição e avaliar a qualidade da iluminação da imagem.
                  </p>

                  {/* Métricas */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 10, marginBottom: 20 }}>
                    {[
                      { label: "Brilho médio",   value: cv.histogram?.mean_brightness, unit: "/255", color: "#F59E0B" },
                      { label: "Desvio padrão",  value: cv.histogram?.std_brightness,  unit: "",     color: "#6366F1" },
                      { label: "% Superexposto", value: cv.histogram?.overexposed_pct,  unit: "%",    color: "#EF4444" },
                      { label: "% Subexposto",   value: cv.histogram?.underexposed_pct, unit: "%",    color: "#64748B" },
                    ].map(m => (
                      <div key={m.label} style={{ background: C.accent, borderRadius: 12, padding: "12px 14px" }}>
                        <p style={{ margin: "0 0 2px", fontSize: 10, fontWeight: 700, color: C.textLight, textTransform: "uppercase" }}>{m.label}</p>
                        <p style={{ margin: 0, fontSize: 20, fontWeight: 700, color: m.color }}>{m.value}{m.unit}</p>
                      </div>
                    ))}
                  </div>

                  {/* Alerta de iluminação */}
                  {cv.histogram?.brightness_label && (
                    <div style={{ background: C.accent, border: `1px solid ${C.primaryLight}`, borderRadius: 12, padding: "10px 14px", marginBottom: 20 }}>
                      <p style={{ margin: 0, fontSize: 13, color: C.primary, fontWeight: 600 }}>{cv.histogram.brightness_label}</p>
                    </div>
                  )}

                  {/* Gráficos */}
                  <HistogramBar data={cv.histogram?.luminosity_hist} color="#718096" label="Histograma de Luminosidade (escala de cinza)" />
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
                    <HistogramBar data={cv.histogram?.channels?.red}   color="#EF4444" label="Canal Vermelho" />
                    <HistogramBar data={cv.histogram?.channels?.green} color="#22C55E" label="Canal Verde" />
                    <HistogramBar data={cv.histogram?.channels?.blue}  color="#3B82F6" label="Canal Azul" />
                  </div>
                </div>
              </div>
            )}
            {activeTab === "histogram" && !cv?.cv_available && <CvUnavailable />}

            {/* ════ ABA: SEGMENTAÇÃO (Etapa 5) ════ */}
            {activeTab === "segment" && cv?.cv_available && (
              <div style={{ animation: "fadeUp .3s ease" }}>
                <div style={{ background: C.cardBg, borderRadius: 18, border: `1px solid ${C.divider}`, padding: 20, marginBottom: 16 }}>
                  <SectionTitle>Etapa 5 – Segmentação e Binarização</SectionTitle>
                  <p style={{ margin: "0 0 16px", fontSize: 13, color: C.textMedium, lineHeight: 1.6 }}>
                    Aplicação de threshold automático (Otsu) e adaptativo para binarização da imagem.
                    Detecção de contornos para separar regiões/objetos e segmentação por K-means (4 clusters de cor).
                  </p>

                  {cv.segmentation?.n_regions !== undefined && (
                    <div style={{ background: C.accent, borderRadius: 12, padding: "10px 14px", marginBottom: 16, display: "inline-block" }}>
                      <p style={{ margin: 0, fontSize: 13, color: C.primary, fontWeight: 600 }}>
                        ✅ {cv.segmentation.n_regions} regiões detectadas por contorno
                      </p>
                    </div>
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
                    <ProcessedImg b64={cv.original_b64}               label="Original"          badge="Referência" />
                    <ProcessedImg b64={cv.segmentation?.thresh_otsu}  label="Threshold Otsu"    badge="Binarização automática" />
                    <ProcessedImg b64={cv.segmentation?.thresh_adapt} label="Threshold Adaptativo" badge="Iluminação irregular" />
                    <ProcessedImg b64={cv.segmentation?.contours}     label="Contornos"         badge="Separação de objetos" />
                    <ProcessedImg b64={cv.segmentation?.kmeans}       label="K-means (k=4)"     badge="Segmentação por cor" />
                  </div>
                </div>
              </div>
            )}
            {activeTab === "segment" && !cv?.cv_available && <CvUnavailable />}

            {/* ════ ABA: IA (Etapa 6) ════ */}
            {activeTab === "ai" && (
              <div style={{ animation: "fadeUp .3s ease" }}>
                <div style={{ background: C.cardBg, borderRadius: 18, border: `1px solid ${C.divider}`, padding: 20, marginBottom: 16 }}>
                  <SectionTitle>Etapa 6 – Inteligência Artificial</SectionTitle>
                  <p style={{ margin: "0 0 16px", fontSize: 13, color: C.textMedium, lineHeight: 1.6 }}>
                    A NutriVision utiliza o modelo <strong>Google Gemini 2.0 Flash Vision</strong>, uma rede neural multimodal CNN
                    que combina processamento de linguagem natural e visão computacional para identificar alimentos
                    e estimar valores nutricionais diretamente a partir da imagem.
                  </p>

                  {/* Cards de info */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginBottom: 20 }}>
                    {[
                      { icon: "🧠", label: "Modelo", value: result.ai_model || "Google Gemini Vision" },
                      { icon: "⚙️", label: "Técnica", value: result.technique || "CNN Multimodal" },
                      { icon: "🎯", label: "Alimentos detectados", value: `${result.count} itens` },
                      { icon: result.demo ? "🟡" : "🟢", label: "Modo", value: result.demo ? "Demo (dados exemplo)" : "Produção (API real)" },
                    ].map(c => (
                      <div key={c.label} style={{ background: C.accent, borderRadius: 14, padding: "14px 16px" }}>
                        <p style={{ margin: "0 0 4px", fontSize: 22 }}>{c.icon}</p>
                        <p style={{ margin: "0 0 2px", fontSize: 10, fontWeight: 700, color: C.primary, textTransform: "uppercase", letterSpacing: "0.5px" }}>{c.label}</p>
                        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: C.textDark }}>{c.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Como funciona */}
                  <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 14, padding: 16 }}>
                    <p style={{ margin: "0 0 10px", fontWeight: 700, color: C.primary, fontSize: 13 }}>🔍 Como o sistema identifica objetos</p>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {[
                        "1. Imagem convertida para base64 e enviada ao backend Flask",
                        "2. OpenCV processa a imagem (filtros, histograma, segmentação)",
                        "3. Imagem + prompt são enviados à API Gemini Vision",
                        "4. Gemini (CNN multimodal) analisa padrões visuais de alimentos",
                        "5. Modelo retorna JSON estruturado com cada alimento e seus macros",
                        "6. Frontend React exibe resultados com gráficos interativos",
                      ].map((s, i) => (
                        <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                          <div style={{ width: 20, height: 20, borderRadius: "50%", background: C.primary, color: "#fff", fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
                          <p style={{ margin: 0, fontSize: 12, color: C.textMedium, lineHeight: 1.5 }}>{s.replace(/^\d+\. /, "")}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Ações rápidas */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginTop: 20 }}>
              {[
                { icon: "🔄", label: "Nova\nAnálise", fn: reset },
                { icon: "📋", label: "Copiar\nResumo", fn: () => {
                  const t = `NutriVision · ${result.meal_label}\nCalorias: ${Math.round(result.totals.kcal)} kcal | Prot: ${result.totals.protein_g.toFixed(1)}g | Carb: ${result.totals.carb_g.toFixed(1)}g | Gord: ${result.totals.fat_g.toFixed(1)}g`;
                  navigator.clipboard.writeText(t);
                }},
                { icon: "📊", label: "Ver\nHistograma", fn: () => setActiveTab("histogram") },
              ].map((a, i) => (
                <button key={i} onClick={a.fn} style={{ background: C.cardBg, border: `1px solid ${C.divider}`, borderRadius: 16, padding: "16px 8px", cursor: "pointer", textAlign: "center", transition: "border-color .15s" }}>
                  <div style={{ fontSize: 22, marginBottom: 6 }}>{a.icon}</div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: C.textMedium, lineHeight: 1.3, whiteSpace: "pre-line" }}>{a.label}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer style={{ textAlign: "center", padding: 20, color: C.textLight, fontSize: 11, borderTop: `1px solid ${C.divider}` }}>
        NutriVision · Pipeline: OpenCV + Gemini Vision AI · Computação Gráfica 2026
      </footer>
    </div>
  );
}

// ── Aviso quando OpenCV não está instalado ─────────────────────────────────
function CvUnavailable() {
  return (
    <div style={{ background: "#FEF0EE", border: "1px solid #FBCAB9", borderRadius: 16, padding: 24, textAlign: "center" }}>
      <p style={{ margin: "0 0 8px", fontSize: 24 }}>⚠️</p>
      <p style={{ margin: "0 0 6px", fontWeight: 700, color: "#8B2214", fontSize: 15 }}>OpenCV não instalado no servidor</p>
      <p style={{ margin: 0, fontSize: 13, color: "#8B2214" }}>
        Execute: <code>pip install opencv-python numpy</code> e reinicie o backend Flask.
      </p>
    </div>
  );
}
