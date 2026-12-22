import { auth, db } from "./firebase-service.js";
import {
  collection,
  doc,
  getCountFromServer,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const ACTIVE_WINDOW_MS = 2 * 60 * 1000;
const REFRESH_INTERVAL_MS = 60 * 1000;

const statusElement = document.getElementById("onlineUsers");
const statusTextElement = document.getElementById("onlineUsersText");

let refreshTimer = null;
let refreshInProgress = false;

function updateStatus(state, text) {
  if (!statusElement || !statusTextElement) return;

  statusElement.dataset.state = state;
  statusElement.setAttribute("aria-busy", state === "loading" ? "true" : "false");
  statusTextElement.textContent = text;
}

async function refreshOnlineUsers() {
  const user = auth.currentUser;
  if (!user || document.hidden || refreshInProgress) return;

  refreshInProgress = true;

  try {
    await setDoc(doc(db, "presence", user.uid), {
      lastSeen: serverTimestamp()
    });

    const activeSince = Timestamp.fromMillis(Date.now() - ACTIVE_WINDOW_MS);
    const activeUsersQuery = query(
      collection(db, "presence"),
      where("lastSeen", ">=", activeSince)
    );
    const snapshot = await getCountFromServer(activeUsersQuery);
    const count = snapshot.data().count;

    updateStatus("online", `現在 ${count.toLocaleString("ja-JP")}人が利用中`);
  } catch (error) {
    console.warn("利用人数を取得できませんでした。", error);
    updateStatus("error", "現在の利用人数 --");
  } finally {
    refreshInProgress = false;
  }
}

function stopPresenceUpdates() {
  if (refreshTimer !== null) {
    window.clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

function startPresenceUpdates() {
  stopPresenceUpdates();

  if (!auth.currentUser || document.hidden) return;

  updateStatus("loading", "利用人数を確認中");
  void refreshOnlineUsers();
  refreshTimer = window.setInterval(() => {
    void refreshOnlineUsers();
  }, REFRESH_INTERVAL_MS);
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopPresenceUpdates();
  } else {
    startPresenceUpdates();
  }
});

window.addEventListener("shibakore-auth-state", (event) => {
  if (event.detail?.user) {
    startPresenceUpdates();
  } else {
    stopPresenceUpdates();
    updateStatus("loading", "ログインを確認中");
  }
});

window.addEventListener("pagehide", stopPresenceUpdates);

await auth.authStateReady();
if (auth.currentUser) {
  startPresenceUpdates();
}
