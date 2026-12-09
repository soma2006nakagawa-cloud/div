(function(){
  const FAVORITES_KEY="favoriteSpots";
  const VISITS_KEY="visitHistory";
  const MISSIONS_KEY="dailyMissions";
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

  function today(){
    const date=new Date();
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
  }

  function getFavorites(){
    const value=readJson(FAVORITES_KEY,[]);
    return Array.isArray(value)?value:[];
  }

  function isFavorite(spotId){return getFavorites().includes(spotId)}

  function dailyData(){
    const all=readJson(MISSIONS_KEY,{});
    const date=today();
    const day=all[date]||{};
    return {
      all,
      date,
      day:{
        visits:Array.isArray(day.visits)?day.visits:[],
        favorites:Array.isArray(day.favorites)?day.favorites:[],
        views:Array.isArray(day.views)?day.views:[],
        quizzes:Array.isArray(day.quizzes)?day.quizzes:[],
        claimed:Array.isArray(day.claimed)?day.claimed:[]
      }
    };
  }

  function updateDaily(type,id){
    if(!["visits","favorites","views","quizzes"].includes(type)||!id)return;
    const {all,date,day}=dailyData();
    if(day[type].includes(id))return false;
    day[type].push(id);
    all[date]=day;
    const dates=Object.keys(all).sort().reverse();
    dates.slice(31).forEach(oldDate=>delete all[oldDate]);
    writeJson(MISSIONS_KEY,all);
    return true;
  }

  function toggleFavorite(spotId){
    const favorites=getFavorites();
    const exists=favorites.includes(spotId);
    const next=exists?favorites.filter(id=>id!==spotId):[...favorites,spotId];
    writeJson(FAVORITES_KEY,next);
    if(!exists)updateDaily("favorites",spotId);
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
      updateDaily("visits",spotId);
      return;
    }
    visits[spotId]={
      name:name||previous.name||spotId,
      firstVisited:previous.firstVisited||new Date(now).toISOString(),
      lastVisited:new Date(now).toISOString(),
      count:(Number(previous.count)||0)+(now-previousTime>=VISIT_COOLDOWN?1:0)
    };
    writeJson(VISITS_KEY,visits);
    updateDaily("visits",spotId);
  }

  function recordView(spotId){updateDaily("views",spotId)}
  function recordQuiz(quizId){updateDaily("quizzes",quizId||`quiz-${Date.now()}`)}

  function getMissions(){
    const {day}=dailyData();
    return missionDefinitions.map(mission=>({
      ...mission,
      progress:Math.min(mission.target,day[mission.type].length),
      complete:day[mission.type].length>=mission.target,
      claimed:day.claimed.includes(mission.id)
    }));
  }

  function claimMission(missionId){
    const mission=getMissions().find(item=>item.id===missionId);
    if(!mission||!mission.complete||mission.claimed)return {ok:false,mission};
    const {all,date,day}=dailyData();
    day.claimed.push(mission.id);
    all[date]=day;
    localStorage.setItem(MISSIONS_KEY,JSON.stringify(all));
    const score=Number(localStorage.getItem("totalScore"))||0;
    localStorage.setItem("totalScore",String(score+mission.reward));
    window.dispatchEvent(new Event("shibakore-progress-changed"));
    window.dispatchEvent(new CustomEvent("shibakore-mission-claimed",{detail:{mission}}));
    return {ok:true,mission,totalScore:score+mission.reward};
  }

  function spotById(id){return (window.COLLECTION_SPOTS||[]).find(spot=>spot.id===id)||null}

  window.ShibakoreUser={
    today,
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
