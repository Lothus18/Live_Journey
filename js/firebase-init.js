// js/firebase-init.js
// ============================================================
// Inicialização Inteligente do Firebase
// Se as chaves reais forem informadas, conecta aos serviços do Firebase.
// Caso contrário, opera graciosamente no Modo Local / Contingência.
// ============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getFirestore }   from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { getAuth }        from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getStorage }     from "https://www.gstatic.com/firebasejs/11.0.1/firebase-storage.js";

// 🔴 CONFIGURAÇÃO PADRÃO DO SEU PROJETO FIREBASE
// Se preferir, você também pode colar suas chaves direto pelo Painel Admin > Configurar Firebase!
const defaultFirebaseConfig = {
  apiKey:            "COLE_AQUI_SUA_API_KEY",
  authDomain:        "COLE_AQUI.firebaseapp.com",
  projectId:         "COLE_AQUI_SEU_PROJECT_ID",
  storageBucket:     "COLE_AQUI.appspot.com",
  messagingSenderId: "COLE_AQUI_SENDER_ID",
  appId:             "COLE_AQUI_APP_ID"
};

// Verifica se há configuração personalizada salva pelo Painel Admin
function getActiveConfig() {
  try {
    const saved = localStorage.getItem('teens_custom_firebase_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.apiKey && !parsed.apiKey.includes('COLE_AQUI')) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn("Erro ao ler config do Firebase do LocalStorage:", e);
  }
  return defaultFirebaseConfig;
}

const firebaseConfig = getActiveConfig();

function checkHasValidConfig(cfg) {
  return Boolean(
    cfg &&
    cfg.apiKey &&
    !cfg.apiKey.includes('COLE_AQUI') &&
    cfg.projectId &&
    !cfg.projectId.includes('COLE_AQUI')
  );
}

const hasValidConfig = checkHasValidConfig(firebaseConfig);

let app = null;
let db = null;
let auth = null;
let storage = null;
let firebaseInitializedSuccessfully = false;

if (hasValidConfig) {
  try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
    storage = getStorage(app);
    firebaseInitializedSuccessfully = true;
    console.log("🔥 Firebase conectado com sucesso ao projeto:", firebaseConfig.projectId);
  } catch (err) {
    console.warn("⚠️ Não foi possível inicializar o Firebase. Ativando Modo Local:", err.message);
  }
} else {
  console.info("💡 Modo Local / Offline ativado. O site e painel de administração estão funcionando com LocalStorage e dados dinâmicos da IIGD Alcântara!");
}

export function isFirebaseActive() {
  return firebaseInitializedSuccessfully;
}

export function getFirebaseConfig() {
  return firebaseConfig;
}

export function saveCustomFirebaseConfig(configObject) {
  if (configObject && configObject.apiKey) {
    localStorage.setItem('teens_custom_firebase_config', JSON.stringify(configObject));
    return true;
  }
  return false;
}

export function removeCustomFirebaseConfig() {
  localStorage.removeItem('teens_custom_firebase_config');
}

export { app, db, auth, storage, firebaseConfig };
