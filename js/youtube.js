/**
 * Live Journey - Módulo YouTube Live & Métricas de Transmissão
 * Monitoramento de audiência, chat em tempo real, curtidas e histórico de performance
 */

const YouTubeManager = {
  isConnected: false,
  metrics: {
    concurrentViewers: 0,
    totalViews: 0,
    likes: 0,
    chatMessagesCount: 0,
    bitrateKbps: 0,
    fps: 60,
    health: 'Aguardando conexão'
  },
  chatMessages: [],
  audienceHistory: [0, 0, 0, 0, 0, 0, 0, 0, 0],

  accessToken: null,
  tokenClient: null,

  init() {
    this.loadSavedAccount();
    this.updateUI();
    this.renderChat();
  },

  loadSavedAccount() {
    const s = StorageManager.getSettings();
    const statusEl = document.getElementById('ytConnectionStatus');
    const btnEl = document.getElementById('ytConnectToggleBtn');
    const logoutBtn = document.getElementById('ytLogoutBtn');
    const chInput = document.getElementById('ytChannelInput');
    const keyInput = document.getElementById('ytStreamKeyInput');
    const clientInput = document.getElementById('ytClientIdInput');

    if (clientInput && s.youtubeClientId) clientInput.value = s.youtubeClientId;

    if (this.accessToken && s.youtubeChannelId) {
      this.isConnected = true;
      if (statusEl) statusEl.innerHTML = `<span style="color: var(--accent-green);">● Logado via Google como <strong>${s.youtubeChannelId}</strong></span>`;
      if (btnEl) btnEl.innerHTML = '<i class="fas fa-gear"></i> Conta Logada';
      if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    } else if (s.youtubeChannelId) {
      this.isConnected = true;
      if (statusEl) statusEl.innerHTML = `<span style="color: var(--accent-green);">● Conectado como <strong>${s.youtubeChannelId}</strong></span>`;
      if (btnEl) btnEl.innerHTML = '<i class="fas fa-gear"></i> Alterar Conta';
      if (chInput) chInput.value = s.youtubeChannelId;
      if (keyInput && s.youtubeStreamKey) keyInput.value = s.youtubeStreamKey;
    } else {
      this.isConnected = false;
      if (statusEl) statusEl.textContent = 'Modo Demonstração — Conecte seu canal abaixo';
      if (btnEl) btnEl.innerHTML = '<i class="fas fa-plug"></i> Conectar Canal';
      if (logoutBtn) logoutBtn.style.display = 'none';
    }
  },

  loginWithGoogle() {
    const clientId = document.getElementById('ytClientIdInput')?.value.trim() || StorageManager.getSettings().youtubeClientId;
    if (!clientId) {
      alert('Informe o seu Google OAuth Client ID para autenticar sua conta do YouTube.\n\nVocê pode criar um gratuitamente no Google Cloud Console (APIs e Serviços > Credenciais > ID do cliente OAuth).');
      return;
    }

    StorageManager.saveSettings({ youtubeClientId: clientId });

    if (typeof google === 'undefined' || !google.accounts || !google.accounts.oauth2) {
      alert('Biblioteca de login do Google ainda está carregando ou sem internet. Tente novamente em alguns segundos.');
      return;
    }

    this.tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/youtube.readonly',
      callback: async (tokenResponse) => {
        if (tokenResponse && tokenResponse.access_token) {
          this.accessToken = tokenResponse.access_token;
          await this.fetchRealChannelData();
        }
      }
    });

    this.tokenClient.requestAccessToken({ prompt: 'consent' });
  },

  async fetchRealChannelData() {
    if (!this.accessToken) return;
    try {
      const resp = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true', {
        headers: { Authorization: `Bearer ${this.accessToken}` }
      });
      if (!resp.ok) throw new Error('Falha ao buscar dados do canal');
      const data = await resp.json();
      const channel = data.items?.[0];
      if (channel) {
        const title = channel.snippet.title;
        StorageManager.saveSettings({ youtubeChannelId: title });
        this.metrics.totalViews = parseInt(channel.statistics.viewCount || '0', 10);
        this.loadSavedAccount();
        this.updateUI();
        this.toggleConnectModal();
        alert(`✅ Login realizado com sucesso no canal "${title}"!`);
      }
    } catch (err) {
      console.error('[YouTube OAuth] Erro:', err);
      alert('Não foi possível obter os dados do canal. Verifique se a YouTube Data API v3 está ativada no seu projeto Google Cloud.');
    }
  },

  logout() {
    if (this.accessToken && typeof google !== 'undefined' && google.accounts?.oauth2) {
      google.accounts.oauth2.revoke(this.accessToken, () => {});
    }
    this.accessToken = null;
    this.isConnected = false;
    StorageManager.saveSettings({ youtubeChannelId: '', youtubeStreamKey: '' });
    this.loadSavedAccount();
    alert('Você saiu da conta do YouTube.');
  },

  toggleConnectModal() {
    const form = document.getElementById('ytConnectForm');
    if (form) {
      form.style.display = form.style.display === 'none' ? 'block' : 'none';
    }
  },

  connectAccount() {
    const channel = document.getElementById('ytChannelInput')?.value.trim();
    const streamKey = document.getElementById('ytStreamKeyInput')?.value.trim();

    if (!channel) {
      alert('Digite o nome ou @handle do seu canal do YouTube.');
      return;
    }

    StorageManager.saveSettings({
      youtubeChannelId: channel,
      youtubeStreamKey: streamKey || ''
    });

    this.isConnected = true;
    this.loadSavedAccount();
    this.toggleConnectModal();
    alert(`✅ Canal "${channel}" conectado ao Live Journey!`);
  },

  startSimulatedLiveTraffic() {
    // Simula oscilação natural da live para streamers poderem testar a interface
    setInterval(() => {
      const delta = Math.floor(Math.random() * 9) - 4;
      this.metrics.concurrentViewers = Math.max(25, this.metrics.concurrentViewers + delta);
      this.metrics.totalViews += Math.floor(Math.random() * 3);
      if (Math.random() < 0.3) this.metrics.likes += 1;
      this.metrics.bitrateKbps = 4400 + Math.floor(Math.random() * 300);

      this.audienceHistory.push(this.metrics.concurrentViewers);
      if (this.audienceHistory.length > 20) this.audienceHistory.shift();

      this.updateUI();
    }, 4000);

    // Mensagens de chat dinâmicas ocasionais
    const randomComments = [
      { user: 'Pedro A.', text: 'Cuidado nas curvas da serra! Live top!' },
      { user: 'Ana Beatriz', text: 'O visual desse app tá surreal de bom!' },
      { user: 'Felipe Car', text: 'Quanto tempo de viagem até o próximo destino?' },
      { user: 'Viagens & Asfalto', text: 'Acompanhando ao vivo direto de Curitiba!' },
      { user: 'Renata M.', text: 'Pix enviado! Compra um café na estrada!', isSuperChat: true, amount: 'R$ 15,00' }
    ];

    setInterval(() => {
      if (Math.random() < 0.45) {
        const comment = randomComments[Math.floor(Math.random() * randomComments.length)];
        const timeNow = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        this.addChatMessage({ ...comment, time: timeNow });
      }
    }, 9000);
  },

  addChatMessage(msg) {
    this.chatMessages.push(msg);
    if (this.chatMessages.length > 50) this.chatMessages.shift();
    this.renderChat();
  },

  renderChat() {
    const chatContainer = document.getElementById('liveChatList');
    if (!chatContainer) return;

    chatContainer.innerHTML = this.chatMessages
      .map((msg) => {
        if (msg.isSuperChat) {
          return `
            <div class="chat-msg superchat animate-pop">
              <div class="sc-header">
                <strong>💰 ${msg.user}</strong>
                <span class="sc-badge">${msg.amount}</span>
              </div>
              <div class="sc-body">${msg.text}</div>
            </div>
          `;
        }
        return `
          <div class="chat-msg">
            <span class="time">${msg.time}</span>
            <span class="user ${msg.isVip ? 'vip' : ''}">${msg.user}:</span>
            <span class="text">${msg.text}</span>
          </div>
        `;
      })
      .join('');

    chatContainer.scrollTop = chatContainer.scrollHeight;
  },

  updateUI() {
    const viewersEl = document.getElementById('ytViewersCount');
    const totalViewsEl = document.getElementById('ytTotalViews');
    const likesEl = document.getElementById('ytLikesCount');
    const bitrateEl = document.getElementById('ytBitrate');

    if (viewersEl) viewersEl.textContent = this.metrics.concurrentViewers;
    if (totalViewsEl) totalViewsEl.textContent = this.metrics.totalViews.toLocaleString('pt-BR');
    if (likesEl) likesEl.textContent = this.metrics.likes.toLocaleString('pt-BR');
    if (bitrateEl) bitrateEl.textContent = `${this.metrics.bitrateKbps} Kbps`;
  }
};

window.YouTubeManager = YouTubeManager;
