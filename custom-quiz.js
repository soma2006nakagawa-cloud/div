import cloud from "./firebase-features.js";
const status=document.getElementById("managedQuizStatus");
const box=document.getElementById("managedQuestion");
const AWARDED_KEY="answeredManagedQuizzes";
let questions=[];
let index=0;
let answered=false;
let score=0;

const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
function awardedQuestions(){
  try{
    const value=JSON.parse(localStorage.getItem(AWARDED_KEY));
    return Array.isArray(value)?value:[];
  }catch(error){return []}
}

function render(){
  if(index>=questions.length){
    box.hidden=true;
    status.textContent=`終了！ ${questions.length}問中${score}問正解でした。`;
    return;
  }
  const question=questions[index];
  answered=false;
  status.textContent="正解すると20ポイント獲得できます。";
  box.hidden=false;
  document.getElementById("managedNumber").textContent=`第${index+1}問 / ${questions.length}`;
  document.getElementById("managedText").textContent=question.question;
  document.getElementById("managedAnswers").innerHTML=(question.choices||[]).map((choice,choiceIndex)=>`<button type="button" data-choice="${choiceIndex}">${choiceIndex+1}. ${escapeHtml(choice)}</button>`).join("");
  document.getElementById("managedResult").textContent="";
  document.getElementById("managedNext").hidden=true;
}

document.getElementById("managedAnswers").addEventListener("click",async event=>{
  const button=event.target.closest("[data-choice]");
  if(!button||answered)return;
  answered=true;
  const question=questions[index];
  const selected=Number(button.dataset.choice);
  window.ShibakoreUser?.recordQuiz(`managed-${question.id}`);
  document.querySelectorAll("[data-choice]").forEach(item=>{
    item.disabled=true;
    if(Number(item.dataset.choice)===Number(question.answerIndex))item.classList.add("correct");
    else if(item===button)item.classList.add("wrong");
  });
  if(selected===Number(question.answerIndex)){
    score+=1;
    const award=()=>{
    const awarded=awardedQuestions();
    if(!awarded.includes(question.id)){
      awarded.push(question.id);
      localStorage.setItem(AWARDED_KEY,JSON.stringify(awarded));
      const total=window.ShibakoreRelease.safeScore(localStorage.getItem("totalScore"));
      localStorage.setItem("totalScore",String(Math.min(10000000,total+20)));
      window.dispatchEvent(new Event("shibakore-progress-changed"));
      document.getElementById("managedResult").textContent="正解！ 20ポイント獲得しました。";
    }else{
      document.getElementById("managedResult").textContent="正解！ この問題のポイントは受取済みです。";
    }
    };
    if(navigator.locks?.request)await navigator.locks.request("shibakore-points",award);else award();
  }else document.getElementById("managedResult").textContent=`不正解。正解は「${question.choices[question.answerIndex]}」です。`;
  document.getElementById("managedNext").hidden=false;
});
document.getElementById("managedNext").addEventListener("click",()=>{index+=1;render()});

try{
  questions=await cloud.listManagedQuizzes(false);
  if(!questions.length)status.textContent="配信中の追加クイズはまだありません。";
  else render();
}catch(error){status.textContent="追加クイズを取得できませんでした。Firestoreルールを確認してください。"}
