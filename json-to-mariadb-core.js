(function(root,factory){
  "use strict";
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.ShibakoreMariaDB=api;
}(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";

  class ConversionError extends Error{
    constructor(message){
      super(message);
      this.name="ConversionError";
    }
  }

  const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);

  function objectValue(value,label){
    if(!value||typeof value!=="object"||Array.isArray(value)){
      throw new ConversionError(`${label}はオブジェクトにしてください`);
    }
    return value;
  }

  function arrayValue(value,label,{required=false,max=10000}={}){
    if(value===undefined||value===null){
      if(required)throw new ConversionError(`${label}がありません`);
      return [];
    }
    if(!Array.isArray(value))throw new ConversionError(`${label}は配列にしてください`);
    if(value.length>max)throw new ConversionError(`${label}は${max}件までです`);
    return value;
  }

  function text(value,label,max=1000,{nullable=false}={}){
    if(value===undefined||value===null||value===""){
      if(nullable)return null;
      throw new ConversionError(`${label}が空です`);
    }
    const result=String(value).normalize("NFC").trim();
    if(!result&&!nullable)throw new ConversionError(`${label}が空です`);
    if(result.length>max)throw new ConversionError(`${label}は${max}文字以内にしてください`);
    return result||null;
  }

  function numberValue(value,label,min,max,{integer=false,nullable=false}={}){
    if(value===undefined||value===null||value===""){
      if(nullable)return null;
      throw new ConversionError(`${label}が空です`);
    }
    const result=Number(value);
    if(!Number.isFinite(result)||result<min||result>max||(integer&&!Number.isInteger(result))){
      throw new ConversionError(`${label}の数値が正しくありません`);
    }
    return result;
  }

  function boolValue(value,label,defaultValue=false){
    if(value===undefined||value===null||value==="")return defaultValue;
    if(value===true||value===1||value==="1"||value==="true")return true;
    if(value===false||value===0||value==="0"||value==="false")return false;
    throw new ConversionError(`${label}はtrue/falseにしてください`);
  }

  function keyValue(value,label){
    const result=text(value,label,100);
    if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(result)){
      throw new ConversionError(`${label}は半角英数字・ハイフン・アンダースコアで指定してください`);
    }
    return result;
  }

  function stringArray(value,label,max=100){
    return arrayValue(value,label,{max}).map((item,index)=>text(item,`${label}[${index}]`,255));
  }

  function uniqueBy(items,getKey,label){
    const keys=new Set();
    items.forEach((item,index)=>{
      const key=getKey(item);
      if(keys.has(key))throw new ConversionError(`${label}「${key}」が重複しています（${index+1}件目）`);
      keys.add(key);
    });
    return items;
  }

  function normalizeQuestion(raw,index,label){
    const item=objectValue(raw,`${label}の問題${index+1}`);
    return {
      order:numberValue(item.order??index+1,`${label}の問題${index+1}の順番`,1,100,{integer:true}),
      question:text(item.question??item.q,`${label}の問題${index+1}の問題文`,2000),
      answerIsTrue:boolValue(item.answerIsTrue??item.a,`${label}の問題${index+1}の答え`),
      explanation:text(item.explanation,`${label}の問題${index+1}の解説`,5000,{nullable:true})
    };
  }

  function normalizeQuiz(raw,spot,index){
    if(raw===undefined||raw===null)return null;
    const item=objectValue(raw,`スポット${index+1}のquiz`);
    const label=`スポット「${spot.name}」`;
    return {
      enabled:boolValue(item.enabled,`${label}のquiz.enabled`,true),
      name:text(item.name??spot.name,`${label}のクイズ名`,150),
      rarity:text(item.rarity??"normal",`${label}のクイズ種別`,30),
      lat:numberValue(item.lat??spot.lat,`${label}のクイズ緯度`,-90,90),
      lng:numberValue(item.lng??spot.lng,`${label}のクイズ経度`,-180,180),
      radius:numberValue(item.radius??spot.radius,`${label}のクイズ半径`,1,10000,{integer:true}),
      unlockPoint:numberValue(item.unlockPoint??0,`${label}の解放ポイント`,0,100000000,{integer:true}),
      image:text(item.image,`${label}のクイズ画像`,255,{nullable:true}),
      points:numberValue(item.points??0,`${label}の到達ポイント`,0,100000000,{integer:true}),
      questions:uniqueBy(
        arrayValue(item.questions,`${label}のquestions`,{required:true,max:100})
          .map((question,questionIndex)=>normalizeQuestion(question,questionIndex,label)),
        question=>question.order,
        `${label}の問題順`
      )
    };
  }

  function normalizeRecommendation(raw,label){
    if(raw===undefined||raw===null)return null;
    const item=objectValue(raw,`${label}のrecommendation`);
    const scores=objectValue(item.scores??{},`${label}のおすすめ得点`);
    const normalizedScores={};
    Object.entries(scores).forEach(([name,value])=>{
      normalizedScores[text(name,`${label}の得点名`,50)]=numberValue(value,`${label}の得点「${name}」`,-100000,100000);
    });
    return {
      displayName:text(item.displayName,`${label}のおすすめ表示名`,150,{nullable:true}),
      categories:stringArray(item.categories??[],`${label}のおすすめカテゴリ`,50),
      people:stringArray(item.people??[],`${label}の同行者`,50),
      times:stringArray(item.times??[],`${label}の所要時間`,50),
      scores:normalizedScores,
      access:text(item.access,`${label}のアクセス`,5000,{nullable:true}),
      description:text(item.description,`${label}のおすすめ説明`,10000,{nullable:true})
    };
  }

  function normalizeSpot(raw,index){
    const item=objectValue(raw,`spots[${index}]`);
    const spot={
      id:keyValue(item.id??item.spotKey,`スポット${index+1}のid`),
      name:text(item.name??item.landmark,`スポット${index+1}の名前`,150),
      aliases:stringArray(item.aliases??[],`スポット${index+1}の別名`,50),
      lat:numberValue(item.lat??item.latitude,`スポット${index+1}の緯度`,-90,90),
      lng:numberValue(item.lng??item.longitude,`スポット${index+1}の経度`,-180,180),
      radius:numberValue(item.radius??100,`スポット${index+1}の半径`,1,10000,{integer:true}),
      category:text(item.category??"その他",`スポット${index+1}のカテゴリ`,50),
      mapCategory:text(item.mapCategory??item.map_category??"観光",`スポット${index+1}の地図カテゴリ`,50),
      icon:text(item.icon,`スポット${index+1}のアイコン`,32,{nullable:true}),
      model:text(item.model,`スポット${index+1}の3Dモデル`,255,{nullable:true}),
      photo:text(item.photo??item.image,`スポット${index+1}の写真`,255,{nullable:true}),
      gallery:stringArray(item.gallery??[],`スポット${index+1}のギャラリー`,100),
      description:text(item.description,`スポット${index+1}の説明`,20000,{nullable:true}),
      inCollection:boolValue(item.inCollection??item.in_collection,`スポット${index+1}の図鑑対象`,true),
      superRareFlag:boolValue(item.superRareFlag??item.super_rare_flag,`スポット${index+1}の激レア`,false)
    };
    spot.quiz=normalizeQuiz(item.quiz,spot,index);
    spot.recommendation=normalizeRecommendation(item.recommendation,`スポット「${spot.name}」`);
    if(item.ar===undefined||item.ar===null)spot.ar=null;
    else{
      const ar=objectValue(item.ar,`スポット「${spot.name}」のar`);
      spot.ar={
        enabled:boolValue(ar.enabled,`スポット「${spot.name}」のAR有効`,true),
        model:text(ar.model??spot.model,`スポット「${spot.name}」のARモデル`,255,{nullable:true}),
        scale:text(ar.scale??"1 1 1",`スポット「${spot.name}」のAR縮尺`,100)
      };
    }
    return spot;
  }

  function normalizeShelter(raw,index){
    const item=objectValue(raw,`shelters[${index}]`);
    let ar=null;
    if(item.ar!==undefined&&item.ar!==null){
      const source=objectValue(item.ar,`避難所${index+1}のar`);
      ar={
        enabled:boolValue(source.enabled,`避難所${index+1}のAR有効`,true),
        model:text(source.model,`避難所${index+1}のARモデル`,255,{nullable:true}),
        scale:text(source.scale??"1 1 1",`避難所${index+1}のAR縮尺`,100),
        height:numberValue(source.height??3,`避難所${index+1}のAR高さ`,-10000,10000),
        radius:numberValue(source.radius??300,`避難所${index+1}のAR表示範囲`,1,10000,{integer:true})
      };
    }
    return {
      id:keyValue(item.id,`避難所${index+1}のid`),
      number:numberValue(item.number??index+1,`避難所${index+1}の一覧番号`,1,1000000,{integer:true}),
      municipalityCode:text(item.municipalityCode,`避難所${index+1}の自治体コード`,20,{nullable:true}),
      prefecture:text(item.prefecture,`避難所${index+1}の都道府県`,50,{nullable:true}),
      city:text(item.city,`避難所${index+1}の市区町村`,100,{nullable:true}),
      category:text(item.category,`避難所${index+1}のカテゴリ`,100,{nullable:true}),
      region:text(item.region,`避難所${index+1}の地域`,100,{nullable:true}),
      sourceId:text(item.sourceId??item.id,`避難所${index+1}の元ID`,100),
      name:text(item.name,`避難所${index+1}の名前`,255),
      address:text(item.address,`避難所${index+1}の住所`,500,{nullable:true}),
      lat:numberValue(item.lat??item.latitude,`避難所${index+1}の緯度`,-90,90),
      lng:numberValue(item.lng??item.longitude,`避難所${index+1}の経度`,-180,180),
      phone:text(item.phone,`避難所${index+1}の電話番号`,100,{nullable:true}),
      capacity:numberValue(item.capacity,`避難所${index+1}の収容人数`,0,100000000,{integer:true,nullable:true}),
      notes:text(item.notes,`避難所${index+1}の特記事項`,5000,{nullable:true}),
      ar
    };
  }

  function normalizeSimpleRecord(raw,index,label,fields){
    const item=objectValue(raw,`${label}[${index}]`);
    const result={};
    fields.forEach(field=>{
      const value=item[field.name];
      if(field.type==="key")result[field.name]=keyValue(value,`${label}${index+1}の${field.name}`);
      else if(field.type==="number")result[field.name]=numberValue(value??field.default,`${label}${index+1}の${field.name}`,field.min??0,field.max??100000000,{integer:field.integer!==false,nullable:field.nullable});
      else if(field.type==="array")result[field.name]=stringArray(value??[],`${label}${index+1}の${field.name}`,field.maxItems??100);
      else result[field.name]=text(value??field.default,`${label}${index+1}の${field.name}`,field.max??5000,{nullable:field.nullable});
    });
    return result;
  }

  function normalizePayload(payload){
    const source=objectValue(payload,"JSON");
    const spots=uniqueBy(
      arrayValue(source.spots,"spots",{required:true,max:5000}).map(normalizeSpot),
      item=>item.id,
      "スポットID"
    );
    if(!spots.length)throw new ConversionError("spotsが1件もありません");

    const shelters=uniqueBy(
      arrayValue(source.shelters,"shelters",{max:20000}).map(normalizeShelter),
      item=>item.id,
      "避難所ID"
    );
    const titles=arrayValue(source.titles,"titles",{max:1000}).map((item,index)=>
      normalizeSimpleRecord(item,index,"称号",[
        {name:"name",max:150},
        {name:"points",type:"number",min:0,max:100000000}
      ])
    );
    uniqueBy(titles,item=>item.points,"称号の必要ポイント");

    const achievements=uniqueBy(
      arrayValue(source.achievements,"achievements",{max:5000}).map((item,index)=>
        normalizeSimpleRecord(item,index,"実績",[
          {name:"id",type:"key"},{name:"icon",max:32,nullable:true},
          {name:"name",max:150},{name:"description",max:5000,nullable:true},
          {name:"metric",max:100},{name:"target",max:100}
        ])
      ),item=>item.id,"実績ID"
    );
    const missions=uniqueBy(
      arrayValue(source.missions,"missions",{max:5000}).map((item,index)=>
        normalizeSimpleRecord(item,index,"ミッション",[
          {name:"id",type:"key"},{name:"icon",max:32,nullable:true},
          {name:"name",max:150},{name:"description",max:5000,nullable:true},
          {name:"target",type:"number",min:0,max:100000000},
          {name:"type",max:100},{name:"reward",type:"number",min:0,max:100000000}
        ])
      ),item=>item.id,"ミッションID"
    );
    const onlineQuiz=uniqueBy(
      arrayValue(source.onlineQuiz,"onlineQuiz",{max:5000}).map((item,index)=>
        normalizeSimpleRecord(item,index,"オンラインクイズ",[
          {name:"id",type:"key"},{name:"order",type:"number",min:1,max:100000},
          {name:"question",max:2000},{name:"choices",type:"array",maxItems:20},
          {name:"answerIndex",type:"number",min:0,max:19}
        ])
      ),item=>item.id,"オンラインクイズID"
    );
    onlineQuiz.forEach((item,index)=>{
      if(!item.choices.length)throw new ConversionError(`オンラインクイズ${index+1}の選択肢がありません`);
      if(item.answerIndex>=item.choices.length)throw new ConversionError(`オンラインクイズ${index+1}の正解番号が選択肢数を超えています`);
    });

    const tourismSource=source.tourismAr===undefined
      ? {spots:[],instructions:{}}
      : objectValue(source.tourismAr,"tourismAr");
    const tourismSpots=uniqueBy(
      arrayValue(tourismSource.spots,"tourismAr.spots",{max:5000}).map((item,index)=>
        normalizeSimpleRecord(item,index,"観光AR",[
          {name:"id",type:"key"},{name:"name",max:150},
          {name:"lat",type:"number",min:-90,max:90,integer:false},
          {name:"lng",type:"number",min:-180,max:180,integer:false},
          {name:"model",max:255},{name:"scale",max:100},
          {name:"height",type:"number",min:-10000,max:10000,integer:false},
          {name:"note",max:5000,nullable:true}
        ])
      ),item=>item.id,"観光AR ID"
    );
    const tourismInstructions=objectValue(tourismSource.instructions??{},"tourismAr.instructions");
    const normalizedInstructions={};
    Object.entries(tourismInstructions).forEach(([key,value])=>{
      normalizedInstructions[keyValue(key,"観光AR設定キー")]=text(value,`観光AR設定「${key}」`,10000);
    });

    const arTestSource=source.arTest===undefined?{areas:[],models:[]}:objectValue(source.arTest,"arTest");
    const arTestAreas=uniqueBy(
      arrayValue(arTestSource.areas,"arTest.areas",{max:5000}).map((item,index)=>
        normalizeSimpleRecord(item,index,"ARテスト地点",[
          {name:"id",type:"key"},{name:"name",max:150},
          {name:"lat",type:"number",min:-90,max:90,integer:false},
          {name:"lng",type:"number",min:-180,max:180,integer:false}
        ])
      ),item=>item.id,"ARテスト地点ID"
    );
    const arTestModels=uniqueBy(
      arrayValue(arTestSource.models,"arTest.models",{max:5000}).map((item,index)=>
        normalizeSimpleRecord(item,index,"ARテストモデル",[
          {name:"id",type:"key"},{name:"name",max:150},{name:"model",max:255}
        ])
      ),item=>item.id,"ARテストモデルID"
    );

    const testSource=source.testData&&source.testData.quizSpot;
    let testQuiz=null;
    if(testSource){
      const basic=objectValue(testSource,"testData.quizSpot");
      const fakeSpot={
        name:text(basic.name??"テスト","テストクイズ名",150),
        lat:numberValue(basic.lat,"テストクイズ緯度",-90,90),
        lng:numberValue(basic.lng,"テストクイズ経度",-180,180),
        radius:numberValue(basic.radius??100,"テストクイズ半径",1,10000,{integer:true})
      };
      testQuiz=normalizeQuiz(basic,fakeSpot,-1);
      testQuiz.id=keyValue(basic.id??"test","テストクイズID");
    }

    return {
      app:text(source.app??"しばコレ","app",100),
      schemaVersion:numberValue(source.schemaVersion??1,"schemaVersion",1,100000,{integer:true}),
      spots,shelters,titles,achievements,missions,onlineQuiz,
      tourismAr:{spots:tourismSpots,instructions:normalizedInstructions},
      arTest:{areas:arTestAreas,models:arTestModels},
      testQuiz
    };
  }

  function sqlString(value){
    if(value===null||value===undefined)return "NULL";
    return `'${String(value)
      .replace(/\\/g,"\\\\")
      .replace(/\u0000/g,"\\0")
      .replace(/\r/g,"\\r")
      .replace(/\n/g,"\\n")
      .replace(/'/g,"''")}'`;
  }
  const sqlJson=value=>sqlString(JSON.stringify(value));
  const sqlBool=value=>value?"1":"0";

  function upsert(table,row,keyColumns){
    const columns=Object.keys(row);
    const values=columns.map(column=>row[column]);
    const updates=columns
      .filter(column=>!keyColumns.includes(column))
      .map(column=>column+"=VALUES("+column+")")
      .join(", ");
    return "INSERT INTO "+table+" ("+columns.join(", ")+")\n"
      +"VALUES ("+values.join(", ")+")\n"
      +"ON DUPLICATE KEY UPDATE "+updates+";";
  }

  function schemaSql(){
    return [
      "CREATE TABLE IF NOT EXISTS app_data_meta (",
      "  meta_key VARCHAR(100) NOT NULL,",
      "  meta_value LONGTEXT NULL,",
      "  PRIMARY KEY (meta_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS spots (",
      "  id INT NOT NULL AUTO_INCREMENT,",
      "  spot_key VARCHAR(100) NULL,",
      "  landmark VARCHAR(150) NOT NULL,",
      "  latitude DOUBLE NOT NULL,",
      "  longitude DOUBLE NOT NULL,",
      "  radius INT NOT NULL DEFAULT 100,",
      "  category VARCHAR(50) NOT NULL DEFAULT 'その他',",
      "  map_category VARCHAR(50) NULL,",
      "  icon VARCHAR(32) NULL,",
      "  model VARCHAR(255) NULL,",
      "  photo VARCHAR(255) NULL,",
      "  gallery JSON NULL,",
      "  aliases JSON NULL,",
      "  description TEXT NULL,",
      "  super_rare_flag TINYINT(1) NOT NULL DEFAULT 0,",
      "  in_collection TINYINT(1) NOT NULL DEFAULT 1,",
      "  ar_enabled TINYINT(1) NOT NULL DEFAULT 0,",
      "  ar_model VARCHAR(255) NULL,",
      "  ar_scale VARCHAR(100) NULL,",
      "  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,",
      "  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,",
      "  PRIMARY KEY (id),",
      "  UNIQUE KEY uq_spots_spot_key (spot_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "ALTER TABLE spots",
      "  ADD COLUMN IF NOT EXISTS spot_key VARCHAR(100) NULL AFTER id,",
      "  ADD COLUMN IF NOT EXISTS radius INT NOT NULL DEFAULT 100 AFTER longitude,",
      "  ADD COLUMN IF NOT EXISTS category VARCHAR(50) NOT NULL DEFAULT 'その他' AFTER radius,",
      "  ADD COLUMN IF NOT EXISTS map_category VARCHAR(50) NULL AFTER category,",
      "  ADD COLUMN IF NOT EXISTS icon VARCHAR(32) NULL AFTER map_category,",
      "  ADD COLUMN IF NOT EXISTS model VARCHAR(255) NULL AFTER icon,",
      "  ADD COLUMN IF NOT EXISTS photo VARCHAR(255) NULL AFTER model,",
      "  ADD COLUMN IF NOT EXISTS gallery JSON NULL AFTER photo,",
      "  ADD COLUMN IF NOT EXISTS aliases JSON NULL AFTER gallery,",
      "  ADD COLUMN IF NOT EXISTS description TEXT NULL AFTER aliases,",
      "  ADD COLUMN IF NOT EXISTS super_rare_flag TINYINT(1) NOT NULL DEFAULT 0 AFTER description,",
      "  ADD COLUMN IF NOT EXISTS in_collection TINYINT(1) NOT NULL DEFAULT 1 AFTER super_rare_flag,",
      "  ADD COLUMN IF NOT EXISTS ar_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER in_collection,",
      "  ADD COLUMN IF NOT EXISTS ar_model VARCHAR(255) NULL AFTER ar_enabled,",
      "  ADD COLUMN IF NOT EXISTS ar_scale VARCHAR(100) NULL AFTER ar_model,",
      "  ADD COLUMN IF NOT EXISTS created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER ar_scale,",
      "  ADD COLUMN IF NOT EXISTS updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP",
      "    ON UPDATE CURRENT_TIMESTAMP AFTER created_at;",
      "",
      "ALTER TABLE spots",
      "  MODIFY COLUMN IF EXISTS quiz TEXT NULL,",
      "  MODIFY COLUMN IF EXISTS answer VARCHAR(255) NULL,",
      "  MODIFY COLUMN IF EXISTS explanation TEXT NULL;",
      "",
      "CREATE UNIQUE INDEX IF NOT EXISTS uq_spots_spot_key ON spots (spot_key);",
      "",
      "CREATE TABLE IF NOT EXISTS quizzes (",
      "  id INT NOT NULL AUTO_INCREMENT,",
      "  spot_id INT NOT NULL,",
      "  sort_order INT NOT NULL DEFAULT 1,",
      "  question TEXT NOT NULL,",
      "  answer_is_true TINYINT(1) NOT NULL,",
      "  explanation TEXT NULL,",
      "  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,",
      "  PRIMARY KEY (id),",
      "  KEY idx_spot_order (spot_id,sort_order),",
      "  CONSTRAINT fk_quizzes_spot FOREIGN KEY (spot_id) REFERENCES spots (id)",
      "    ON DELETE CASCADE ON UPDATE CASCADE",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS spot_quiz_configs (",
      "  spot_key VARCHAR(100) NOT NULL,",
      "  enabled TINYINT(1) NOT NULL DEFAULT 1,",
      "  display_name VARCHAR(150) NOT NULL,",
      "  rarity VARCHAR(30) NOT NULL,",
      "  latitude DOUBLE NOT NULL,",
      "  longitude DOUBLE NOT NULL,",
      "  radius INT NOT NULL,",
      "  unlock_point INT NOT NULL DEFAULT 0,",
      "  image VARCHAR(255) NULL,",
      "  arrival_points INT NOT NULL DEFAULT 0,",
      "  PRIMARY KEY (spot_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS spot_recommendations (",
      "  spot_key VARCHAR(100) NOT NULL,",
      "  display_name VARCHAR(150) NULL,",
      "  categories JSON NOT NULL,",
      "  people JSON NOT NULL,",
      "  times JSON NOT NULL,",
      "  scores JSON NOT NULL,",
      "  access_text TEXT NULL,",
      "  description TEXT NULL,",
      "  PRIMARY KEY (spot_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS shelters (",
      "  shelter_key VARCHAR(100) NOT NULL,",
      "  source_id VARCHAR(100) NULL,",
      "  list_number INT NULL,",
      "  municipality_code VARCHAR(20) NULL,",
      "  prefecture VARCHAR(50) NULL,",
      "  city VARCHAR(100) NULL,",
      "  category VARCHAR(100) NULL,",
      "  region VARCHAR(100) NULL,",
      "  name VARCHAR(255) NOT NULL,",
      "  address VARCHAR(500) NULL,",
      "  latitude DOUBLE NOT NULL,",
      "  longitude DOUBLE NOT NULL,",
      "  phone VARCHAR(100) NULL,",
      "  capacity INT NULL,",
      "  notes TEXT NULL,",
      "  ar_enabled TINYINT(1) NOT NULL DEFAULT 0,",
      "  ar_model VARCHAR(255) NULL,",
      "  ar_scale VARCHAR(100) NULL,",
      "  ar_height DOUBLE NULL,",
      "  ar_radius INT NULL,",
      "  PRIMARY KEY (shelter_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "ALTER TABLE shelters",
      "  ADD COLUMN IF NOT EXISTS source_id VARCHAR(100) NULL AFTER shelter_key,",
      "  ADD COLUMN IF NOT EXISTS list_number INT NULL AFTER source_id,",
      "  ADD COLUMN IF NOT EXISTS municipality_code VARCHAR(20) NULL AFTER list_number,",
      "  ADD COLUMN IF NOT EXISTS prefecture VARCHAR(50) NULL AFTER municipality_code,",
      "  ADD COLUMN IF NOT EXISTS city VARCHAR(100) NULL AFTER prefecture,",
      "  ADD COLUMN IF NOT EXISTS category VARCHAR(100) NULL AFTER city,",
      "  ADD COLUMN IF NOT EXISTS region VARCHAR(100) NULL AFTER category,",
      "  ADD COLUMN IF NOT EXISTS phone VARCHAR(100) NULL AFTER longitude,",
      "  ADD COLUMN IF NOT EXISTS notes TEXT NULL AFTER capacity,",
      "  ADD COLUMN IF NOT EXISTS ar_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER notes,",
      "  ADD COLUMN IF NOT EXISTS ar_model VARCHAR(255) NULL AFTER ar_enabled,",
      "  ADD COLUMN IF NOT EXISTS ar_scale VARCHAR(100) NULL AFTER ar_model,",
      "  ADD COLUMN IF NOT EXISTS ar_height DOUBLE NULL AFTER ar_scale,",
      "  ADD COLUMN IF NOT EXISTS ar_radius INT NULL AFTER ar_height;",
      "",
      "CREATE TABLE IF NOT EXISTS title_levels (",
      "  required_points INT NOT NULL,",
      "  name VARCHAR(150) NOT NULL,",
      "  PRIMARY KEY (required_points)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS achievements (",
      "  achievement_key VARCHAR(100) NOT NULL,",
      "  icon VARCHAR(32) NULL,",
      "  name VARCHAR(150) NOT NULL,",
      "  description TEXT NULL,",
      "  metric VARCHAR(100) NOT NULL,",
      "  target_value VARCHAR(100) NOT NULL,",
      "  PRIMARY KEY (achievement_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS missions (",
      "  mission_key VARCHAR(100) NOT NULL,",
      "  icon VARCHAR(32) NULL,",
      "  name VARCHAR(150) NOT NULL,",
      "  description TEXT NULL,",
      "  target_count INT NOT NULL,",
      "  mission_type VARCHAR(100) NOT NULL,",
      "  reward_points INT NOT NULL,",
      "  PRIMARY KEY (mission_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS online_quiz_questions (",
      "  quiz_key VARCHAR(100) NOT NULL,",
      "  sort_order INT NOT NULL,",
      "  question TEXT NOT NULL,",
      "  choices JSON NOT NULL,",
      "  answer_index INT NOT NULL,",
      "  PRIMARY KEY (quiz_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS tourism_ar_spots (",
      "  ar_key VARCHAR(100) NOT NULL,",
      "  name VARCHAR(150) NOT NULL,",
      "  latitude DOUBLE NOT NULL,",
      "  longitude DOUBLE NOT NULL,",
      "  model VARCHAR(255) NOT NULL,",
      "  scale_value VARCHAR(100) NOT NULL,",
      "  height_value DOUBLE NOT NULL,",
      "  note TEXT NULL,",
      "  PRIMARY KEY (ar_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS tourism_ar_settings (",
      "  setting_key VARCHAR(100) NOT NULL,",
      "  setting_value TEXT NOT NULL,",
      "  PRIMARY KEY (setting_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS ar_test_areas (",
      "  area_key VARCHAR(100) NOT NULL,",
      "  name VARCHAR(150) NOT NULL,",
      "  latitude DOUBLE NOT NULL,",
      "  longitude DOUBLE NOT NULL,",
      "  PRIMARY KEY (area_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS ar_test_models (",
      "  model_key VARCHAR(100) NOT NULL,",
      "  name VARCHAR(150) NOT NULL,",
      "  model_file VARCHAR(255) NOT NULL,",
      "  PRIMARY KEY (model_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS test_quiz_configs (",
      "  test_key VARCHAR(100) NOT NULL,",
      "  enabled TINYINT(1) NOT NULL,",
      "  display_name VARCHAR(150) NOT NULL,",
      "  rarity VARCHAR(30) NOT NULL,",
      "  latitude DOUBLE NOT NULL,",
      "  longitude DOUBLE NOT NULL,",
      "  radius INT NOT NULL,",
      "  unlock_point INT NOT NULL,",
      "  image VARCHAR(255) NULL,",
      "  arrival_points INT NOT NULL,",
      "  PRIMARY KEY (test_key)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;",
      "",
      "CREATE TABLE IF NOT EXISTS test_quiz_questions (",
      "  test_key VARCHAR(100) NOT NULL,",
      "  sort_order INT NOT NULL,",
      "  question TEXT NOT NULL,",
      "  answer_is_true TINYINT(1) NOT NULL,",
      "  explanation TEXT NULL,",
      "  PRIMARY KEY (test_key,sort_order)",
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;"
    ].join("\n");
  }

  function spotSql(spot){
    const aliases=[...new Set([spot.name,...spot.aliases])];
    const lines=[
      "-- スポット: "+spot.name,
      "UPDATE spots SET spot_key="+sqlString(spot.id)+"\n"
        +"WHERE (spot_key IS NULL OR spot_key='') AND landmark IN ("
        +aliases.map(sqlString).join(", ")+") LIMIT 1;",
      upsert("spots",{
        spot_key:sqlString(spot.id),
        landmark:sqlString(spot.name),
        latitude:String(spot.lat),
        longitude:String(spot.lng),
        radius:String(spot.radius),
        category:sqlString(spot.category),
        map_category:sqlString(spot.mapCategory),
        icon:sqlString(spot.icon),
        model:sqlString(spot.model),
        photo:sqlString(spot.photo),
        gallery:sqlJson(spot.gallery),
        aliases:sqlJson(spot.aliases),
        description:sqlString(spot.description),
        super_rare_flag:sqlBool(spot.superRareFlag),
        in_collection:sqlBool(spot.inCollection),
        ar_enabled:sqlBool(Boolean(spot.ar&&spot.ar.enabled)),
        ar_model:sqlString(spot.ar&&spot.ar.model),
        ar_scale:sqlString(spot.ar&&spot.ar.scale)
      },["spot_key"]),
      "DELETE FROM quizzes WHERE spot_id=(SELECT id FROM spots WHERE spot_key="+sqlString(spot.id)+" LIMIT 1);",
      "DELETE FROM spot_quiz_configs WHERE spot_key="+sqlString(spot.id)+";",
      "DELETE FROM spot_recommendations WHERE spot_key="+sqlString(spot.id)+";"
    ];
    if(spot.quiz){
      lines.push(upsert("spot_quiz_configs",{
        spot_key:sqlString(spot.id),
        enabled:sqlBool(spot.quiz.enabled),
        display_name:sqlString(spot.quiz.name),
        rarity:sqlString(spot.quiz.rarity),
        latitude:String(spot.quiz.lat),
        longitude:String(spot.quiz.lng),
        radius:String(spot.quiz.radius),
        unlock_point:String(spot.quiz.unlockPoint),
        image:sqlString(spot.quiz.image),
        arrival_points:String(spot.quiz.points)
      },["spot_key"]));
      spot.quiz.questions.forEach(question=>{
        lines.push(
          "INSERT INTO quizzes (spot_id,sort_order,question,answer_is_true,explanation)\n"
          +"SELECT id,"+question.order+","+sqlString(question.question)+","
          +sqlBool(question.answerIsTrue)+","+sqlString(question.explanation)+"\n"
          +"FROM spots WHERE spot_key="+sqlString(spot.id)+" LIMIT 1;"
        );
      });
    }
    if(spot.recommendation){
      lines.push(upsert("spot_recommendations",{
        spot_key:sqlString(spot.id),
        display_name:sqlString(spot.recommendation.displayName),
        categories:sqlJson(spot.recommendation.categories),
        people:sqlJson(spot.recommendation.people),
        times:sqlJson(spot.recommendation.times),
        scores:sqlJson(spot.recommendation.scores),
        access_text:sqlString(spot.recommendation.access),
        description:sqlString(spot.recommendation.description)
      },["spot_key"]));
    }
    return lines.join("\n");
  }

  function countsFor(data){
    return {
      spots:data.spots.length,
      collectionSpots:data.spots.filter(item=>item.inCollection).length,
      quizSpots:data.spots.filter(item=>item.quiz).length,
      spotQuizQuestions:data.spots.reduce((sum,item)=>sum+(item.quiz?item.quiz.questions.length:0),0),
      recommendations:data.spots.filter(item=>item.recommendation).length,
      productionAr:data.spots.filter(item=>item.ar&&item.ar.enabled).length,
      shelters:data.shelters.length,
      titles:data.titles.length,
      achievements:data.achievements.length,
      missions:data.missions.length,
      onlineQuiz:data.onlineQuiz.length,
      tourismArSpots:data.tourismAr.spots.length,
      tourismArSettings:Object.keys(data.tourismAr.instructions).length,
      arTestAreas:data.arTest.areas.length,
      arTestModels:data.arTest.models.length,
      testQuizQuestions:data.testQuiz?data.testQuiz.questions.length:0
    };
  }

  function generateSql(payload,options={}){
    const data=normalizePayload(payload);
    const sourceName=String(options.sourceName||"app-data.json").replace(/[\r\n]+/g," ").slice(0,200);
    const generatedAt=options.generatedAt instanceof Date?options.generatedAt:new Date();
    const counts=countsFor(data);
    const lines=[
      "-- しばコレ 全固定データ JSON → MariaDB",
      "-- 変換元: "+sourceName,
      "-- 作成日時: "+generatedAt.toISOString(),
      "-- スポット "+counts.spots+" / スポットクイズ "+counts.spotQuizQuestions+" / 避難所 "+counts.shelters,
      "-- 同じキーは更新します。JSONに存在しないスポット・避難所・設定行は削除しません。",
      "-- 各スポット内のクイズとおすすめだけは、そのスポット分を入れ替えます。",
      "",
      "SET NAMES utf8mb4;",
      "START TRANSACTION;",
      "",
      schemaSql(),
      "",
      upsert("app_data_meta",{meta_key:sqlString("app_name"),meta_value:sqlString(data.app)},["meta_key"]),
      upsert("app_data_meta",{meta_key:sqlString("schema_version"),meta_value:sqlString(data.schemaVersion)},["meta_key"]),
      upsert("app_data_meta",{meta_key:sqlString("source_json"),meta_value:sqlString(sourceName)},["meta_key"]),
      ""
    ];

    data.spots.forEach(spot=>lines.push(spotSql(spot),""));
    data.shelters.forEach(item=>lines.push(upsert("shelters",{
      shelter_key:sqlString(item.id),source_id:sqlString(item.sourceId),
      list_number:String(item.number),municipality_code:sqlString(item.municipalityCode),
      prefecture:sqlString(item.prefecture),city:sqlString(item.city),
      category:sqlString(item.category),region:sqlString(item.region),
      name:sqlString(item.name),address:sqlString(item.address),
      latitude:String(item.lat),longitude:String(item.lng),
      phone:sqlString(item.phone),
      capacity:item.capacity===null?"NULL":String(item.capacity),
      notes:sqlString(item.notes),
      ar_enabled:sqlBool(Boolean(item.ar&&item.ar.enabled)),
      ar_model:sqlString(item.ar&&item.ar.model),
      ar_scale:sqlString(item.ar&&item.ar.scale),
      ar_height:item.ar?String(item.ar.height):"NULL",
      ar_radius:item.ar?String(item.ar.radius):"NULL"
    },["shelter_key"])));
    data.titles.forEach(item=>lines.push(upsert("title_levels",{
      required_points:String(item.points),name:sqlString(item.name)
    },["required_points"])));
    data.achievements.forEach(item=>lines.push(upsert("achievements",{
      achievement_key:sqlString(item.id),icon:sqlString(item.icon),name:sqlString(item.name),
      description:sqlString(item.description),metric:sqlString(item.metric),target_value:sqlString(item.target)
    },["achievement_key"])));
    data.missions.forEach(item=>lines.push(upsert("missions",{
      mission_key:sqlString(item.id),icon:sqlString(item.icon),name:sqlString(item.name),
      description:sqlString(item.description),target_count:String(item.target),
      mission_type:sqlString(item.type),reward_points:String(item.reward)
    },["mission_key"])));
    data.onlineQuiz.forEach(item=>lines.push(upsert("online_quiz_questions",{
      quiz_key:sqlString(item.id),sort_order:String(item.order),question:sqlString(item.question),
      choices:sqlJson(item.choices),answer_index:String(item.answerIndex)
    },["quiz_key"])));
    data.tourismAr.spots.forEach(item=>lines.push(upsert("tourism_ar_spots",{
      ar_key:sqlString(item.id),name:sqlString(item.name),latitude:String(item.lat),longitude:String(item.lng),
      model:sqlString(item.model),scale_value:sqlString(item.scale),height_value:String(item.height),note:sqlString(item.note)
    },["ar_key"])));
    Object.entries(data.tourismAr.instructions).forEach(([key,value])=>lines.push(upsert("tourism_ar_settings",{
      setting_key:sqlString(key),setting_value:sqlString(value)
    },["setting_key"])));
    data.arTest.areas.forEach(item=>lines.push(upsert("ar_test_areas",{
      area_key:sqlString(item.id),name:sqlString(item.name),latitude:String(item.lat),longitude:String(item.lng)
    },["area_key"])));
    data.arTest.models.forEach(item=>lines.push(upsert("ar_test_models",{
      model_key:sqlString(item.id),name:sqlString(item.name),model_file:sqlString(item.model)
    },["model_key"])));

    if(data.testQuiz){
      lines.push(
        "DELETE FROM test_quiz_questions WHERE test_key="+sqlString(data.testQuiz.id)+";",
        upsert("test_quiz_configs",{
          test_key:sqlString(data.testQuiz.id),enabled:sqlBool(data.testQuiz.enabled),
          display_name:sqlString(data.testQuiz.name),rarity:sqlString(data.testQuiz.rarity),
          latitude:String(data.testQuiz.lat),longitude:String(data.testQuiz.lng),radius:String(data.testQuiz.radius),
          unlock_point:String(data.testQuiz.unlockPoint),image:sqlString(data.testQuiz.image),
          arrival_points:String(data.testQuiz.points)
        },["test_key"])
      );
      data.testQuiz.questions.forEach(question=>lines.push(upsert("test_quiz_questions",{
        test_key:sqlString(data.testQuiz.id),sort_order:String(question.order),
        question:sqlString(question.question),answer_is_true:sqlBool(question.answerIsTrue),
        explanation:sqlString(question.explanation)
      },["test_key","sort_order"])));
    }

    lines.push("","COMMIT;","");
    return {sql:lines.join("\n"),data,counts};
  }

  function makeFilename(date=new Date()){
    const pad=value=>String(value).padStart(2,"0");
    return "shibakore_all_data_"
      +date.getFullYear()+pad(date.getMonth()+1)+pad(date.getDate())+"_"
      +pad(date.getHours())+pad(date.getMinutes())+pad(date.getSeconds())+".sql";
  }

  return {ConversionError,normalizePayload,generateSql,makeFilename};
}));
