> ⚠️ **Aviso:** Este é o repositório **oficial** do projeto. Para avaliação, utilize este como referência principal.

# 🌿 NutriVision — Análise Nutricional de Refeições com IA

> Projeto desenvolvido para a disciplina de **Computação Gráfica**

---

## 👨‍💻 Equipe

| Nome | RA |
|---|---|
| Arthur Saraiva de Souza | 2404043 |
| Augusto dos Santos Barbosa | 2403301 |
| Bruno Lombardo Souza | 2407753 |
| Lucas Campos Citolino | 2400533 |
| Lucas Gobbo Cruz | 2406898 |

---

## 📌 Sobre o Projeto

O **NutriVision** é uma aplicação web que utiliza visão computacional e inteligência artificial para identificar alimentos em imagens e estimar automaticamente seus valores nutricionais (calorias, proteínas, carboidratos e gorduras).

O usuário envia uma foto de sua refeição — seja por upload ou pela webcam — e o sistema retorna uma análise detalhada com gráficos interativos, tabela de macronutrientes e dicas nutricionais personalizadas geradas pela IA.

---

## 🔍 Como Funciona

1. O usuário seleciona ou captura uma imagem da refeição
2. O frontend React envia a imagem via `POST /analyze`
3. O backend Flask converte a imagem para base64 e chama a **API do Google Gemini Vision**
4. O modelo identifica os alimentos e retorna um JSON estruturado com calorias e macros
5. O frontend renderiza os resultados com gráficos e tabela

---

## 🛠️ Tecnologias Utilizadas

| Tecnologia | Uso |
|---|---|
| React + Vite | Frontend responsivo e interativo |
| Python + Flask | Backend e servidor web |
| Google Gemini Vision API | Reconhecimento visual de alimentos com IA |
| Flask-CORS | Comunicação entre frontend e backend |
| python-dotenv | Gerenciamento de variáveis de ambiente |

---

## 📁 Estrutura do Projeto

```
NutriVision/
├── src/
│   ├── App.jsx          ← componente React principal
│   └── main.jsx         ← entry point
├── backend/
│   ├── app.py           ← servidor Flask
│   └── requirements.txt
├── index.html
├── package.json
├── vite.config.js
└── .env                 ← configurações (DEMO_MODE, GEMINI_API_KEY)
```

---

## ⚙️ Como Rodar o Projeto

### 1. Clonar o repositório

```bash
git clone https://github.com/arthsz-ti/Nutri_Vision.git
cd Nutri_Vision
```

### 2. Instalar dependências (primeira vez)

```bash
npm install
pip install -r backend/requirements.txt
```

### 3. Configurar o arquivo `.env`

| Variável | Descrição |
|---|---|
| `DEMO_MODE=True` | Usa dados fictícios, sem precisar de API |
| `DEMO_MODE=False` | Análise real via Google Gemini Vision |
| `GEMINI_API_KEY` | Chave gratuita em makersuite.google.com |

### 4. Rodar em desenvolvimento (2 terminais)

**Terminal 1 — Backend:**
```bash
python backend/app.py
```

**Terminal 2 — Frontend:**
```bash
npm run dev
```

Acesse: **http://localhost:5173**

### 5. Rodar em produção (tudo junto)

```bash
npm start
```

Acesse: **http://localhost:5000**

---

## ⚠️ Observações

- A API Key **nunca** fica exposta no frontend — fica apenas no `.env` no servidor
- O arquivo `.env` está no `.gitignore` e **não será enviado ao GitHub**
- Requer conexão com internet para chamar a API do Gemini
- O modo `DEMO_MODE=True` permite testar sem precisar de chave de API

---

## 📄 Licença

Projeto acadêmico — uso educacional.
