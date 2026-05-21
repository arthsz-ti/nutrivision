"""
NutriVision - Backend Flask
Pipeline completo de Processamento de Imagem e IA

Etapas implementadas:
  1. Aquisição de imagem (upload / webcam base64)
  2. Processamento de imagem (cinza, blur, bordas, brilho/contraste)
  3. Análise de cores (RGB→HSV, separação de canais, máscaras)
  4. Histograma (geração, análise de luminosidade, excesso de brilho)
  5. Segmentação e binarização (threshold, máscaras binárias)
  6. Inteligência Artificial (OpenRouter – modelo de visão)
  7. Resultado final com relatório completo
"""

import os, base64, json, random, time, io
from wsgiref import headers
import numpy as np
import requests
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv

# ── OpenCV importado com fallback amigável ───────────────────────────────────
try:
    import cv2
    CV2_AVAILABLE = True
except ImportError:
    CV2_AVAILABLE = False

# ── Pillow para conversão de bytes → numpy ───────────────────────────────────
try:
    from PIL import Image as PILImage
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

load_dotenv()
app = Flask(__name__)
CORS(app)

# ── Configurações ─────────────────────────────────────────────────────────────
DEMO_MODE         = os.getenv("DEMO_MODE", "True").lower() == "true"
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_URL    = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_MODEL  = "google/gemini-2.0-flash-lite-001"

PROMPT = """Você é um nutricionista especializado em análise visual de alimentos brasileiros.
Analise esta imagem de refeição e identifique TODOS os alimentos visíveis.

Responda SOMENTE com JSON válido, sem markdown, sem texto extra:
{"foods":[{"name":"nome em português","weight_g":150,"kcal":200,"protein_g":10,"carb_g":25,"fat_g":5,"confidence":90}],"tips":"Dica nutricional em 2-3 frases em português sobre esta refeição.","meal_label":"Nome curto da refeição em português"}"""

# ── Dados de demonstração ─────────────────────────────────────────────────────
DEMO_MEALS = [
    {
        "meal_label": "Prato Brasileiro Típico",
        "foods": [
            {"name": "Arroz branco cozido", "weight_g": 180, "kcal": 234, "protein_g": 4.3,  "carb_g": 51.5, "fat_g": 0.4,  "confidence": 97},
            {"name": "Feijão carioca",      "weight_g": 130, "kcal": 130, "protein_g": 8.5,  "carb_g": 23.8, "fat_g": 0.5,  "confidence": 95},
            {"name": "Bife grelhado",       "weight_g": 120, "kcal": 222, "protein_g": 26.4, "carb_g": 0.0,  "fat_g": 12.6, "confidence": 91},
            {"name": "Couve refogada",      "weight_g":  60, "kcal":  38, "protein_g": 2.4,  "carb_g": 4.1,  "fat_g": 1.8,  "confidence": 88},
            {"name": "Farofa de manteiga",  "weight_g":  40, "kcal":  97, "protein_g": 1.0,  "carb_g": 15.6, "fat_g": 3.4,  "confidence": 83},
        ],
        "tips": "Prato equilibrado com boas fontes de proteína e carboidrato complexo. Considere reduzir a farofa para diminuir o sódio. A couve é excelente fonte de ferro e vitamina C.",
    },
    {
        "meal_label": "Salada Fitness",
        "foods": [
            {"name": "Alface americana", "weight_g":  80, "kcal":  11, "protein_g": 0.8,  "carb_g": 1.6, "fat_g": 0.1,  "confidence": 96},
            {"name": "Frango grelhado",  "weight_g": 150, "kcal": 248, "protein_g": 37.0, "carb_g": 0.0, "fat_g": 9.8,  "confidence": 94},
            {"name": "Tomate cereja",    "weight_g":  70, "kcal":  14, "protein_g": 0.7,  "carb_g": 3.1, "fat_g": 0.1,  "confidence": 98},
            {"name": "Cenoura ralada",   "weight_g":  50, "kcal":  20, "protein_g": 0.5,  "carb_g": 4.7, "fat_g": 0.1,  "confidence": 90},
            {"name": "Azeite de oliva",  "weight_g":  10, "kcal":  88, "protein_g": 0.0,  "carb_g": 0.0, "fat_g": 10.0, "confidence": 79},
        ],
        "tips": "Refeição rica em proteína magra e baixo índice glicêmico, ideal para quem busca emagrecimento saudável. O azeite fornece gorduras boas que auxiliam na absorção de vitaminas das verduras.",
    },
    {
        "meal_label": "Café da Manhã Reforçado",
        "foods": [
            {"name": "Pão francês",          "weight_g":  50, "kcal": 134, "protein_g": 4.3, "carb_g": 26.6, "fat_g": 0.6, "confidence": 97},
            {"name": "Ovo mexido",           "weight_g":  80, "kcal": 129, "protein_g": 9.6, "carb_g": 1.6,  "fat_g": 9.2, "confidence": 93},
            {"name": "Mamão papaia",         "weight_g": 120, "kcal":  46, "protein_g": 0.7, "carb_g": 11.9, "fat_g": 0.1, "confidence": 91},
            {"name": "Queijo minas frescal", "weight_g":  40, "kcal":  48, "protein_g": 5.7, "carb_g": 0.8,  "fat_g": 2.4, "confidence": 85},
            {"name": "Café com leite",       "weight_g": 200, "kcal":  52, "protein_g": 2.8, "carb_g": 5.0,  "fat_g": 1.8, "confidence": 80},
        ],
        "tips": "Café da manhã balanceado com proteína, carboidrato e fruta natural. O ovo é uma das proteínas mais completas. Evite adicionar açúcar ao café para reduzir o índice glicêmico.",
    },
]


# ══════════════════════════════════════════════════════════════════════════════
# PIPELINE DE PROCESSAMENTO DE IMAGEM (OpenCV)
# ══════════════════════════════════════════════════════════════════════════════

def bytes_to_cv2(img_bytes: bytes):
    """Converte bytes de imagem para array NumPy BGR (OpenCV)."""
    arr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    return img


def cv2_to_b64(img_bgr) -> str:
    """Codifica imagem OpenCV (BGR) para JPEG base64."""
    _, buf = cv2.imencode(".jpg", img_bgr, [cv2.IMWRITE_JPEG_QUALITY, 85])
    return base64.standard_b64encode(buf.tobytes()).decode()


# ── ETAPA 2: Processamento de imagem ─────────────────────────────────────────
def apply_filters(img_bgr):
    """
    Aplica pipeline de filtros de processamento de imagem:
    - Escala de cinza
    - Gaussian Blur (redução de ruído)
    - Detecção de bordas (Canny)
    - Nitidez (unsharp mask)
    - Ajuste de brilho e contraste
    Retorna dict com versões processadas em base64.
    """
    # Escala de cinza
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    gray_bgr = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)  # 3ch para exibição

    # Gaussian Blur (redução de ruído)
    blurred = cv2.GaussianBlur(img_bgr, (15, 15), 0)

    # Detecção de bordas – Canny
    edges = cv2.Canny(gray, 50, 150)
    edges_bgr = cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)

    # Nitidez via unsharp mask
    gaussian = cv2.GaussianBlur(img_bgr, (0, 0), 3)
    sharp = cv2.addWeighted(img_bgr, 1.5, gaussian, -0.5, 0)

    # Ajuste de brilho e contraste (alpha=contraste, beta=brilho)
    bright = cv2.convertScaleAbs(img_bgr, alpha=1.2, beta=30)

    return {
        "gray":    cv2_to_b64(gray_bgr),
        "blur":    cv2_to_b64(blurred),
        "edges":   cv2_to_b64(edges_bgr),
        "sharp":   cv2_to_b64(sharp),
        "bright":  cv2_to_b64(bright),
    }


# ── ETAPA 3: Análise de cores ─────────────────────────────────────────────────
def analyze_colors(img_bgr):
    """
    Conversão RGB→HSV, separação de canais, análise de saturação/hue/brilho.
    Retorna métricas e visualizações base64.
    """
    # RGB (OpenCV usa BGR internamente)
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)

    # Canais RGB separados
    r, g, b = cv2.split(img_rgb)
    zeros = np.zeros_like(r)
    ch_r = cv2.merge([r, zeros, zeros])
    ch_g = cv2.merge([zeros, g, zeros])
    ch_b = cv2.merge([zeros, zeros, b])

    # Conversão para HSV
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    h, s, v = cv2.split(hsv)

    # Máscara de cor verde (alimentos vegetais)
    lower_green = np.array([35, 40, 40])
    upper_green = np.array([85, 255, 255])
    mask_green  = cv2.inRange(hsv, lower_green, upper_green)
    green_result = cv2.bitwise_and(img_bgr, img_bgr, mask=mask_green)

    # Máscara de cor vermelha/laranja (carnes, molhos)
    lower_red = np.array([0, 80, 80])
    upper_red = np.array([20, 255, 255])
    mask_red  = cv2.inRange(hsv, lower_red, upper_red)
    red_result = cv2.bitwise_and(img_bgr, img_bgr, mask=mask_red)

    # Métricas médias de HSV
    mean_h = float(np.mean(h))
    mean_s = float(np.mean(s))
    mean_v = float(np.mean(v))

    # Classificação de dominância de cor
    color_profile = classify_color_profile(mean_h, mean_s, mean_v)

    return {
        "channel_r":   cv2_to_b64(cv2.cvtColor(ch_r, cv2.COLOR_RGB2BGR)),
        "channel_g":   cv2_to_b64(cv2.cvtColor(ch_g, cv2.COLOR_RGB2BGR)),
        "channel_b":   cv2_to_b64(cv2.cvtColor(ch_b, cv2.COLOR_RGB2BGR)),
        "mask_green":  cv2_to_b64(green_result),
        "mask_red":    cv2_to_b64(red_result),
        "hsv_h_mean":  round(mean_h, 1),
        "hsv_s_mean":  round(mean_s, 1),
        "hsv_v_mean":  round(mean_v, 1),
        "color_profile": color_profile,
    }


def classify_color_profile(h, s, v):
    """Interpreta HSV médio e classifica o perfil de cor do prato."""
    if s < 50:
        return "Prato com baixa saturação (cores neutras/processadas)"
    if v > 200:
        return "Imagem muito clara – possível excesso de iluminação"
    if v < 60:
        return "Imagem escura – pouca iluminação"
    if 25 <= h <= 85:
        return "Dominância de tons verdes/amarelos – presença de vegetais"
    if h < 25 or h > 160:
        return "Dominância de tons quentes (vermelhos/laranjas) – proteínas ou molhos"
    return "Perfil de cor equilibrado e diversificado"


# ── ETAPA 4: Histograma ───────────────────────────────────────────────────────
def compute_histogram(img_bgr):
    """
    Gera histograma de intensidade e analisa luminosidade.
    Retorna dados de histograma por canal e métricas de iluminação.
    """
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    # Histograma de luminosidade (256 bins)
    hist = cv2.calcHist([gray], [0], None, [256], [0, 256])
    hist_flat = hist.flatten().tolist()

    # Métricas de iluminação
    mean_brightness  = float(np.mean(gray))
    std_brightness   = float(np.std(gray))
    overexposed_pct  = float(np.sum(gray > 240) / gray.size * 100)
    underexposed_pct = float(np.sum(gray < 15)  / gray.size * 100)

    # Interpretação
    if overexposed_pct > 10:
        brightness_label = "⚠️ Excesso de brilho – pode prejudicar a análise"
    elif underexposed_pct > 10:
        brightness_label = "⚠️ Imagem muito escura – iluminação insuficiente"
    elif 90 < mean_brightness < 180:
        brightness_label = "✅ Iluminação adequada para análise"
    else:
        brightness_label = "🔆 Iluminação moderada"

    # Histograma por canal BGR
    channels_hist = {}
    for i, color_name in enumerate(["blue", "green", "red"]):
        ch_hist = cv2.calcHist([img_bgr], [i], None, [64], [0, 256])
        channels_hist[color_name] = ch_hist.flatten().tolist()

    return {
        "luminosity_hist":   hist_flat,
        "mean_brightness":   round(mean_brightness, 1),
        "std_brightness":    round(std_brightness, 1),
        "overexposed_pct":   round(overexposed_pct, 2),
        "underexposed_pct":  round(underexposed_pct, 2),
        "brightness_label":  brightness_label,
        "channels":          channels_hist,
    }


# ── ETAPA 5: Segmentação e binarização ───────────────────────────────────────
def segment_image(img_bgr):
    """
    Aplica threshold adaptativo, segmentação por watershed simplificado
    e extração de regiões (contornos) para separação de objetos.
    """
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    # Threshold simples (Otsu) – binarização automática
    _, thresh_otsu = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    # Threshold adaptativo (melhor para iluminação irregular)
    thresh_adapt = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 11, 2
    )

    # Detecção de contornos (separação de objetos/regiões)
    contours, _ = cv2.findContours(thresh_otsu, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contour_img  = img_bgr.copy()
    # Filtrar contornos grandes (possíveis alimentos)
    large_contours = [c for c in contours if cv2.contourArea(c) > 500]
    cv2.drawContours(contour_img, large_contours, -1, (0, 255, 0), 2)

    # Segmentação por cor (K-means simplificado com 4 clusters)
    k_seg = kmeans_segment(img_bgr, k=4)

    return {
        "thresh_otsu":  cv2_to_b64(cv2.cvtColor(thresh_otsu, cv2.COLOR_GRAY2BGR)),
        "thresh_adapt": cv2_to_b64(cv2.cvtColor(thresh_adapt, cv2.COLOR_GRAY2BGR)),
        "contours":     cv2_to_b64(contour_img),
        "kmeans":       cv2_to_b64(k_seg),
        "n_regions":    len(large_contours),
    }


def kmeans_segment(img_bgr, k=4):
    """Segmentação por K-means para agrupar regiões de cor similar."""
    data = img_bgr.reshape((-1, 3)).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 0.5)
    _, labels, centers = cv2.kmeans(data, k, None, criteria, 5, cv2.KMEANS_RANDOM_CENTERS)
    centers   = np.uint8(centers)
    segmented = centers[labels.flatten()].reshape(img_bgr.shape)
    return segmented


# ══════════════════════════════════════════════════════════════════════════════
# HELPERS
# ══════════════════════════════════════════════════════════════════════════════

def build_totals(foods):
    return {
        "kcal":      round(sum(f["kcal"]      for f in foods), 1),
        "weight_g":  round(sum(f["weight_g"]  for f in foods), 1),
        "protein_g": round(sum(f["protein_g"] for f in foods), 1),
        "carb_g":    round(sum(f["carb_g"]    for f in foods), 1),
        "fat_g":     round(sum(f["fat_g"]     for f in foods), 1),
    }


def run_cv_pipeline(img_bytes: bytes) -> dict:
    """
    Executa todo o pipeline de visão computacional e retorna resultados.
    Se OpenCV não estiver disponível, retorna flags vazias.
    """
    if not CV2_AVAILABLE:
        return {"cv_available": False}

    img_bgr = bytes_to_cv2(img_bytes)
    if img_bgr is None:
        return {"cv_available": False, "error": "Imagem não decodificada"}

    h_img, w_img = img_bgr.shape[:2]
    # Redimensionar para processamento se muito grande
    if max(h_img, w_img) > 1200:
        scale  = 1200 / max(h_img, w_img)
        img_bgr = cv2.resize(img_bgr, None, fx=scale, fy=scale)

    return {
        "cv_available": True,
        "image_size":   {"width": img_bgr.shape[1], "height": img_bgr.shape[0]},
        "filters":      apply_filters(img_bgr),
        "colors":       analyze_colors(img_bgr),
        "histogram":    compute_histogram(img_bgr),
        "segmentation": segment_image(img_bgr),
        "original_b64": cv2_to_b64(img_bgr),
    }


# ══════════════════════════════════════════════════════════════════════════════
# ROTAS FLASK
# ══════════════════════════════════════════════════════════════════════════════

@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve(path):
    dist = os.path.join(os.path.dirname(__file__), "..", "dist")
    if path and os.path.exists(os.path.join(dist, path)):
        return send_from_directory(dist, path)
    return send_from_directory(dist, "index.html")


@app.route("/api/analyze", methods=["POST"])
def analyze():
    """
    Endpoint principal: recebe imagem, executa pipeline CV e chama IA.
    Retorna análise nutricional + resultados de processamento de imagem.
    """
    if "image" not in request.files:
        return jsonify({"error": "Nenhuma imagem enviada"}), 400

    file      = request.files["image"]
    img_bytes = file.read()

    # ── Pipeline de Visão Computacional (independente do modo IA) ───────────
    cv_results = run_cv_pipeline(img_bytes)

    # ── Modo Demo ─────────────────────────────────────────────────────────────
    if DEMO_MODE:
        time.sleep(1.5)
        meal = random.choice(DEMO_MEALS)
        return jsonify({
            "demo":        True,
            "meal_label":  meal["meal_label"],
            "count":       len(meal["foods"]),
            "foods":       meal["foods"],
            "tips":        meal["tips"],
            "totals":      build_totals(meal["foods"]),
            "cv":          cv_results,
            "ai_model":    "Google Gemini Vision (DEMO)",
            "technique":   "CNN multimodal – classificação e geração de texto",
        })

    # ── Modo Real (OpenRouter Vision) ─────────────────────────────────────────
    if not OPENROUTER_API_KEY:
        return jsonify({
            "error": "OPENROUTER_API_KEY não configurada. Defina DEMO_MODE=True no .env para testar."
        }), 500

    b64        = base64.standard_b64encode(img_bytes).decode()
    media_type = file.content_type or "image/jpeg"

    payload = {
        "model": OPENROUTER_MODEL,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": PROMPT},
                    {"type": "image_url", "image_url": {
                        "url": f"data:{media_type};base64,{b64}"
                    }},
                ],
            }
        ],
        "temperature": 0.2,
        "max_tokens": 1024,
    }

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "NutriVision",
    }

    resp = requests.post(OPENROUTER_URL, headers=headers, json=payload, timeout=30)
    
    print("STATUS:", resp.status_code)
    print("RESPOSTA:", resp.text[:500])

    if not resp.ok:
        return jsonify({"error": f"Erro OpenRouter {resp.status_code}: {resp.text[:300]}"}), 500

    text = resp.json()["choices"][0]["message"]["content"]
    text = text.replace("```json", "").replace("```", "").strip()

    try:
        result = json.loads(text)
    except json.JSONDecodeError:
        return jsonify({"error": "Falha ao interpretar resposta da IA"}), 500

    foods = result.get("foods", [])
    return jsonify({
        "demo":       False,
        "meal_label": result.get("meal_label", "Refeição Analisada"),
        "count":      len(foods),
        "foods":      foods,
        "tips":       result.get("tips", ""),
        "totals":     build_totals(foods),
        "cv":         cv_results,
        "ai_model":   "OpenRouter – Gemini 2.0 Flash Vision",
        "technique":  "CNN multimodal – classificação visual e geração de texto",
    })


@app.route("/api/cv-status")
def cv_status():
    """Informa se OpenCV está disponível no servidor."""
    return jsonify({
        "opencv":  CV2_AVAILABLE,
        "pillow":  PIL_AVAILABLE,
        "version": cv2.__version__ if CV2_AVAILABLE else None,
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)
