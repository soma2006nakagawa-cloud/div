import {initializeApp} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  linkWithPopup,
  onIdTokenChanged,
  signInAnonymously,
  signInWithPopup,
  signOut as firebaseSignOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig={
  apiKey:"AIzaSyAMfe2E1krjRQtqOZBDyEbku1vciGh9Pvg",
  authDomain:"sibacore-691e4.firebaseapp.com",
  projectId:"sibacore-691e4",
  storageBucket:"sibacore-691e4.firebasestorage.app",
  messagingSenderId:"281864017530",
  appId:"1:281864017530:web:11dacdb897b0b42791cdc3"
};

const PROGRESS_KEYS=[
  "totalScore",
  "answeredSpots",
  "arrivalSpots",
  "unlockedCollection",
  "collectedStamps",
  "stampRewardsAwarded",
  "unlockedAchievements"
];
const ARRAY_KEYS=["answeredSpots","arrivalSpots","unlockedCollection"];
const OBJECT_KEYS=["collectedStamps","unlockedAchievements"];
const OWNER_KEY="shibakoreDataOwner";
const FORCE_REPLACE_KEY="shibakoreForceCloudReplace";
const MERGE_NEXT_LOGIN_KEY="shibakoreMergeNextLogin";

const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const db=getFirestore(app);
const googleProvider=new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt:"select_account"});

let syncTimer=null;
let syncing=false;

function emit(name,detail={}){
  window.dispatchEvent(new CustomEvent(name,{detail}));
}

function toPublicUser(user){
  if(!user)return null;
  return {
    uid:user.uid,
    displayName:user.displayName||null,
    email:user.email||null,
    photoURL:user.photoURL||null,
    isAnonymous:user.isAnonymous
  };
}

function readProgress(){
  const progress={};
  PROGRESS_KEYS.forEach(key=>{
    const value=localStorage.getItem(key);
    if(value!==null)progress[key]=value;
  });
  return progress;
}

function parseProgressJson(value){
  if(typeof value!=="string")return {};
  try{
    const data=JSON.parse(value);
    if(!data||typeof data!=="object"||Array.isArray(data))return {};
    return Object.fromEntries(PROGRESS_KEYS.filter(key=>typeof data[key]==="string").map(key=>[key,data[key]]));
  }catch(error){
    return {};
  }
}

function parseJson(value,fallback){
  try{return JSON.parse(value)??fallback}catch(error){return fallback}
}

function normalizeObject(value){
  if(Array.isArray(value))return Object.fromEntries(value.map(id=>[id,{date:null}]));
  return value&&typeof value==="object"?value:{};
}

function mergeProgress(cloud,local){
  const merged={};
  const cloudScore=Number(cloud.totalScore)||0;
  const localScore=Number(local.totalScore)||0;
  if(cloud.totalScore!==undefined||local.totalScore!==undefined){
    merged.totalScore=String(Math.max(cloudScore,localScore));
  }

  ARRAY_KEYS.forEach(key=>{
    const cloudItems=parseJson(cloud[key],[]);
    const localItems=parseJson(local[key],[]);
    const values=[
      ...(Array.isArray(cloudItems)?cloudItems:[]),
      ...(Array.isArray(localItems)?localItems:[])
    ].filter(value=>typeof value==="string"&&value);
    if(values.length||cloud[key]!==undefined||local[key]!==undefined){
      merged[key]=JSON.stringify([...new Set(values)]);
    }
  });

  OBJECT_KEYS.forEach(key=>{
    const cloudObject=normalizeObject(parseJson(cloud[key],{}));
    const localObject=normalizeObject(parseJson(local[key],{}));
    const value={...cloudObject,...localObject};
    if(Object.keys(value).length||cloud[key]!==undefined||local[key]!==undefined){
      merged[key]=JSON.stringify(value);
    }
  });

  const reward=local.stampRewardsAwarded||cloud.stampRewardsAwarded;
  if(reward!==undefined)merged.stampRewardsAwarded=reward;
  return merged;
}

function replaceLocalProgress(progress){
  let changed=false;
  PROGRESS_KEYS.forEach(key=>{
    const next=typeof progress[key]==="string"?progress[key]:null;
    const current=localStorage.getItem(key);
    if(next===null){
      if(current!==null){localStorage.removeItem(key);changed=true}
    }else if(current!==next){
      localStorage.setItem(key,next);
      changed=true;
    }
  });
  return changed;
}

function progressDiffers(first,second){
  return PROGRESS_KEYS.some(key=>(first[key]??null)!==(second[key]??null));
}

function profileFields(user){
  return {
    displayName:user.displayName||(user.isAnonymous?"ゲストユーザー":"しばコレユーザー"),
    email:user.email||null,
    photoURL:user.photoURL||null,
    isAnonymous:user.isAnonymous,
    lastLoginAt:serverTimestamp()
  };
}

async function writeUserProgress(user,progress,extra={}){
  await setDoc(doc(db,"users",user.uid),{
    ...profileFields(user),
    ...extra,
    progressJson:JSON.stringify(progress),
    updatedAt:serverTimestamp()
  },{merge:true});
}

async function synchronizeUser(user){
  if(syncing)return;
  syncing=true;
  emit("shibakore-sync-status",{state:"syncing",message:"進捗を同期しています…"});
  try{
    const reference=doc(db,"users",user.uid);
    const snapshot=await getDoc(reference);
    const cloud=snapshot.exists()?parseProgressJson(snapshot.data().progressJson):{};
    const local=readProgress();
    const owner=localStorage.getItem(OWNER_KEY);
    const forceReplace=localStorage.getItem(FORCE_REPLACE_KEY)==="1";
    const mergeNext=sessionStorage.getItem(MERGE_NEXT_LOGIN_KEY)==="1";
    const mayMerge=!owner||owner==="local"||owner===user.uid||mergeNext;
    const merged=forceReplace?local:(mayMerge?mergeProgress(cloud,local):cloud);
    const changed=replaceLocalProgress(merged);

    localStorage.setItem(OWNER_KEY,user.uid);
    localStorage.removeItem(FORCE_REPLACE_KEY);
    sessionStorage.removeItem(MERGE_NEXT_LOGIN_KEY);
    const cloudNeedsUpdate=!snapshot.exists()||progressDiffers(cloud,merged);
    if(cloudNeedsUpdate){
      await writeUserProgress(user,merged,snapshot.exists()?{}:{createdAt:serverTimestamp()});
    }

    emit("shibakore-sync-status",{state:"synced",message:"進捗をクラウドに同期しました。"});
    emit("shibakore-data-synced",{changed});
    if(changed)window.setTimeout(()=>location.reload(),80);
  }catch(error){
    console.error("Firebase synchronization failed",error);
    emit("shibakore-sync-status",{state:"error",message:"クラウド同期に失敗しました。端末内のデータはそのまま利用できます。",error});
  }finally{
    syncing=false;
  }
}

async function pushProgress(){
  const user=auth.currentUser;
  if(!user)return false;
  try{
    await writeUserProgress(user,readProgress());
    localStorage.setItem(OWNER_KEY,user.uid);
    localStorage.removeItem(FORCE_REPLACE_KEY);
    emit("shibakore-sync-status",{state:"synced",message:"進捗を保存しました。"});
    return true;
  }catch(error){
    console.error("Firebase upload failed",error);
    emit("shibakore-sync-status",{state:"error",message:"クラウドへの保存に失敗しました。",error});
    return false;
  }
}

function scheduleProgressPush(){
  window.clearTimeout(syncTimer);
  syncTimer=window.setTimeout(pushProgress,700);
}

async function signInGoogle(){
  sessionStorage.setItem(MERGE_NEXT_LOGIN_KEY,"1");
  const user=auth.currentUser;
  if(user&&!user.isAnonymous)return user;
  if(user?.isAnonymous){
    try{
      return (await linkWithPopup(user,googleProvider)).user;
    }catch(error){
      if(!["auth/credential-already-in-use","auth/email-already-in-use","auth/account-exists-with-different-credential"].includes(error.code))throw error;
      await firebaseSignOut(auth);
    }
  }
  return (await signInWithPopup(auth,googleProvider)).user;
}

async function signInGuest(){
  if(auth.currentUser)return auth.currentUser;
  sessionStorage.setItem(MERGE_NEXT_LOGIN_KEY,"1");
  return (await signInAnonymously(auth)).user;
}

async function signOutUser(){
  const saved=await pushProgress();
  if(!saved){
    const error=new Error("進捗をクラウドに保存できなかったため、ログアウトを中止しました。通信状態を確認してください。");
    error.code="shibakore/sync-failed";
    throw error;
  }
  await firebaseSignOut(auth);
  PROGRESS_KEYS.forEach(key=>localStorage.removeItem(key));
  localStorage.setItem(OWNER_KEY,"local");
  location.reload();
}

const api={
  ready:true,
  user:null,
  getUser:()=>toPublicUser(auth.currentUser),
  signInGoogle,
  signInGuest,
  signOut:signOutUser,
  syncNow:pushProgress,
  replaceCloudProgress:()=>{
    localStorage.setItem(FORCE_REPLACE_KEY,"1");
    return pushProgress();
  }
};
window.ShibakoreFirebase=api;

window.addEventListener("shibakore-progress-changed",scheduleProgressPush);

onIdTokenChanged(auth,async user=>{
  api.user=toPublicUser(user);
  emit("shibakore-auth-state",{user:api.user});
  if(user)await synchronizeUser(user);
});

