const missionList=document.getElementById("missionList");
const message=document.getElementById("missionMessage");

function render(){
  const missions=window.ShibakoreUser.getMissions();
  missionList.innerHTML=missions.map(mission=>{
    const percent=Math.min(100,mission.progress/mission.target*100);
    const label=mission.claimed?"受取済み":mission.complete?"受け取る":"挑戦中";
    return `<article class="mission-card">
      <div class="mission-head"><span class="mission-icon">${mission.icon}</span><div><h3>${mission.name}</h3><p>${mission.description}</p></div><span class="mission-reward">+${mission.reward}pt</span></div>
      <div class="mission-progress"><div style="width:${percent}%"></div></div>
      <div class="mission-foot"><span>${mission.progress} / ${mission.target}</span><button type="button" data-claim="${mission.id}" ${!mission.complete||mission.claimed?"disabled":""}>${label}</button></div>
    </article>`;
  }).join("");
  document.getElementById("missionScore").textContent=`${(Number(localStorage.getItem("totalScore"))||0).toLocaleString()} pt`;
}

missionList.addEventListener("click",async event=>{
  const button=event.target.closest("[data-claim]");
  if(!button||button.disabled)return;
  button.disabled=true;
  const claim=()=>window.ShibakoreUser.claimMission(button.dataset.claim);
  const result=navigator.locks?.request?await navigator.locks.request("shibakore-points",claim):claim();
  if(result.ok){
    message.textContent=`「${result.mission.name}」の${result.mission.reward}ポイントを受け取りました！`;
    message.className="feature-message success";
    render();
  }else{render();}
});
window.addEventListener("shibakore-data-synced",render);
render();

