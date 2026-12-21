const firebaseConfig = {
  apiKey: "AIzaSyB5yaVFKh2sB-r-BEvgz3Sbf__EXlUxO_U",
  authDomain: "sistemaagendamento-3f116.firebaseapp.com",
  projectId: "sistemaagendamento-3f116",
  storageBucket: "sistemaagendamento-3f116.appspot.com",
  messagingSenderId: "506616246432",
  appId: "1:506616246432:web:e1d67bb501dd28008199c5"
};

// 🔥 GARANTE QUE FIREBASE EXISTE
if (!window.firebase) {
  console.error("Firebase não carregou. Verifique os scripts CDN.");
}

// INIT
firebase.initializeApp(firebaseConfig);

window.auth = firebase.auth();
window.db = firebase.firestore();

// 🔥 SEMPRE FORÇA SESSÃO
auth.setPersistence(firebase.auth.Auth.Persistence.SESSION)
  .then(() => {
      console.log("Persistência: SESSION ativa");
  })
  .catch(console.error);