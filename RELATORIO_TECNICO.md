# NutriVision — Relatório Técnico
### Sistema Inteligente de Análise Nutricional com Visão Computacional e IA
**Disciplina:** Processamento de Imagem e Vídeo com Inteligência Artificial  
**Data:** 21/05/2026

---

## Equipe

| Nome | RA | Responsabilidade |
|------|----|-----------------|
| Arthur Saraiva de Souza | 2404043 | Estrutura do projeto, configuração do ambiente |
| Augusto dos Santos Barbosa | 2403301 | Processamento de imagem, filtros OpenCV |
| Bruno Lombardo Souza | 2407753 | Histograma, HSV, análise de cor, segmentação |
| Lucas Campos Citolino | 2400533 | Implementação IA (Gemini Vision), integração |
| Lucas Gobbo Cruz | 2406898 | Interface gráfica React, dashboard |

---

## a) Explique o pipeline do sistema

O sistema NutriVision executa um pipeline de 7 etapas integradas:

**Etapa 1 – Aquisição de Imagem:** O usuário envia uma foto de sua refeição via interface web (upload de arquivo ou captura por webcam). A imagem é recebida pelo backend Flask através de um formulário multipart/form-data no endpoint `/api/analyze`.

**Etapa 2 – Processamento de Imagem (OpenCV):** A imagem em bytes é decodificada com `cv2.imdecode()` e processada com os seguintes filtros:
- Conversão para escala de cinza (`cv2.cvtColor → GRAY`)
- Suavização com Gaussian Blur (kernel 15×15)
- Detecção de bordas com algoritmo Canny (thresholds 50/150)
- Nitidez via unsharp mask (peso α=1.5)
- Ajuste de brilho e contraste (`cv2.convertScaleAbs`)

**Etapa 3 – Análise de Cores:** Conversão do espaço RGB para HSV com `cv2.cvtColor(BGR2HSV)`, separação dos três canais RGB e geração de máscaras de cor para detectar regiões verdes (vegetais) e vermelhas/laranjas (proteínas), usando `cv2.inRange()`.

**Etapa 4 – Histograma:** Geração do histograma de luminosidade (`cv2.calcHist`) com 256 bins e análise quantitativa de brilho médio, desvio padrão, percentual de pixels superexpostos (>240) e subexpostos (<15). Alertas automáticos são gerados quando a qualidade de iluminação pode prejudicar a análise.

**Etapa 5 – Segmentação e Binarização:** Aplicação de threshold automático de Otsu (`THRESH_OTSU`) e threshold adaptativo gaussiano. Detecção de contornos com `cv2.findContours()` para contar e delimitar regiões. Segmentação por K-means (k=4 clusters de cor) para separar grupos de alimentos visualmente.

**Etapa 6 – Inteligência Artificial:** A imagem original é codificada em base64 e enviada com um prompt estruturado à API Google Gemini 2.0 Flash Vision. O modelo retorna um JSON com cada alimento identificado, seu peso estimado (g) e macronutrientes (kcal, proteína, carboidrato, gordura), além de uma dica nutricional personalizada.

**Etapa 7 – Resultado Final:** O frontend React recebe o JSON de resposta e renderiza: imagem original, tabela de alimentos com macros, gráficos de distribuição de macros, cards estatísticos, visualizações de todas as etapas de processamento (filtros, histograma, segmentação, canais de cor) e dica nutricional gerada pela IA.

---

## b) Qual a função do histograma?

O histograma de imagem é um gráfico que mostra a **distribuição de frequência dos valores de intensidade dos pixels**, variando de 0 (preto absoluto) a 255 (branco absoluto).

**Funções no NutriVision:**

- **Análise de iluminação:** Um histograma concentrado à esquerda indica imagem escura (subexposição); concentrado à direita indica excesso de brilho (superexposição). Ambas as situações podem prejudicar a identificação de alimentos pela IA.
- **Detecção de qualidade:** O sistema calcula automaticamente o percentual de pixels superexpostos (valor > 240) e subexpostos (valor < 15), emitindo alertas visuais.
- **Brilho médio e desvio padrão:** O brilho médio indica a luminosidade global; o desvio padrão mede o contraste — valores altos indicam imagem com ampla variação tonal (boa para análise), valores baixos indicam imagem plana.
- **Histograma por canal (RGB):** Gerado separadamente para os canais Vermelho, Verde e Azul, revelando a dominância de cor da imagem e confirmando os dados obtidos na análise HSV.

Em resumo, o histograma é uma ferramenta diagnóstica que garante que a imagem tem qualidade suficiente para o processamento e a análise pela IA.

---

## c) Por que utilizar HSV?

O espaço de cor **HSV (Hue, Saturation, Value)** é preferível ao RGB para análise de imagens por três razões fundamentais:

**1. Separação de luminosidade e cor:** No RGB, a cor e o brilho estão misturados nos três canais. No HSV, o componente **Value (V)** representa isoladamente o brilho/luminosidade, enquanto **Hue (H)** representa a cor pura. Isso permite analisar a cor independentemente das condições de iluminação.

**2. Segmentação de cor mais robusta:** Criar máscaras de cor no RGB é complexo e frágil — a cor "verde" de uma alface em sombra e em plena luz tem valores RGB completamente diferentes. No HSV, o verde continua com Hue entre 35° e 85° independentemente do brilho. Por isso o `cv2.inRange()` em HSV funciona muito melhor para detectar vegetais e proteínas.

**3. Análise intuitiva:** O Hue forma um espectro circular (0°–180° no OpenCV) que mapeia diretamente as cores perceptíveis. Vermelho ≈ 0°, Verde ≈ 60°, Azul ≈ 120°. A **Saturação** mede a pureza da cor — alimentos frescos e naturais tendem a ter saturação alta; alimentos processados e industrializados, baixa.

No NutriVision, o HSV médio da imagem é usado para classificar automaticamente o perfil do prato: se a saturação é baixa, o sistema avisa que o prato pode ter predominância de alimentos processados; se o Hue é entre 35° e 85°, indica presença de vegetais.

---

## d) Diferença entre visão humana e computacional

| Aspecto | Visão Humana | Visão Computacional |
|---------|-------------|-------------------|
| **Representação** | Percepção holística e semântica | Matriz numérica de pixels (valores 0–255) |
| **Cor** | Percepção subjetiva de tonalidades | Canais numéricos (RGB, HSV, LAB) |
| **Contexto** | Usa memória, cultura e aprendizado para interpretar | Analisa padrões matemáticos (texturas, bordas, formas) |
| **Invariância** | Reconhece objetos sob rotação, escala e iluminação naturalmente | Precisa de técnicas específicas (augmentation, normalização) |
| **Velocidade** | ~100ms para reconhecer cenas completas | Pode ser mais lento (depende do hardware) mas escalável |
| **Precisão em detalhes** | Limitada em contagens exatas e medidas | Alta precisão em análise quantitativa pixel a pixel |
| **Fadiga** | Diminui com o tempo | Consistente 24/7 sem variação |

A visão humana é **semântica e contextual** — um humano vê um "bife" por experiência prévia. A visão computacional é **analítica e matemática** — o computador analisa gradientes de cor, texturas e formas. O Deep Learning (CNNs) é a ponte entre os dois: a rede aprende representações hierárquicas que se aproximam da percepção humana, mas operam matematicamente.

---

## e) Qual técnica de IA foi utilizada?

O NutriVision utiliza **Google Gemini 2.0 Flash Vision**, um modelo de **CNN multimodal** (Convolutional Neural Network) que combina:

- **Visão computacional:** Extrai características visuais da imagem por meio de camadas convolucionais que detectam bordas, texturas, formas e padrões de cor em múltiplas escalas (similar a YOLO para detecção de objetos).
- **Processamento de linguagem natural:** Um transformer integrado processa o prompt de texto e gera a resposta em JSON estruturado.
- **Aprendizado multimodal:** O modelo foi treinado com bilhões de pares imagem-texto, aprendendo a associar características visuais de alimentos com seus nomes e propriedades nutricionais.

O modelo é equivalente a uma **CNN de classificação e geração de texto** com arquitetura Vision Transformer (ViT), capaz de identificar múltiplos objetos em uma mesma imagem e gerar inferências textuais sobre eles, o que o aproxima funcionalmente do YOLO (detecção de múltiplos objetos) + GPT (geração de texto).

---

## f) Como o sistema identifica objetos?

O processo de identificação segue estas etapas:

1. **Pré-processamento:** A imagem é redimensionada internamente pelo Gemini (para o tamanho de entrada do modelo) e normalizada.

2. **Extração de características (CNN):** Camadas convolucionais aplicam filtros aprendidos que detectam progressivamente: bordas → texturas → formas → partes de objetos → objetos completos.

3. **Atenção visual (Vision Transformer):** O mecanismo de atenção identifica regiões relevantes da imagem para cada token do prompt, focando nas áreas com alimentos.

4. **Inferência guiada por prompt:** O prompt instrui o modelo a identificar todos os alimentos visíveis e retornar em formato JSON com estimativas de peso e macros. O modelo usa seu conhecimento de nutrição adquirido no treinamento.

5. **Validação do JSON:** O backend Python valida e parseia a resposta, calculando os totais e montando a resposta final.

No pipeline OpenCV, a segmentação por contornos (`cv2.findContours`) e K-means também delimitam regiões, mas é a IA que faz a classificação semântica ("isso é arroz, isso é feijão").

---

## g) Qual a importância do Deep Learning?

O Deep Learning (DL) é essencial no NutriVision por viabilizar algo que seria impossível com técnicas clássicas:

**1. Generalização:** Um sistema baseado em regras precisaria de centenas de "receitas" de cor/textura para cada alimento. Uma CNN aprende automaticamente as representações relevantes de qualquer alimento, mesmo em condições de iluminação, ângulo e apresentação variadas.

**2. Representações hierárquicas:** As camadas profundas aprendem representações cada vez mais abstratas — da borda do arroz → grão de arroz → prato de arroz — sem programação manual.

**3. Transfer Learning:** O Gemini Vision foi treinado com dados massivos e pode ser aplicado imediatamente a novos domínios (como nutrição) sem treinamento do zero, o que torna o desenvolvimento de aplicações como o NutriVision viável em semanas, não anos.

**4. Estimativa de grandezas:** DL permite não apenas classificar ("isso é arroz") mas estimar quantidades ("aproximadamente 180g"), algo que modelos estatísticos clássicos não conseguem com a mesma robustez.

**5. Integração multimodal:** A combinação de visão e linguagem (VLMs — Vision Language Models) só é possível graças ao DL, permitindo que o sistema responda perguntas abertas sobre imagens.

Sem Deep Learning, identificar automaticamente 5+ alimentos em uma foto e estimar seus macronutrientes em tempo real seria tecnicamente inviável com as ferramentas de visão computacional clássica.

---

## Tecnologias e Bibliotecas

| Tecnologia | Versão | Uso |
|------------|--------|-----|
| Python | 3.11+ | Backend, processamento |
| Flask | 2.3.2 | Servidor web e API REST |
| OpenCV | 4.9.0 | Pipeline de visão computacional |
| NumPy | 1.26 | Operações matriciais sobre pixels |
| Pillow | 10.3 | Manipulação de imagens |
| Google Gemini Vision API | 2.0 Flash | Detecção de alimentos com IA |
| React + Vite | 18+ | Frontend interativo |
| Flask-CORS | 4.0 | Comunicação frontend/backend |

---

## Conclusão

O NutriVision demonstra na prática a integração de todas as etapas de um sistema moderno de visão computacional: desde a aquisição e processamento clássico de imagens com OpenCV até a aplicação de Deep Learning multimodal para análise semântica. O sistema tem aplicação real na área de saúde e nutrição, podendo ser expandido para integrar câmeras de restaurantes, apps mobile de dieta e sistemas de monitoramento alimentar hospitalar.
