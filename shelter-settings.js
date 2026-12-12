"use strict";

export const SHELTER_STATUS={
  unknown:{label:"情報未確認",className:"unknown"},
  open:{label:"開設中",className:"open"},
  preparing:{label:"開設準備中",className:"preparing"},
  closed:{label:"閉鎖・未開設",className:"closed"}
};

export function shelterStatus(status){
  return SHELTER_STATUS[status]||SHELTER_STATUS.unknown;
}

export function settingsFromShelter(shelter){
  return {
    status:shelter.status||"unknown",
    statusNote:shelter.statusNote||"",
    notes:shelter.notes||"",
    arEnabled:shelter.ar?.enabled!==false,
    arRadius:Number(shelter.ar?.radius)||300,
    arHeight:Number(shelter.ar?.height)||3,
    arModel:shelter.ar?.model||""
  };
}

export function mergeShelterSettings(baseShelters,overrides=[]){
  const values=new Map((overrides||[]).map(item=>[String(item.shelterId||item.id),item]));
  return (baseShelters||[]).map(base=>{
    const override=values.get(String(base.id));
    const baseAr=base.ar||{};
    if(!override){
      return {
        ...base,
        status:"unknown",
        statusNote:"",
        managed:false,
        ar:{...baseAr}
      };
    }
    return {
      ...base,
      status:["unknown","open","preparing","closed"].includes(override.status)?override.status:"unknown",
      statusNote:String(override.statusNote||""),
      notes:typeof override.notes==="string"?override.notes:base.notes,
      managed:true,
      managedUpdatedAt:override.updatedAt||null,
      ar:{
        ...baseAr,
        enabled:typeof override.arEnabled==="boolean"?override.arEnabled:baseAr.enabled!==false,
        radius:Number(override.arRadius)||Number(baseAr.radius)||300,
        height:Number(override.arHeight)||Number(baseAr.height)||3,
        model:String(override.arModel||baseAr.model||"")
      }
    };
  });
}

export async function loadSheltersWithSettings(){
  const base=window.ShibakoreData?.shelters?.()||[];
  try{
    const {default:cloud}=await import("./firebase-features.js");
    return mergeShelterSettings(base,await cloud.listShelterSettings());
  }catch(error){
    console.warn("避難所の管理設定を取得できないため、固定データを使用します。",error);
    return mergeShelterSettings(base,[]);
  }
}

export function formatManagedTime(value){
  const date=value?.toDate?.()||new Date(value||0);
  if(!Number.isFinite(date.getTime())||date.getTime()===0)return "未更新";
  return new Intl.DateTimeFormat("ja-JP",{
    year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"
  }).format(date);
}
