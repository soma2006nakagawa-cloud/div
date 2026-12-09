import cloud from "./firebase-features.js";

try{
  const spots=await cloud.listManagedSpots(false);
  window.ShibakoreMap?.addManagedSpots(spots);
}catch(error){
  console.warn("追加スポットを読み込めませんでした",error);
}
