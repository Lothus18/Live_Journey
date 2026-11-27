// js/data-service.js
// ============================================================
// Serviço Universal de Dados e Autenticação
// Funciona 100% Offline/Local (LocalStorage) e sincroniza
// automaticamente com o Firebase quando as credenciais forem válidas!
// ============================================================

import { db, auth, storage, isFirebaseActive } from './firebase-init.js';
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc,
  doc, query, orderBy, serverTimestamp, setDoc, getDoc
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import {
  signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
  ref, uploadBytesResumable, getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-storage.js";

// ============================================================
// DADOS INICIAIS (SEED) PARA A TURMA DOS TEENS IIGD ALCÂNTARA
// ============================================================
const SEED_SITE_INFO = {
  teens: 65,
  anos: 3,
  horario: "Todo Domingo às 09:00 e às 18:00",
  endereco: "Rua Yolanda Saad Abuzaid, Alcântara – São Gonçalo - RJ (IIGD Alcântara)"
};

const SEED_LINKS = [
  {
    id: "seed-link-insta",
    plataforma: "instagram",
    nome: "Instagram Oficial (@jqv.teens_alcantara)",
    url: "https://www.instagram.com/jqv.teens_alcantara/",
    descricao: "Fique por dentro de tudo o que rola nos Teens!"
  },
  {
    id: "seed-link-wpp",
    plataforma: "whatsapp",
    nome: "Grupo VIP dos Teens",
    url: "https://chat.whatsapp.com/",
    descricao: "Avisos, comunhão, orações e novidades da turma."
  },
  {
    id: "seed-link-yt",
    plataforma: "youtube",
    nome: "Canal Jovens Que Vencem",
    url: "https://youtube.com/",
    descricao: "Músicas de louvor e gravações dos cultos."
  }
];

// Gera datas dinâmicas para o mês atual para o calendário sempre exibir eventos
const now = new Date();
const currentYear = now.getFullYear();
const currentMonthStr = String(now.getMonth() + 1).padStart(2, '0');

const SEED_EVENTOS = [
  {
    id: "seed-evt-1",
    titulo: "Culto Especial: Os Teens Tão On!",
    tipo: "culto",
    data: `${currentYear}-${currentMonthStr}-10`,
    hora: "18:00",
    local: "Templo IIGD Alcântara",
    descricao: "Louvor, palavra poderosa para a juventude e muita comunhão!",
    cor: "purple"
  },
  {
    id: "seed-evt-2",
    titulo: "Ensaio Geral do Louvor & Dança Teens",
    tipo: "evento",
    data: `${currentYear}-${currentMonthStr}-16`,
    hora: "19:30",
    local: "Sala dos Jovens",
    descricao: "Preparação para a ministração do próximo domingo.",
    cor: "green"
  },
  {
    id: "seed-evt-3",
    titulo: "Noite da Pizza & Conexão Teens",
    tipo: "evento",
    data: `${currentYear}-${currentMonthStr}-24`,
    hora: "19:00",
    local: "Salão de Eventos IIGD",
    descricao: "Pizzada, dinâmicas interativas e muita resenha boa!",
    cor: "pink"
  },
  {
    id: "seed-evt-4",
    titulo: "Vigília Jovem: Geração que Vence",
    tipo: "retiro",
    data: `${currentYear}-${currentMonthStr}-28`,
    hora: "22:00",
    local: "IIGD Alcântara",
    descricao: "Uma noite inteira na presença de Deus, oração e renovo.",
    cor: "orange"
  }
];

const SEED_ANIVERSARIOS = [
  {
    id: "seed-aniv-1",
    nome: "Lucas Gabriel",
    dataNasc: `${currentYear - 15}-${currentMonthStr}-08`,
    mensagem: "Que o Senhor ilumine seus passos e faça de você um gigante na fé!",
    fotoUrl: ""
  },
  {
    id: "seed-aniv-2",
    nome: "Sarah Beatriz",
    dataNasc: `${currentYear - 14}-${currentMonthStr}-15`,
    mensagem: "Parabéns princesa do Senhor! Os Teens têm orgulho de ter você!",
    fotoUrl: ""
  },
  {
    id: "seed-aniv-3",
    nome: "Mateus Ribeiro",
    dataNasc: `${currentYear - 16}-${currentMonthStr}-22`,
    mensagem: "Muita saúde, paz e que seu ministério cresça a cada dia mais!",
    fotoUrl: ""
  },
  {
    id: "seed-aniv-4",
    nome: "Giovanna Lima",
    dataNasc: `${currentYear - 15}-${String(now.getMonth() === 11 ? 1 : now.getMonth() + 2).padStart(2, '0')}-05`,
    mensagem: "Deus abençoe ricamente sua vida e seus sonhos!",
    fotoUrl: ""
  }
];

const SEED_FOTOS = [
  {
    id: "seed-foto-1",
    album: "Lançamento Os Teens Tão On",
    data: `${currentYear}-${currentMonthStr}-01`,
    url: "logo.jpg",
    legenda: "Identidade Oficial – Jovens Que Vencem / IIGD Alcântara"
  },
  {
    id: "seed-foto-2",
    album: "Culto de Domingo - Família Teens",
    data: `${currentYear}-${currentMonthStr}-05`,
    url: "logo.jpg",
    legenda: "A juventude reunida e cheia do Espírito Santo!"
  }
];

const SEED_VERSICULOS = [
  {
    id: "seed-v-1",
    text: "Não deixe que ninguém o despreze por você ser jovem. Mas, para os que creem, seja um exemplo na maneira de falar, na maneira de agir, no amor, na fé e na pureza.",
    ref: "I Timóteo 4:12"
  },
  {
    id: "seed-v-2",
    text: "Porque sou eu que conheço os planos que tenho para vocês, diz o Senhor, planos de fazê-los prosperar e não de causar dano, planos de dar a vocês esperança e um futuro.",
    ref: "Jeremias 29:11"
  },
  {
    id: "seed-v-3",
    text: "Tudo posso naquele que me fortalece.",
    ref: "Filipenses 4:13"
  },
  {
    id: "seed-v-4",
    text: "Não fui eu que ordenei a você? Seja forte e corajoso! Não se apavore nem desanime, pois o Senhor, o seu Deus, estará com você por onde você andar.",
    ref: "Josué 1:9"
  },
  {
    id: "seed-v-5",
    text: "Como pode o jovem manter pura a sua conduta? Vivendo de acordo com a tua palavra.",
    ref: "Salmos 119:9"
  }
];

// ============================================================
// LOCAL STORAGE GERENCIADOR
// ============================================================
const STORAGE_KEYS = {
  SESSION: "teens_admin_session",
  CREDENTIALS: "teens_admin_credentials",
  SITE_INFO: "teens_site_info",
  EVENTOS: "teens_eventos",
  ANIVERSARIOS: "teens_aniversarios",
  FOTOS: "teens_fotos",
  LINKS: "teens_links",
  VERSICULOS: "teens_versiculos"
};

function initLocalStorageDefaults() {
  if (!localStorage.getItem(STORAGE_KEYS.CREDENTIALS)) {
    localStorage.setItem(STORAGE_KEYS.CREDENTIALS, JSON.stringify({
      email: "admin@teens.com",
      password: "admin123",
      displayName: "Líder dos Teens"
    }));
  }
  if (!localStorage.getItem(STORAGE_KEYS.SITE_INFO)) {
    localStorage.setItem(STORAGE_KEYS.SITE_INFO, JSON.stringify(SEED_SITE_INFO));
  }
  if (!localStorage.getItem(STORAGE_KEYS.EVENTOS)) {
    localStorage.setItem(STORAGE_KEYS.EVENTOS, JSON.stringify(SEED_EVENTOS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.ANIVERSARIOS)) {
    localStorage.setItem(STORAGE_KEYS.ANIVERSARIOS, JSON.stringify(SEED_ANIVERSARIOS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.FOTOS)) {
    localStorage.setItem(STORAGE_KEYS.FOTOS, JSON.stringify(SEED_FOTOS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.LINKS)) {
    localStorage.setItem(STORAGE_KEYS.LINKS, JSON.stringify(SEED_LINKS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.VERSICULOS)) {
    localStorage.setItem(STORAGE_KEYS.VERSICULOS, JSON.stringify(SEED_VERSICULOS));
  }
}
initLocalStorageDefaults();

function getLocalData(key) {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : null;
  } catch {
    return null;
  }
}

function setLocalData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.warn("Erro ao salvar no LocalStorage:", err);
  }
}

// ============================================================
// AUTH SERVICES
// ============================================================
export const AuthService = {
  getCurrentUser() {
    // 1. Verifica se há usuário do Firebase
    if (isFirebaseActive() && auth && auth.currentUser) {
      return {
        email: auth.currentUser.email,
        displayName: auth.currentUser.displayName || "Admin Firebase",
        isFirebase: true
      };
    }
    // 2. Verifica se há sessão local
    const localSession = getLocalData(STORAGE_KEYS.SESSION);
    if (localSession && localSession.isLoggedIn) {
      return {
        email: localSession.email,
        displayName: localSession.displayName || "Líder Admin",
        isFirebase: false,
        isLocal: true
      };
    }
    return null;
  },

  async login(email, password) {
    const normalizedEmail = (email || "").trim().toLowerCase();
    const cleanPassword = (password || "").trim();

    // 1. Tenta autenticar pelo Firebase se estiver ativo com chaves reais
    if (isFirebaseActive() && auth) {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, cleanPassword);
        // Limpa sessão local para usar a do Firebase
        localStorage.removeItem(STORAGE_KEYS.SESSION);
        return {
          email: userCredential.user.email,
          displayName: userCredential.user.displayName || "Admin Firebase",
          isFirebase: true
        };
      } catch (fbErr) {
        // Se o erro for de chaves inválidas ou de conexão, tenta o modo local
        if (fbErr.code !== 'auth/invalid-credential' && fbErr.code !== 'auth/wrong-password' && fbErr.code !== 'auth/user-not-found') {
          console.warn("Tentando autenticação local de contingência...", fbErr.message);
        } else {
          // Se o Firebase retornou erro de credencial, ainda checa se é o login padrão local
        }
      }
    }

    // 2. Validação contra as credenciais locais
    const creds = getLocalData(STORAGE_KEYS.CREDENTIALS) || {
      email: "admin@teens.com",
      password: "admin123",
      displayName: "Líder dos Teens"
    };

    if (
      normalizedEmail === creds.email.toLowerCase() &&
      cleanPassword === creds.password
    ) {
      const session = {
        email: creds.email,
        displayName: creds.displayName,
        isLoggedIn: true,
        loginTime: new Date().toISOString()
      };
      setLocalData(STORAGE_KEYS.SESSION, session);
      return {
        email: session.email,
        displayName: session.displayName,
        isFirebase: false,
        isLocal: true
      };
    }

    throw new Error("E-mail ou senha incorretos.");
  },

  async logout() {
    setLocalData(STORAGE_KEYS.SESSION, null);
    if (isFirebaseActive() && auth && auth.currentUser) {
      try {
        await signOut(auth);
      } catch (e) {
        console.warn("Erro ao fazer logout do Firebase:", e);
      }
    }
  },

  onAuthChanged(callback) {
    // Escuta mudanças no Firebase
    if (isFirebaseActive() && auth) {
      onAuthStateChanged(auth, fbUser => {
        if (fbUser) {
          callback({
            email: fbUser.email,
            displayName: fbUser.displayName || "Admin Firebase",
            isFirebase: true
          });
        } else {
          // Se não há usuário do Firebase, verifica sessão local
          const localUser = this.getCurrentUser();
          callback(localUser);
        }
      });
    } else {
      // Modo puramente local
      callback(this.getCurrentUser());
    }
  },

  updateCredentials(newEmail, newPassword, newName) {
    const creds = getLocalData(STORAGE_KEYS.CREDENTIALS) || {};
    if (newEmail) creds.email = newEmail.trim();
    if (newPassword) creds.password = newPassword.trim();
    if (newName) creds.displayName = newName.trim();
    setLocalData(STORAGE_KEYS.CREDENTIALS, creds);

    const session = getLocalData(STORAGE_KEYS.SESSION);
    if (session) {
      if (newEmail) session.email = newEmail.trim();
      if (newName) session.displayName = newName.trim();
      setLocalData(STORAGE_KEYS.SESSION, session);
    }
    return creds;
  },

  getDefaultCredentials() {
    return getLocalData(STORAGE_KEYS.CREDENTIALS) || {
      email: "admin@teens.com",
      password: "admin123",
      displayName: "Líder dos Teens"
    };
  }
};

// ============================================================
// EVENTOS SERVICE
// ============================================================
export const EventosService = {
  async getAll() {
    if (isFirebaseActive() && db) {
      try {
        const snap = await getDocs(query(collection(db, 'eventos'), orderBy('data')));
        if (!snap.empty) {
          return snap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (err) {
        console.warn("Usando eventos locais:", err.message);
      }
    }
    return getLocalData(STORAGE_KEYS.EVENTOS) || SEED_EVENTOS;
  },

  async add(item) {
    item.criadoEm = new Date().toISOString();
    if (isFirebaseActive() && db) {
      try {
        const docRef = await addDoc(collection(db, 'eventos'), {
          ...item,
          criadoEm: serverTimestamp()
        });
        item.id = docRef.id;
      } catch (err) {
        console.warn("Falha no Firebase, salvando localmente:", err.message);
      }
    }
    if (!item.id) item.id = "evt_" + Date.now();
    const list = getLocalData(STORAGE_KEYS.EVENTOS) || [];
    list.push(item);
    setLocalData(STORAGE_KEYS.EVENTOS, list);
    return item;
  },

  async update(id, data) {
    data.atualizadoEm = new Date().toISOString();
    if (isFirebaseActive() && db) {
      try {
        await updateDoc(doc(db, 'eventos', id), {
          ...data,
          atualizadoEm: serverTimestamp()
        });
      } catch (err) {
        console.warn("Falha no Firebase ao atualizar evento:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.EVENTOS) || [];
    const idx = list.findIndex(e => e.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...data };
      setLocalData(STORAGE_KEYS.EVENTOS, list);
    }
    return true;
  },

  async delete(id) {
    if (isFirebaseActive() && db) {
      try {
        await deleteDoc(doc(db, 'eventos', id));
      } catch (err) {
        console.warn("Falha ao deletar no Firebase:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.EVENTOS) || [];
    const filtered = list.filter(e => e.id !== id);
    setLocalData(STORAGE_KEYS.EVENTOS, filtered);
    return true;
  }
};

// ============================================================
// ANIVERSÁRIOS SERVICE
// ============================================================
export const AniversariosService = {
  async getAll() {
    if (isFirebaseActive() && db) {
      try {
        const snap = await getDocs(query(collection(db, 'aniversarios'), orderBy('dataNasc')));
        if (!snap.empty) {
          return snap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (err) {
        console.warn("Usando aniversários locais:", err.message);
      }
    }
    return getLocalData(STORAGE_KEYS.ANIVERSARIOS) || SEED_ANIVERSARIOS;
  },

  async add(item) {
    item.criadoEm = new Date().toISOString();
    if (isFirebaseActive() && db) {
      try {
        const docRef = await addDoc(collection(db, 'aniversarios'), {
          ...item,
          criadoEm: serverTimestamp()
        });
        item.id = docRef.id;
      } catch (err) {
        console.warn("Salvando aniversário localmente:", err.message);
      }
    }
    if (!item.id) item.id = "aniv_" + Date.now();
    const list = getLocalData(STORAGE_KEYS.ANIVERSARIOS) || [];
    list.push(item);
    setLocalData(STORAGE_KEYS.ANIVERSARIOS, list);
    return item;
  },

  async update(id, data) {
    data.atualizadoEm = new Date().toISOString();
    if (isFirebaseActive() && db) {
      try {
        await updateDoc(doc(db, 'aniversarios', id), {
          ...data,
          atualizadoEm: serverTimestamp()
        });
      } catch (err) {
        console.warn("Falha no Firebase ao atualizar aniversário:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.ANIVERSARIOS) || [];
    const idx = list.findIndex(a => a.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...data };
      setLocalData(STORAGE_KEYS.ANIVERSARIOS, list);
    }
    return true;
  },

  async delete(id) {
    if (isFirebaseActive() && db) {
      try {
        await deleteDoc(doc(db, 'aniversarios', id));
      } catch (err) {
        console.warn("Falha ao deletar aniversário no Firebase:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.ANIVERSARIOS) || [];
    const filtered = list.filter(a => a.id !== id);
    setLocalData(STORAGE_KEYS.ANIVERSARIOS, filtered);
    return true;
  }
};

// ============================================================
// FOTOS / GALERIA SERVICE
// ============================================================
export const FotosService = {
  async getAll() {
    if (isFirebaseActive() && db) {
      try {
        const snap = await getDocs(query(collection(db, 'fotos'), orderBy('criadoEm', 'desc')));
        if (!snap.empty) {
          return snap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (err) {
        console.warn("Usando fotos locais:", err.message);
      }
    }
    return getLocalData(STORAGE_KEYS.FOTOS) || SEED_FOTOS;
  },

  async uploadFile(file, folder = 'fotos') {
    // Se o Firebase Storage estiver ativo, tenta subir lá
    if (isFirebaseActive() && storage) {
      try {
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storRef = ref(storage, `${folder}/${Date.now()}_${cleanName}`);
        const task = uploadBytesResumable(storRef, file);
        return await new Promise((resolve, reject) => {
          task.on('state_changed', null, reject, async () => {
            const url = await getDownloadURL(task.snapshot.ref);
            resolve(url);
          });
        });
      } catch (err) {
        console.warn("Upload no Firebase Storage falhou, convertendo em DataURL local:", err.message);
      }
    }

    // Fallback: Converte imagem para base64/dataURL local
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Erro ao ler imagem local"));
      reader.readAsDataURL(file);
    });
  },

  async add(item) {
    item.criadoEm = new Date().toISOString();
    if (isFirebaseActive() && db) {
      try {
        const docRef = await addDoc(collection(db, 'fotos'), {
          ...item,
          criadoEm: serverTimestamp()
        });
        item.id = docRef.id;
      } catch (err) {
        console.warn("Salvando foto localmente:", err.message);
      }
    }
    if (!item.id) item.id = "foto_" + Date.now() + "_" + Math.floor(Math.random()*1000);
    const list = getLocalData(STORAGE_KEYS.FOTOS) || [];
    list.unshift(item);
    setLocalData(STORAGE_KEYS.FOTOS, list);
    return item;
  },

  async deleteAlbum(albumNome) {
    if (isFirebaseActive() && db) {
      try {
        const snap = await getDocs(collection(db, 'fotos'));
        const toDelete = snap.docs.filter(d => d.data().album === albumNome);
        await Promise.all(toDelete.map(d => deleteDoc(doc(db, 'fotos', d.id))));
      } catch (err) {
        console.warn("Falha ao deletar álbum no Firebase:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.FOTOS) || [];
    const filtered = list.filter(f => f.album !== albumNome);
    setLocalData(STORAGE_KEYS.FOTOS, filtered);
    return true;
  }
};

// ============================================================
// LINKS / REDES SOCIAIS SERVICE
// ============================================================
export const LinksService = {
  async getAll() {
    if (isFirebaseActive() && db) {
      try {
        const snap = await getDocs(query(collection(db, 'links'), orderBy('criadoEm', 'desc')));
        if (!snap.empty) {
          return snap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (err) {
        console.warn("Usando links locais:", err.message);
      }
    }
    return getLocalData(STORAGE_KEYS.LINKS) || SEED_LINKS;
  },

  async add(item) {
    item.criadoEm = new Date().toISOString();
    if (isFirebaseActive() && db) {
      try {
        const docRef = await addDoc(collection(db, 'links'), {
          ...item,
          criadoEm: serverTimestamp()
        });
        item.id = docRef.id;
      } catch (err) {
        console.warn("Salvando link localmente:", err.message);
      }
    }
    if (!item.id) item.id = "link_" + Date.now();
    const list = getLocalData(STORAGE_KEYS.LINKS) || [];
    list.unshift(item);
    setLocalData(STORAGE_KEYS.LINKS, list);
    return item;
  },

  async update(id, data) {
    data.atualizadoEm = new Date().toISOString();
    if (isFirebaseActive() && db) {
      try {
        await updateDoc(doc(db, 'links', id), {
          ...data,
          atualizadoEm: serverTimestamp()
        });
      } catch (err) {
        console.warn("Falha no Firebase ao atualizar link:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.LINKS) || [];
    const idx = list.findIndex(l => l.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...data };
      setLocalData(STORAGE_KEYS.LINKS, list);
    }
    return true;
  },

  async delete(id) {
    if (isFirebaseActive() && db) {
      try {
        await deleteDoc(doc(db, 'links', id));
      } catch (err) {
        console.warn("Falha ao deletar link no Firebase:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.LINKS) || [];
    const filtered = list.filter(l => l.id !== id);
    setLocalData(STORAGE_KEYS.LINKS, filtered);
    return true;
  }
};

// ============================================================
// VERSÍCULOS SERVICE
// ============================================================
export const VersiculosService = {
  async getAll() {
    if (isFirebaseActive() && db) {
      try {
        const snap = await getDocs(collection(db, 'versiculo'));
        if (!snap.empty) {
          return snap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (err) {
        console.warn("Usando versículos locais:", err.message);
      }
    }
    return getLocalData(STORAGE_KEYS.VERSICULOS) || SEED_VERSICULOS;
  },

  async add(item) {
    if (isFirebaseActive() && db) {
      try {
        const docRef = await addDoc(collection(db, 'versiculo'), item);
        item.id = docRef.id;
      } catch (err) {
        console.warn("Salvando versículo localmente:", err.message);
      }
    }
    if (!item.id) item.id = "v_" + Date.now();
    const list = getLocalData(STORAGE_KEYS.VERSICULOS) || [];
    list.unshift(item);
    setLocalData(STORAGE_KEYS.VERSICULOS, list);
    return item;
  },

  async update(id, data) {
    if (isFirebaseActive() && db) {
      try {
        await updateDoc(doc(db, 'versiculo', id), data);
      } catch (err) {
        console.warn("Falha no Firebase ao atualizar versículo:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.VERSICULOS) || [];
    const idx = list.findIndex(v => v.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...data };
      setLocalData(STORAGE_KEYS.VERSICULOS, list);
    }
    return true;
  },

  async delete(id) {
    if (isFirebaseActive() && db) {
      try {
        await deleteDoc(doc(db, 'versiculo', id));
      } catch (err) {
        console.warn("Falha ao deletar versículo no Firebase:", err.message);
      }
    }
    const list = getLocalData(STORAGE_KEYS.VERSICULOS) || [];
    const filtered = list.filter(v => v.id !== id);
    setLocalData(STORAGE_KEYS.VERSICULOS, filtered);
    return true;
  }
};

// ============================================================
// SITE INFO & CONFIG SERVICE
// ============================================================
export const SiteInfoService = {
  async get() {
    if (isFirebaseActive() && db) {
      try {
        const snap = await getDoc(doc(db, 'config', 'siteInfo'));
        if (snap.exists()) {
          return snap.data();
        }
      } catch (err) {
        console.warn("Usando info do site local:", err.message);
      }
    }
    return getLocalData(STORAGE_KEYS.SITE_INFO) || SEED_SITE_INFO;
  },

  async save(info) {
    info.atualizadoEm = new Date().toISOString();
    if (isFirebaseActive() && db) {
      try {
        await setDoc(doc(db, 'config', 'siteInfo'), {
          ...info,
          atualizadoEm: serverTimestamp()
        });
      } catch (err) {
        console.warn("Falha ao salvar info do site no Firebase:", err.message);
      }
    }
    setLocalData(STORAGE_KEYS.SITE_INFO, info);
    return info;
  }
};
