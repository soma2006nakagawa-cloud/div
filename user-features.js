(function(){
  const FAVORITES_KEY="favoriteSpots";
  const VISITS_KEY="visitHistory";
  const MISSIONS_KEY="missionProgress";
  const LEGACY_MISSIONS_KEY="dailyMissions";
  const VISIT_COOLDOWN=6*60*60*1000;
  const VISIT_WRITE_THROTTLE=15*60*1000;

  const missionDefinitions=[
    {id:"visit_one",icon:"📍",name:"街へ出かけよう",description:"スポットを1か所訪問",target:1,type:"visits",reward:100},
    {id:"favorite_one",icon:"❤️",name:"行きたい場所",description:"新しいスポットをお気に入り登録",target:1,type:"favorites",reward:50},
    {id:"view_three",icon:"📖",name:"まちを知ろう",description:"スポット詳細を3か所見る",target:3,type:"views",reward:60},
    {id:"quiz_one",icon:"💡",name:"今日の腕試し",description:"クイズを1問完了",target:1,type:"quizzes",reward:100}
  ];

  function readJson(key,fallback){
    try{return JSON.parse(localStorage.getItem(key))??fallback}catch(error){return fallback}
  }

  function writeJson(key,value){
    localStorage.setItem(key,JSON.stringify(value));
    window.dispatchEvent(new Event("shibakore-progress-changed"));
    window.dispatchEvent(new CustomEvent("shibakore-user-updated",{detail:{key,value}}));
  }

  function getFavorites(){
    const value=readJson(FAVORITES_KEY,[]);
    return Array.isArray(value)?value:[];
  }

  function isFavorite(spotId){return getFavorites().includes(spotId)}

  function normalizeMissionProgress(value){
    const progress=value&&typeof value==="object"&&!Array.isArray(value)?value:{};
    return {
      visits:Array.isArray(progress.visits)?progress.visits:[],
      favorites:Array.isArray(progress.favorites)?progress.favorites:[],
      views:Array.isArray(progress.views)?progress.views:[],
      quizzes:Array.isArray(progress.quizzes)?progress.quizzes:[],
      claimed:Array.isArray(progress.claimed)?progress.claimed:[]
    };
  }

  function missionProgress(){
    const saved=readJson(MISSIONS_KEY,null);
    if(saved&&typeof saved==="object"&&!Array.isArray(saved))return normalizeMissionProgress(saved);

    const migrated=normalizeMissionProgress({});
    const legacy=readJson(LEGACY_MISSIONS_KEY,{});
    Object.values(legacy&&typeof legacy==="object"?legacy:{}).forEach(day=>{
      const value=normalizeMissionProgress(day);
      Object.keys(migrated).forEach(type=>{
        migrated[type]=[...new Set([...migrated[type],...value[type]])];
      });
    });
    if(Object.values(migrated).some(values=>values.length)){
      localStorage.setItem(MISSIONS_KEY,JSON.stringify(migrated));
    }
    return migrated;
  }

  function updateMission(type,id){
    if(!["visits","favorites","views","quizzes"].includes(type)||!id)return;
    const progress=missionProgress();
    if(progress[type].includes(id))return false;
    progress[type].push(id);
    writeJson(MISSIONS_KEY,progress);
    return true;
  }

  function toggleFavorite(spotId){
    const favorites=getFavorites();
    const exists=favorites.includes(spotId);
    const next=exists?favorites.filter(id=>id!==spotId):[...favorites,spotId];
    writeJson(FAVORITES_KEY,next);
    if(!exists)updateMission("favorites",spotId);
    return !exists;
  }

  function getVisits(){
    const value=readJson(VISITS_KEY,{});
    return value&&typeof value==="object"&&!Array.isArray(value)?value:{};
  }

  function recordVisit(spotId,name=""){
    if(!spotId)return;
    const visits=getVisits();
    const previous=visits[spotId]||{};
    const now=Date.now();
    const previousTime=Date.parse(previous.lastVisited||0)||0;
    if(previousTime&&now-previousTime<VISIT_WRITE_THROTTLE){
      updateMission("visits",spotId);
      return;
    }
    visits[spotId]={
      name:name||previous.name||spotId,
      firstVisited:previous.firstVisited||new Date(now).toISOString(),
      lastVisited:new Date(now).toISOString(),
      count:(Number(previous.count)||0)+(now-previousTime>=VISIT_COOLDOWN?1:0)
    };
    writeJson(VISITS_KEY,visits);
    updateMission("visits",spotId);
  }

  function recordView(spotId){updateMission("views",spotId)}
  function recordQuiz(quizId){updateMission("quizzes",quizId||`quiz-${Date.now()}`)}

  function getMissions(){
    const progress=missionProgress();
    return missionDefinitions.map(mission=>({
      ...mission,
      progress:Math.min(mission.target,progress[mission.type].length),
      complete:progress[mission.type].length>=mission.target,
      claimed:progress.claimed.includes(mission.id)
    }));
  }

  function claimMission(missionId){
    const mission=getMissions().find(item=>item.id===missionId);
    if(!mission||!mission.complete||mission.claimed)return {ok:false,mission};
    const progress=missionProgress();
    progress.claimed.push(mission.id);
    localStorage.setItem(MISSIONS_KEY,JSON.stringify(progress));
    const score=Number(localStorage.getItem("totalScore"))||0;
    localStorage.setItem("totalScore",String(score+mission.reward));
    window.dispatchEvent(new Event("shibakore-progress-changed"));
    window.dispatchEvent(new CustomEvent("shibakore-mission-claimed",{detail:{mission}}));
    return {ok:true,mission,totalScore:score+mission.reward};
  }

  function spotById(id){return (window.COLLECTION_SPOTS||[]).find(spot=>spot.id===id)||null}

  window.ShibakoreUser={
    getFavorites,
    isFavorite,
    toggleFavorite,
    getVisits,
    recordVisit,
    recordView,
    recordQuiz,
    getMissions,
    claimMission,
    spotById
  };
})();
