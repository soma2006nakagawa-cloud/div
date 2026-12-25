const STORAGE_KEYS=[
  "totalScore",
  "answeredSpots",
  "arrivalSpots",
  "unlockedCollection",
  "answeredManagedQuizzes",
  "favoriteSpots",
  "visitHistory",
  "dailyMissions",
  "missionProgress",
  "collectedStamps",
  "stampRewardsAwarded",
  "unlockedAchievements",
  "profileNickname",
  "profileBio",
  "profileAvatar"
];

function readArray(key){
  try{const value=JSON.parse(localStorage.getItem(key));return Array.isArray(value)?value:[]}
  catch(error){return []}
}

function readStampCount(){
  try{
    const value=JSON.parse(localStorage.getItem("collectedStamps"));
    if(Array.isArray(value))return value.length;
    return value&&typeof value==="object"?Object.keys(value).length:0;
  }catch(error){return 0}
}

function renderSummary(){
  document.getElementById("settingsPoints").textContent=(Number(localStorage.getItem("totalScore"))||0).toLocaleString();
  document.getElementById("settingsCollection").textContent=readArray("unlockedCollection").length;
  document.getElementById("settingsStamps").textContent=readStampCount();
  document.getElementById("settingsQuizzes").textContent=readArray("answeredSpots").length;
}

let messageTimer=null;
function showMessage(message){
  const element=document.getElementById("settingsMessage");
  element.textContent=message;
  element.classList.add("show");
  window.clearTimeout(messageTimer);
  messageTimer=window.setTimeout(()=>element.classList.remove("show"),3000);
}

function exportProgress(){
  const data={};
  STORAGE_KEYS.forEach(key=>{data[key]=localStorage.getItem(key)});
  const payload={app:"shibakore",version:1,exportedAt:new Date().toISOString(),data};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  const date=new Date().toISOString().slice(0,10);
  link.href=url;
  link.download=`shibakore-backup-${date}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showMessage("進捗データを保存しました。");
}

async function importProgress(file){
  try{
    if(file.size>2*1024*1024)throw new Error("バックアップファイルが大きすぎます。");
    const payload=JSON.parse(await file.text());
    if(payload.app!=="shibakore"||!payload.data||typeof payload.data!=="object"){
      throw new Error("しばコレのバックアップファイルではありません。");
    }
    if(payload.version!==1||Array.isArray(payload.data))throw new Error("対応していないバックアップ形式です。");
    if(payload.data.totalScore!=null){
      const n=Number(payload.data.totalScore);
      if(typeof payload.data.totalScore!=="string"||!/^\d+$/.test(payload.data.totalScore)||!Number.isSafeInteger(n)||n<0||n>10000000)throw new Error("ポイントの値が不正です。");
    }
    for(const key of ["answeredSpots","arrivalSpots","unlockedCollection","answeredManagedQuizzes","favoriteSpots"]){
      if(payload.data[key]==null)continue;
      const values=JSON.parse(payload.data[key]);
      if(!Array.isArray(values)||values.some(v=>typeof v!=="string"))throw new Error("進捗データの形式が不正です。");
    }
    if(!window.confirm("現在の進捗をバックアップの内容で上書きしますか？"))return;
    STORAGE_KEYS.forEach(key=>{
      const value=payload.data[key];
      if(typeof value==="string")localStorage.setItem(key,value);
      else localStorage.removeItem(key);
    });
    localStorage.setItem("shibakoreForceCloudReplace","1");
    window.dispatchEvent(new Event("shibakore-progress-changed"));
    renderSummary();
    showMessage("進捗データを復元しました。");
  }catch(error){
    showMessage(error.message||"復元に失敗しました。");
  }
}

document.getElementById("exportButton").addEventListener("click",exportProgress);
document.getElementById("importButton").addEventListener("click",()=>document.getElementById("importInput").click());
document.getElementById("importInput").addEventListener("change",event=>{
  const file=event.target.files[0];
  if(file)importProgress(file);
  event.target.value="";
});
document.getElementById("resetButton").addEventListener("click",()=>{
  if(!window.confirm("すべての進捗を削除します。この操作は元に戻せません。"))return;
  STORAGE_KEYS.forEach(key=>localStorage.removeItem(key));
  localStorage.setItem("shibakoreForceCloudReplace","1");
  window.dispatchEvent(new Event("shibakore-progress-changed"));
  renderSummary();
  showMessage("進捗データを初期化しました。");
});

renderSummary();
