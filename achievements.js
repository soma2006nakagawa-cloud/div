const titleLevels=window.ShibakoreData.titles();
const normalQuizSpots=window.ShibakoreData.quizSpotNames("normal");
const rareQuizSpots=window.ShibakoreData.quizSpotNames("rare");

function readArray(key){
  try{const value=JSON.parse(localStorage.getItem(key));return Array.isArray(value)?value:[]}
  catch(error){return []}
}

function readStampIds(){
  try{
    const value=JSON.parse(localStorage.getItem("collectedStamps"));
    if(Array.isArray(value))return value;
    return value&&typeof value==="object"?Object.keys(value):[];
  }catch(error){return []}
}

const totalScore=Number(localStorage.getItem("totalScore"))||0;
const answeredSpots=readArray("answeredSpots");
const visitedSpots=readArray("unlockedCollection");
const collectedStamps=readStampIds();
const collectionTotal=window.ShibakoreData.collectionSpots().length;
const normalAnswered=normalQuizSpots.filter(name=>answeredSpots.includes(name)).length;
const rareAnswered=rareQuizSpots.filter(name=>answeredSpots.includes(name)).length;

const achievementMetrics={
  visited:visitedSpots.length,
  stamps:collectedStamps.length,
  answered:answeredSpots.length,
  normalAnswered,
  rareAnswered,
  score:totalScore
};
const achievementTargets={
  collectionTotal,
  normalQuizTotal:normalQuizSpots.length
};
const achievements=window.ShibakoreData.achievements().map(item=>{
  const target=typeof item.target==="number"
    ? item.target
    : achievementTargets[item.target]||0;
  return {
    ...item,
    description:String(item.description||"")
      .replaceAll("{collectionTotal}",String(collectionTotal))
      .replaceAll("{normalQuizTotal}",String(normalQuizSpots.length)),
    done:(achievementMetrics[item.metric]||0)>=target
  };
});

let saved={};
try{saved=JSON.parse(localStorage.getItem("unlockedAchievements"))||{}}
catch(error){saved={}}
achievements.forEach(item=>{
  if(item.done&&!saved[item.id])saved[item.id]=new Date().toISOString();
  item.unlocked=item.done||Boolean(saved[item.id]);
});
localStorage.setItem("unlockedAchievements",JSON.stringify(saved));
window.dispatchEvent(new Event("shibakore-progress-changed"));

let currentTitle=titleLevels[0];
let nextTitle=null;
titleLevels.forEach(level=>{
  if(totalScore>=level.points)currentTitle=level;
  else if(!nextTitle)nextTitle=level;
});

document.getElementById("currentTitle").textContent=currentTitle.name;
document.getElementById("totalScore").textContent=`${totalScore.toLocaleString()} pt`;
document.getElementById("achievementCount").textContent=`${achievements.filter(item=>item.unlocked).length} / ${achievements.length}`;
document.getElementById("visitedCount").textContent=`${Math.min(visitedSpots.length,collectionTotal)} / ${collectionTotal}`;
document.getElementById("quizCount").textContent=answeredSpots.length;

if(nextTitle){
  document.getElementById("nextTitleLabel").textContent=`次の称号「${nextTitle.name}」まで`;
  document.getElementById("nextTitlePoints").textContent=`あと ${(nextTitle.points-totalScore).toLocaleString()} pt`;
  const range=nextTitle.points-currentTitle.points;
  document.getElementById("titleProgress").style.width=`${Math.max(0,Math.min(100,(totalScore-currentTitle.points)/range*100))}%`;
}else{
  document.getElementById("nextTitleLabel").textContent="最高称号を獲得済み";
  document.getElementById("nextTitlePoints").textContent="MAX";
  document.getElementById("titleProgress").style.width="100%";
}

document.getElementById("titleList").innerHTML=titleLevels.map(level=>{
  const unlocked=totalScore>=level.points;
  const current=level.name===currentTitle.name;
  return `<div class="title-item${unlocked?" unlocked":""}${current?" current":""}"><strong>${unlocked?"👑":"🔒"} ${level.name}</strong><span>${level.points.toLocaleString()}ポイント</span></div>`;
}).join("");

document.getElementById("achievementGrid").innerHTML=achievements.map(item=>`
  <article class="achievement${item.unlocked?" unlocked":""}">
    <div class="badge-icon">${item.unlocked?item.icon:"🔒"}</div>
    <div><h3>${item.unlocked?item.name:"？？？？？"}</h3><p>${item.description}</p>${item.unlocked?"<small>達成済み</small>":""}</div>
  </article>
`).join("");
