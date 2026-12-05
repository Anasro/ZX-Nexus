import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase,
  ref,
  push,
  onChildAdded,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyC6-ofFL8yQkAKA25yO2ztMKnVS8MIW304",
  authDomain: "zx-nexus.firebaseapp.com",
  projectId: "zx-nexus",
  storageBucket: "zx-nexus.firebasestorage.app",
  messagingSenderId: "715370353882",
  appId: "1:715370353882:web:5f00b7ce377cabb20581e3",
  measurementId: "G-383V9G2M5Z"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const storage = getStorage(app);
const provider = new GoogleAuthProvider();

const loginScreen = document.getElementById("login-screen");
const chatScreen = document.getElementById("chat-screen");
const googleLoginBtn = document.getElementById("google-login-btn");
const logoutBtn = document.getElementById("logout-btn");
const userAvatar = document.getElementById("user-avatar");
const userName = document.getElementById("user-name");
const messagesList = document.getElementById("messages-list");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const recordBtn = document.getElementById("record-btn");

const messagesRef = ref(db, "messages");
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;

googleLoginBtn.addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    alert("লগইন করতে সমস্যা হয়েছে: " + err.message);
  }
});

logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    loginScreen.classList.add("hidden");
    chatScreen.classList.remove("hidden");
    userName.textContent = user.displayName || "Gamer";
    if (user.photoURL) {
      userAvatar.src = user.photoURL;
      userAvatar.classList.remove("hidden");
    }
  } else {
    chatScreen.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    userAvatar.classList.add("hidden");
  }
});

async function sendTextMessage() {
  const user = auth.currentUser;
  const text = messageInput.value.trim();
  if (!user || !text) return;

  await push(messagesRef, {
    uid: user.uid,
    sender: user.displayName || "Gamer",
    type: "text",
    text: text,
    createdAt: serverTimestamp()
  });

  messageInput.value = "";
}

sendBtn.addEventListener("click", sendTextMessage);
messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendTextMessage();
});

recordBtn.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return;

  if (!isRecording) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      audioChunks = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunks.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks, { type: "audio/webm" });
        const fileName = `voice_${user.uid}_${Date.now()}.webm`;
        const fileRef = storageRef(storage, `voice_messages/${fileName}`);

        await uploadBytes(fileRef, audioBlob);
        const audioUrl = await getDownloadURL(fileRef);

        await push(messagesRef, {
          uid: user.uid,
          sender: user.displayName || "Gamer",
          type: "voice",
          audioUrl: audioUrl,
          createdAt: serverTimestamp()
        });

        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      isRecording = true;
      recordBtn.textContent = "বন্ধ করুন";
      recordBtn.classList.add("recording");
    } catch (err) {
      alert("মাইক্রোফোন চালু করা যায়নি: " + err.message);
    }
  } else {
    mediaRecorder.stop();
    isRecording = false;
    recordBtn.textContent = "ভয়েস";
    recordBtn.classList.remove("recording");
  }
});

onChildAdded(messagesRef, (snapshot) => {
  const data = snapshot.val();
  if (!data) return;

  const item = document.createElement("div");
  item.className = "msg-item";

  const senderEl = document.createElement("div");
  senderEl.className = "msg-sender";
  senderEl.textContent = data.sender || "Gamer";
  item.appendChild(senderEl);

  if (data.type === "voice" && data.audioUrl) {
    const audioEl = document.createElement("audio");
    audioEl.className = "msg-audio";
    audioEl.controls = true;
    audioEl.src = data.audioUrl;
    item.appendChild(audioEl);
  } else if (data.text) {
    const textEl = document.createElement("div");
    textEl.className = "msg-text";
    textEl.textContent = data.text;
    item.appendChild(textEl);
  }

  messagesList.appendChild(item);
  messagesList.scrollTop = messagesList.scrollHeight;
});
