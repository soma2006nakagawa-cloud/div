"use strict";

const fileInput=document.getElementById("jsonFile");
const dropZone=document.getElementById("dropZone");
const fileStatus=document.getElementById("fileStatus");
const previewCard=document.getElementById("previewCard");
const downloadCard=document.getElementById("downloadCard");
const summary=document.getElementById("summary");
const previewBody=document.getElementById("previewBody");
const sqlPreview=document.getElementById("sqlPreview");
const outputName=document.getElementById("outputName");
const downloadButton=document.getElementById("downloadSql");

let convertedSql="";

const sectionRows=[
  ["spots","スポット（地図・図鑑の基本情報）","spots"],
  ["collectionSpots","図鑑対象スポット","spots"],
  ["quizSpots","クイズ設定があるスポット","spot_quiz_configs"],
  ["spotQuizQuestions","スポットクイズ問題","quizzes"],
  ["recommendations","おすすめ判定データ","spot_recommendations"],
  ["productionAr","観光スポットARモデル","spots"],
  ["shelters","避難所","shelters"],
  ["titles","称号","title_levels"],
  ["achievements","実績","achievements"],
  ["missions","ミッション","missions"],
  ["onlineQuiz","オンラインクイズ","online_quiz_questions"],
  ["tourismArSpots","旧観光ARスポット","tourism_ar_spots"],
  ["tourismArSettings","旧観光AR設定","tourism_ar_settings"],
  ["arTestAreas","ARテスト地点","ar_test_areas"],
  ["arTestModels","ARテストモデル","ar_test_models"],
  ["testQuizQuestions","テスト用クイズ問題","test_quiz_questions"]
];

function showError(message){
  fileStatus.textContent=message;
  fileStatus.classList.add("error");
  previewCard.hidden=true;
  downloadCard.hidden=true;
  convertedSql="";
}

function safeOutputName(value){
  const base=String(value||"").trim()
    .replace(/[\\/:*?"<>|]+/g,"_")
    .replace(/\s+/g,"_");
  if(!base)return ShibakoreMariaDB.makeFilename();
  return base.toLowerCase().endsWith(".sql")?base:base+".sql";
}

function renderResult(result,sourceName){
  fileStatus.classList.remove("error");
  fileStatus.textContent=sourceName+" を読み込み、全データのSQLを作成しました。";
  convertedSql=result.sql;
  sqlPreview.value=result.sql;
  outputName.value=ShibakoreMariaDB.makeFilename();

  summary.replaceChildren();
  [
    "スポット "+result.counts.spots+"件",
    "クイズ問題 "+result.counts.spotQuizQuestions+"問",
    "避難所 "+result.counts.shelters+"件",
    "MariaDBテーブル 16種類"
  ].forEach(label=>{
    const badge=document.createElement("span");
    badge.textContent=label;
    summary.append(badge);
  });

  previewBody.replaceChildren();
  sectionRows.forEach(([key,label,table])=>{
    const row=document.createElement("tr");
    [label,result.counts[key],table].forEach(value=>{
      const cell=document.createElement("td");
      cell.textContent=String(value);
      row.append(cell);
    });
    previewBody.append(row);
  });

  previewCard.hidden=false;
  downloadCard.hidden=false;
  previewCard.scrollIntoView({behavior:"smooth",block:"start"});
}

function convertPayload(payload,sourceName){
  try{
    renderResult(ShibakoreMariaDB.generateSql(payload,{sourceName}),sourceName);
  }catch(error){
    console.error(error);
    showError(error.message||"JSONの変換に失敗しました。");
  }
}

async function readFile(file){
  if(!file)return;
  if(file.size>20*1024*1024){
    showError("JSONファイルは20MB以下にしてください。");
    return;
  }
  try{
    convertPayload(JSON.parse(await file.text()),file.name);
  }catch(error){
    console.error(error);
    showError(error instanceof SyntaxError
      ?"JSONの書式が壊れています。カンマや括弧を確認してください。"
      :error.message||"JSONを読み込めませんでした。");
  }
}

fileInput.addEventListener("change",()=>readFile(fileInput.files?.[0]));
["dragenter","dragover"].forEach(eventName=>{
  dropZone.addEventListener(eventName,event=>{
    event.preventDefault();
    dropZone.classList.add("dragging");
  });
});
["dragleave","drop"].forEach(eventName=>{
  dropZone.addEventListener(eventName,event=>{
    event.preventDefault();
    dropZone.classList.remove("dragging");
  });
});
dropZone.addEventListener("drop",event=>readFile(event.dataTransfer?.files?.[0]));

document.getElementById("loadDefault").addEventListener("click",async()=>{
  fileStatus.classList.remove("error");
  fileStatus.textContent="app-data.jsonを読み込んでいます…";
  try{
    const response=await fetch("app-data.json",{cache:"no-cache"});
    if(!response.ok)throw new Error("読み込みエラー（"+response.status+"）");
    convertPayload(await response.json(),"app-data.json");
  }catch(error){
    console.error(error);
    showError("app-data.jsonを読み込めませんでした。GitHub Pages上で開くか、ファイル選択を使ってください。");
  }
});

downloadButton.addEventListener("click",()=>{
  if(!convertedSql){
    showError("先にJSONを読み込んでください。");
    return;
  }
  const blob=new Blob(["\uFEFF",convertedSql],{type:"application/sql;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;
  link.download=safeOutputName(outputName.value);
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
});
