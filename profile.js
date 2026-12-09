const titleLevels=[
  {name:"新発田ビギナー",points:0},
  {name:"街歩き見習い",points:500},
  {name:"新発田探検家",points:1500},
  {name:"しばコレマスター",points:3000},
  {name:"新発田観光名人",points:4250}
];

function readArray(key){
  try{const value=JSON.parse(localStorage.getItem(key));return Array.isArray(value)?value:[]}
  catch(error){return []}
}

function readObject(key){
  try{const value=JSON.parse(localStorage.getItem(key));return value&&typeof value==="object"?value:{}}
  catch(error){return {}}
}

function stampCount(){
  const value=readObject("collectedStamps");
  return Array.isArray(value)?value.length:Object.keys(value).length;
}

function percent(value,total){return total?Math.min(100,Math.round(value/total*100)):0}

const totalScore=Number(localStorage.getItem("totalScore"))||0;
const collectionTotal=(window.COLLECTION_SPOTS||[]).length||21;
const unlockedCollection=readArray("unlockedCollection").length;
const stamps=stampCount();
const answeredSpots=readArray("answeredSpots");
const quizzes=answeredSpots.length;
const achievementTotal=13;

const normalQuizSpots=["新発田城跡","清水園","蔵春閣","東公園のSL","諏訪神社","新発田市役所","王紋酒造","五十公野公園","五十公野森林館","カルチャーセンター","新発田駅","あやめの湯","イクネスしばた","市民文化会館","新発田歴史図書館","旧新発田市役所","新潟職能短大","菊水","ボン・タケダ"];
const rareQuizSpots=["藤倉メンチカツや","いっぷく","文化洋食ino","やすけカレー","お食事処 蒲城","コーヒーマリーナ 煉瓦屋","パーラーやお屋"];
const normalAnswered=normalQuizSpots.filter(name=>answeredSpots.includes(name)).length;
const rareAnswered=rareQuizSpots.filter(name=>answeredSpots.includes(name)).length;
const unlockedAchievements=[
  unlockedCollection>=1,
  unlockedCollection>=3,
  unlockedCollection>=collectionTotal,
  stamps>=1,
  stamps>=collectionTotal,
  quizzes>=1,
  quizzes>=5,
  normalAnswered>=normalQuizSpots.length,
  rareAnswered>=1,
  totalScore>=500,
  totalScore>=1500,
  totalScore>=3000,
  totalScore>=4250
].filter(Boolean).length;

let currentTitle=titleLevels[0],nextTitle=null;
titleLevels.forEach(level=>{
  if(totalScore>=level.points)currentTitle=level;
  else if(!nextTitle)nextTitle=level;
});

document.getElementById("currentTitle").textContent=currentTitle.name;
document.getElementById("totalScore").textContent=`${totalScore.toLocaleString()} pt`;
document.getElementById("collectionCount").textContent=`${Math.min(unlockedCollection,collectionTotal)} / ${collectionTotal}`;
document.getElementById("stampCount").textContent=`${Math.min(stamps,collectionTotal)} / ${collectionTotal}`;
document.getElementById("quizCount").textContent=quizzes;
document.getElementById("achievementCount").textContent=`${Math.min(unlockedAchievements,achievementTotal)} / ${achievementTotal}`;

if(nextTitle){
  const range=nextTitle.points-currentTitle.points;
  const progress=Math.max(0,Math.min(100,(totalScore-currentTitle.points)/range*100));
  document.getElementById("nextTitleLabel").textContent=`次の称号「${nextTitle.name}」まで`;
  document.getElementById("nextTitlePoints").textContent=`あと${(nextTitle.points-totalScore).toLocaleString()} pt`;
  document.getElementById("titleProgress").style.width=`${progress}%`;
}else{
  document.getElementById("nextTitleLabel").textContent="最高称号を獲得済み";
  document.getElementById("nextTitlePoints").textContent="MAX";
  document.getElementById("titleProgress").style.width="100%";
}

const progressItems=[
  ["collection",Math.min(unlockedCollection,collectionTotal),collectionTotal],
  ["stamp",Math.min(stamps,collectionTotal),collectionTotal],
  ["achievement",Math.min(unlockedAchievements,achievementTotal),achievementTotal]
];
progressItems.forEach(([id,value,total])=>{
  const rate=percent(value,total);
  document.getElementById(`${id}Percent`).textContent=`${rate}%`;
  document.getElementById(`${id}Progress`).style.width=`${rate}%`;
});

const accountElements={
  avatar:document.getElementById("accountAvatar"),
  photo:document.getElementById("accountPhoto"),
  name:document.getElementById("accountName"),
  email:document.getElementById("accountEmail"),
  message:document.getElementById("authMessage"),
  google:document.getElementById("googleLoginButton"),
  guest:document.getElementById("guestLoginButton"),
  logout:document.getElementById("logoutButton")
};

function setAuthBusy(busy){
  [accountElements.google,accountElements.guest,accountElements.logout].forEach(button=>button.disabled=busy);
}

function setAuthMessage(message,type=""){
  accountElements.message.textContent=message;
  accountElements.message.className=`auth-message${type?` ${type}`:""}`;
}

function renderAccount(user){
  if(!user){
    accountElements.name.textContent="未ログイン";
    accountElements.email.textContent="ログインすると進捗をクラウドに保存できます。";
    accountElements.avatar.hidden=false;
    accountElements.photo.hidden=true;
    accountElements.google.hidden=false;
    accountElements.google.textContent="Googleでログイン";
    accountElements.guest.hidden=false;
    accountElements.logout.hidden=true;
    setAuthMessage("端末内に進捗を保存しています。");
    return;
  }

  const settings=window.ShibakoreFirebase?.getProfileSettings?.()||{};
  accountElements.name.textContent=settings.nickname||(user.isAnonymous?"ゲストユーザー":user.displayName||"しばコレユーザー");
  accountElements.email.textContent=user.isAnonymous?"この端末のゲストアカウント":user.email||"Googleアカウントでログイン中";
  if(user.photoURL&&!user.isAnonymous){
    accountElements.photo.src=user.photoURL;
    accountElements.photo.alt=`${accountElements.name.textContent}のプロフィール画像`;
    accountElements.photo.hidden=false;
    accountElements.avatar.hidden=true;
  }else{
    accountElements.avatar.textContent=settings.avatarEmoji||(user.isAnonymous?"🚶":"👤");
    accountElements.avatar.hidden=false;
    accountElements.photo.hidden=true;
  }
  accountElements.google.hidden=!user.isAnonymous;
  accountElements.google.textContent="Googleアカウントと連携";
  accountElements.guest.hidden=true;
  accountElements.logout.hidden=false;
  setAuthMessage(user.isAnonymous?"ゲストの進捗をクラウドに保存しています。":"Googleアカウントに進捗を同期しています。","success");
}

function firebaseErrorMessage(error){
  const messages={
    "auth/popup-closed-by-user":"ログイン画面が閉じられました。",
    "auth/popup-blocked":"ログイン画面がブロックされました。ポップアップを許可してください。",
    "auth/unauthorized-domain":"GitHub PagesのドメインがFirebaseで許可されていません。",
    "auth/operation-not-allowed":"Firebaseでこのログイン方法が有効になっていません。",
    "shibakore/sync-failed":"進捗を保存できなかったため、ログアウトを中止しました。通信状態を確認してください。",
    "permission-denied":"Firestoreのセキュリティルールを確認してください。"
  };
  return messages[error?.code]||error?.message||"ログイン処理に失敗しました。";
}

accountElements.google.addEventListener("click",async()=>{
  const service=window.ShibakoreFirebase;
  if(!service){setAuthMessage("Firebaseを読み込んでいます。少し待ってからもう一度押してください。","error");return}
  setAuthBusy(true);
  setAuthMessage("Googleログインを開いています…");
  try{await service.signInGoogle()}
  catch(error){setAuthMessage(firebaseErrorMessage(error),"error")}
  finally{setAuthBusy(false)}
});

accountElements.guest.addEventListener("click",async()=>{
  const service=window.ShibakoreFirebase;
  if(!service){setAuthMessage("Firebaseを読み込んでいます。少し待ってからもう一度押してください。","error");return}
  setAuthBusy(true);
  setAuthMessage("ゲストアカウントを作成しています…");
  try{await service.signInGuest()}
  catch(error){setAuthMessage(firebaseErrorMessage(error),"error")}
  finally{setAuthBusy(false)}
});

accountElements.logout.addEventListener("click",async()=>{
  const service=window.ShibakoreFirebase;
  if(!service)return;
  if(!window.confirm("ログアウトしますか？ 進捗はクラウドに保存されます。"))return;
  setAuthBusy(true);
  try{await service.signOut()}
  catch(error){setAuthMessage(firebaseErrorMessage(error),"error");setAuthBusy(false)}
});

window.addEventListener("shibakore-auth-state",event=>renderAccount(event.detail.user));
window.addEventListener("shibakore-sync-status",event=>{
  const {state,message}=event.detail;
  setAuthMessage(message,state==="error"?"error":state==="synced"?"success":"");
});

function populateProfileForm(){
  const service=window.ShibakoreFirebase;
  if(!service)return;
  const settings=service.getProfileSettings();
  document.getElementById("profileNickname").value=settings.nickname||"";
  document.getElementById("profileBio").value=settings.bio||"";
  document.getElementById("profileAvatar").value=settings.avatarEmoji||"👤";
}

document.getElementById("profileEditForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const service=window.ShibakoreFirebase;
  const message=document.getElementById("profileEditMessage");
  if(!service){message.textContent="Firebaseを読み込んでいます。";return}
  const button=event.submitter;
  try{
    button.disabled=true;
    const settings=await service.updateProfileSettings({
      nickname:document.getElementById("profileNickname").value,
      bio:document.getElementById("profileBio").value,
      avatarEmoji:document.getElementById("profileAvatar").value
    });
    message.textContent="プロフィールを保存しました。";
    message.className="feature-message success";
    const user=service.getUser();
    if(user)renderAccount(user);
  }catch(error){message.textContent=error.message;message.className="feature-message error"}
  finally{button.disabled=false}
});

window.addEventListener("shibakore-auth-state",populateProfileForm);
window.addEventListener("shibakore-data-synced",populateProfileForm);
window.addEventListener("shibakore-profile-updated",populateProfileForm);

if(window.ShibakoreFirebase){renderAccount(window.ShibakoreFirebase.getUser());populateProfileForm()}
