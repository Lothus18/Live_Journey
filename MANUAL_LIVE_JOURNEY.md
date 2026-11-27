# LIVE JOURNEY — MANUAL OFICIAL DO USUÁRIO & GUIA DE EXPEDIÇÃO

Bem-vindo ao **LIVE JOURNEY**, a plataforma definitiva para viajantes, criadores de conteúdo e streamers que realizam transmissões ao vivo na estrada e em viagens de automóveis.

---

## 🚗 PRINCIPAIS RECURSOS

### 1. 📹 Central de Câmera & Transmissão com Gravação Offline
- **Modo Estrada & Piloto:** Alternância rápida entre a câmera traseira (rodovia/para-brisa) e a frontal (criador/vlog).
- **Gravação Offline Segura:** Se o sinal 4G/5G oscilar ou acabar na serra, continue gravando normalmente em alta resolução. O vídeo é armazenado de forma segura no dispositivo (IndexedDB) e pode ser baixado em MP4/WEBM ou reproduzido na aba *Gravações*.
- **HUD Integrado:** Mostrador de velocidade, odômetro, altitude e cidade sobrepostos em tempo real no visor.

### 2. 💰 QR Code PIX Dinâmico na Tela do Vídeo
- **Conversão Automática:** Basta inserir sua chave Pix (e-mail, CPF, CNPJ, celular ou chave aleatória) nas Configurações.
- **Padrão Oficial EMVCo BR Code:** Gera o payload padrão do Banco Central com cálculo de CRC16 e renderiza o QR Code dinâmico na tela do vídeo.
- **Posicionamento Customizável:** Escolha exibir no canto superior direito, esquerdo, inferior direito ou inferior esquerdo.
- **Código Copia e Cola:** O espectador ou o próprio streamer pode clicar na chave para copiar instantaneamente o código de pagamento.

### 3. 🏎️ Modo Carro (HUD Automotivo para Direção)
- **Velocímetro Gigante de Alta Visibilidade:** Desenvolvido para visualização rápida no suporte veicular.
- **Alerta de Limite de Velocidade:** Alerta sonoro e visual quando você ultrapassa o limite da rodovia (ex: 110 km/h configurável).
- **Modo Reflexo (HUD Para-brisa):** Inverte horizontalmente a tela para que você possa deitar o celular no painel à noite e refletir os dados no vidro do carro!
- **Instrumentação Completa:** Bússola digital 360°, Altímetro em metros e Odômetro parcial de viagem.
- **Botão de Ponto de Parada (POI):** Salve pontos turísticos, mirantes, postos de combustível e paradas com um toque.

### 4. 🧭 Live Journey (GPS, Rotas & Viagens)
- **Mapa Interativo Noturno:** Visualização baseada em OpenStreetMap / CartoDB Dark Matter com rastro de GPS neon.
- **Registro de Cidades e Trajetos:** Histórico completo de cidades visitadas, distância total, velocidade média e máxima.
- **Modo Simulação & GPS Real:** Alterne entre GPS satelital real e o simulador de viagem para planejar ou demonstrar lives antes de pegar a estrada.

### 5. 📊 Dashboard YouTube & Métricas da Live
- **Indicadores em Tempo Real:** Espectadores simultâneos, visualizações totais, curtidas e bitrate de transmissão (Kbps).
- **Gráficos Dinâmicos:** Curva de retenção e audiência da expedição.
- **Chat ao Vivo Interativo:** Feed em tempo real com suporte a SuperChats e destaques de inscritos.

### 6. 🧩 Dashboard Hub & Widgets
- **Incorporação Flexível:** Adicione painéis externos (radares de chuva do Windy, tráfego aéreo, Waze ou dashboards próprios) via URL ou IFrame seguro.
- **Widgets Customizados:** Previsão do tempo detalhada, relógio da rota e muito mais.

### 7. 📡 OBS Studio / PRISM Live Studio (Browser Source Overlay)
- **Fundo 100% Transparente:** Acesse `./overlay.html` e cole como *Fonte de Navegador* no seu software de transmissão.
- **Sincronização em Tempo Real:** O overlay atualiza automaticamente via BroadcastChannel conforme você se desloca no app mobile ou no cockpit.

---

## 📲 COMO INSTALAR E UTILIZAR

### No Computador (Windows)
1. **Instalação em 1 Clique:**
   - Dê um duplo-clique no arquivo `INSTALAR_LIVE_JOURNEY.bat`.
   - O instalador criará automaticamente o atalho **Live Journey** na sua Área de Trabalho.
2. **Inicialização Rápida:**
   - Abra o atalho ou dê um duplo-clique em `INICIAR_LIVE_JOURNEY.bat`.
   - O aplicativo se abrirá em uma janela nativa dedicada (Modo App), sem barras de navegador!

### No Celular (Android & iPhone iOS)
1. Abra o arquivo `index.html` no navegador do celular (Chrome no Android ou Safari no iOS) ou acerte o IP do servidor local na mesma rede Wi-Fi.
2. **No Android:** Toque no botão **"Instalar App"** no topo da tela ou vá no menu do Chrome (3 pontos) e toque em **"Instalar aplicativo"** ou **"Adicionar à tela inicial"**.
3. **No iPhone (iOS):** Toque no botão de compartilhamento no Safari e selecione **"Adicionar à Tela de Início"**.
4. O Live Journey funcionará como um aplicativo nativo completo, inclusive offline nas estradas!
