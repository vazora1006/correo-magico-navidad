
const firebaseConfig = {
  apiKey: "AIzaSyCLpHGYPFI5zoGGE0aNLM2MAwZBLbNiGSE",
  authDomain: "carta-magica-80d7f.firebaseapp.com",
  databaseURL: "https://carta-magica-80d7f-default-rtdb.firebaseio.com",
  projectId: "carta-magica-80d7f",
  storageBucket: "carta-magica-80d7f.firebasestorage.app",
  messagingSenderId: "800368635839",
  appId: "1:800368635839:web:1a5db2771f80275a81fb0a"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

window.cmFirebase = {
  auth: firebase.auth(),
  db: firebase.database()
};
