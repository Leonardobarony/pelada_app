// Configuração do Firebase. Estes valores NÃO são secretos: a proteção vem do firestore.rules.
// Cole aqui o objeto firebaseConfig do console (Configurações do projeto → Seus apps → Web).
// Depois de trocar este arquivo, incremente a versão do cache em sw.js.
window.PELADA_CONFIG = {
  firebase: {
    apiKey: 'COLE_AQUI_A_API_KEY',
    authDomain: 'SEU-PROJETO.firebaseapp.com',
    projectId: 'SEU-PROJETO',
    storageBucket: 'SEU-PROJETO.appspot.com',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:0000000000000000',
  },
};
