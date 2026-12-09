const rotationSupported =
    typeof L.Map.prototype.setBearing === "function";

const requestedSpotId = new URLSearchParams(window.location.search).get("spot");
let requestedDestinationHandled = false;

const map = L.map("map",{
    maxZoom:19,
    minZoom:5,
    rotate:rotationSupported,
    touchRotate:rotationSupported,
    bearing:0
}).setView([37.9478,139.3350],15);

if (map.touchRotate && typeof map.touchRotate.enable === "function") {
    map.touchRotate.enable();
}

map.on("zoomend moveend rotate",() => {
    map.invalidateSize();
});

requestAnimationFrame(()=>map.invalidateSize());

//初期位置を現在地に
if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
        function(position) {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            currentPosition = {lat,lng};
            map.setView([lat, lng], 18);
            updateCurrentMarker(lat,lng,position.coords.accuracy);
            openRequestedDestination();
        },
        function() {
            document.getElementById("info").textContent =
                "地図上のピンをタップしてください。現在地は右下の◎から取得できます。";
            openRequestedDestination();
        },
        {enableHighAccuracy:true,maximumAge:5000,timeout:10000}
    );
} else {
    window.setTimeout(openRequestedDestination, 0);
}

L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "© OpenStreetMap contributors",
        maxZoom:19
    }
).addTo(map);

const goals = [
    //カテゴリー：観光、グルメ、交通、公共施設
    {
        name: "新発田城",
        lat: 37.954824724543,
        lng: 139.326001834219,
        category: "観光",
        icon: "🏯"
    },
    {
        name: "清水園",
        lat: 37.943791,
        lng: 139.328785,
        category: "観光",
        icon: "🏯"
    },
    {
        name: "蔵春閣",
        lat: 37.9438980727356,
        lng: 139.331714246757,
        category: "観光",
        icon: "🏯"
    },
    {
        name: "東公園のSL",
        lat: 37.9436724880776,
        lng: 139.332347529326,
        category: "観光",
        icon: "🚂"
    },
    {
        name: "諏訪神社",
        lat: 37.944214,
        lng: 139.332004,
        category: "観光",
        icon: "⛩️"
    },
    {
        name: "新発田市役所",
        lat: 37.947839,
        lng: 139.327160,
        category: "公共施設",
        icon: "🏢"
    },
    {
        name: "王紋酒造",
        lat: 37.94436989072327,
        lng: 139.33066511399528,
        category: "観光",
        icon: "🍶"
    },
    {
        name: "五十公野公園",
        lat: 37.939869,
        lng: 139.356680,
        category: "観光",
        icon: "🌳"
    },
    {
        name: "五十公野森林館",
        lat: 37.940226582923955,
        lng: 139.35739739163068,
        category: "グルメ",
        icon: "🍴"
    },
    {
        name: "カルチャーセンター",
        lat: 37.950246,
        lng: 139.338618,
        category: "公共施設",
        icon: "🏃"
    },
    {
        name: "新発田駅",
        lat: 37.94413,
        lng: 139.33510,
        category: "交通",
        icon: "🚉"
    },
    {
        name: "あやめの湯",
        lat: 37.953545,
        lng: 139.3549475,
        category: "公共施設",
        icon: "♨️"
    },
    {
        name: "イクネスしばた",
        lat: 37.944357,
        lng: 139.333388,
        category: "公共施設",
        icon: "📚"
    },
    {
        name: "市民文化会館",
        lat: 37.951722,
        lng: 139.326564,
        category: "公共施設",
        icon: "🏛️"
    },
    {
        name: "新発田歴史図書館",
        lat: 37.951279909157336,
        lng: 139.32774756292181,
        category: "公共施設",
        icon: "📚"
    },
    {
        name: "旧新発田市役所",
        lat: 37.950883,
        lng: 139.327898,
        category: "公共施設",
        icon: "🏛️"
    },
    {
        name: "新潟職業能力開発短期大学校",
        lat: 37.955482,
        lng: 139.338409,
        category: "公共施設",
        icon: "🏫"
    },
    {
        name: "菊水",
        lat: 37.960376479226,
        lng: 139.35429135822383,
        category: "グルメ",
        icon: "🍶"
    },
    {
        name: "ボン・タケダ",
        lat: 37.94039,
        lng: 139.336,
        category: "グルメ",
        icon: "🍞"
    },
    {
        name: "藤倉メンチカツや",
        lat: 37.93682,
        lng: 139.34488,
        category: "グルメ",
        icon: "🍴"
    },
    {
        name: "いっぷく",
        lat: 37.9443765405075,
        lng: 139.340743962673,
        category: "グルメ",
        icon: "🍴"
    },
    {
        name: "文化洋食ino",
        lat: 37.9623641139771,
        lng: 139.334281893588,
        category: "グルメ",
        icon: "🍴"
    },
    {
        name: "やすけカレー",
        lat: 37.9377482726362,
        lng: 139.336158926512,
        category: "グルメ",
        icon: "🍛"
    },
    {
        name: "レストラン蒲城",
        lat: 37.9504968436357,
        lng: 139.339474708348,
        category: "グルメ",
        icon: "🍴"
    },
    {
        name: "コーヒーマリーナ煉瓦屋",
        lat: 37.9490054,
        lng: 139.3244045,
        category: "グルメ",
        icon: "☕"
    },
    {
        name: "パーラーやお家",
        lat: 37.958090796262155,
        lng: 139.34239931165678,
        category: "グルメ",
        icon: "🍴"
    },
    {
        name: "蕗谷虹児記念館",
        lat: 37.951780,
        lng: 139.327276,
        category: "観光",
        icon: "🎨"
    }
];
const categoryColors = {
    "観光": "#f39c12",
    "グルメ": "#e74c3c",
    "交通": "#3498db",
    "公共施設": "#27ae60",
};

let currentMarker = null;
let routeLine = null;
let watchId = null;
let selectedGoal = null;
let currentPosition = null;

let inCompassMode = false;

const markers = [];

function escapeMapText(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]
    );
}

// カスタムアイコンを作成
function createIcon(goal) {
    const color =
        categoryColors[goal.category] || "#777";
    const icon = escapeMapText(goal.icon);
    return L.divIcon({
        className: "custom-marker",
        html: `
            <div
                class="marker-circle"
                style="background-color: ${color};"
            >
                ${icon}
            </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
        popupAnchor: [0, -24]
    });
}

function matchingCollectionSpot(goal) {
    if (!window.CollectionTracker) {
        return null;
    }
    return (window.COLLECTION_SPOTS || []).find(spot =>
        spot.name === goal.name ||
        window.CollectionTracker.distanceMeters(
            spot.lat,
            spot.lng,
            goal.lat,
            goal.lng
        ) < 60
    );
}

function addGoalMarker(goal) {
    const safeName = escapeMapText(goal.name);
    const safeCategory = escapeMapText(goal.category);
    const safeIcon = escapeMapText(goal.icon);
    const safeDescription = goal.description
        ? `<div class="popup-description">${escapeMapText(goal.description)}</div>`
        : "";
    const encodedName = encodeURIComponent(goal.name).replace(/'/g, "%27");
    const marker = L.marker(
        [goal.lat, goal.lng],
        {
            icon: createIcon(goal)
        }
    );

    const collectionSpot = matchingCollectionSpot(goal);
    const detailLink = collectionSpot
        ? `<a class="popup-detail" href="spot-detail.html?id=${encodeURIComponent(collectionSpot.id)}">スポット詳細を見る</a>`
        : "";

    marker.addTo(map);
    marker.bindPopup(`
        <div class="popup">
            <div class="popup-icon">
                ${safeIcon}
            </div>
            <div class="popup-name">
                ${safeName}
            </div>
            <div class="popup-category">
                ${safeCategory}
            </div>
            ${safeDescription}
            <button
                class="popup-button"
                onclick="selectGoal(decodeURIComponent('${encodedName}'))"
            >
                🚶 ここまで案内
            </button>
            ${detailLink}
        </div>
    `);
    markers.push({
        marker: marker,
        goal: goal
    });
    return marker;
}

goals.forEach(addGoalMarker);

window.ShibakoreMap={
    addManagedSpots(items){
        (Array.isArray(items)?items:[]).forEach(item=>{
            const lat=Number(item.lat);
            const lng=Number(item.lng);
            if(!Number.isFinite(lat)||!Number.isFinite(lng)||!item.name)return;
            if(goals.some(goal=>goal.managedId===item.id))return;
            const goal={
                managedId:item.id,
                name:String(item.name).slice(0,80),
                lat,
                lng,
                category:String(item.category||"観光").slice(0,30),
                icon:String(item.icon||"📍").slice(0,8),
                description:String(item.description||"").slice(0,240)
            };
            goals.push(goal);
            addGoalMarker(goal);
        });
    }
};

function openRequestedDestination() {
    if (!requestedSpotId || requestedDestinationHandled) {
        return;
    }

    const collectionSpot = (window.COLLECTION_SPOTS || []).find(
        spot => spot.id === requestedSpotId
    );
    if (!collectionSpot) {
        return;
    }

    requestedDestinationHandled = true;
    const distanceMeters = window.CollectionTracker
        ? window.CollectionTracker.distanceMeters
        : (lat1, lng1, lat2, lng2) => {
            const rad = value => value * Math.PI / 180;
            const R = 6371000;
            const dLat = rad(lat2 - lat1);
            const dLng = rad(lng2 - lng1);
            const a = Math.sin(dLat / 2) ** 2 +
                Math.cos(rad(lat1)) * Math.cos(rad(lat2)) *
                Math.sin(dLng / 2) ** 2;
            return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        };

    let goal = goals.find(item =>
        item.name === collectionSpot.name ||
        distanceMeters(item.lat, item.lng, collectionSpot.lat, collectionSpot.lng) < 30
    );

    if (!goal) {
        const category = collectionSpot.category === "ごはん"
            ? "グルメ"
            : collectionSpot.category === "その他"
                ? "公共施設"
                : "観光";
        const icon = collectionSpot.category === "ごはん"
            ? "🍴"
            : collectionSpot.category === "自然"
                ? "🌳"
                : collectionSpot.category === "芸術・文化"
                    ? "🎨"
                    : collectionSpot.category === "その他"
                        ? "📍"
                        : "🏯";
        goal = {
            name: collectionSpot.name,
            lat: collectionSpot.lat,
            lng: collectionSpot.lng,
            category,
            icon
        };
        goals.push(goal);
        addGoalMarker(goal);
    }

    map.setView([goal.lat, goal.lng], 17);
    const markerItem = markers.find(item => item.goal === goal);
    if (markerItem) {
        markerItem.marker.openPopup();
    }
    startNavigation(goal);
}

// 目的地を選択
function selectGoal(name) {
    const goal = goals.find(
        item => item.name === name
    );
    if (!goal) {
        return;
    }
    selectedGoal = goal;
    startNavigation(goal);
}

//ナビ開始
function startNavigation(goal) {
    selectedGoal = goal;
    const safeIcon = escapeMapText(goal.icon);
    const safeName = escapeMapText(goal.name);
    const safeCategory = escapeMapText(goal.category);
    document
        .getElementById("info")
        .innerHTML = `
            <div class="destination-name">
                ${safeIcon}
                ${safeName}
            </div>
            <div class="destination-category">
                ${safeCategory}
            </div>
            <div class="loading-message">
                📍 現在地を取得しています...
            </div>
        `;

    // すでに位置情報取得中なら再利用
    if (watchId !== null) {
        if (currentPosition) {
            showRoute(
                currentPosition.lat,
                currentPosition.lng,
                goal
            );
        }
        return;
    }

    // 位置情報が使えるか確認
    if (!navigator.geolocation) {
        alert(
            "このブラウザでは位置情報を利用できません。"
        );
        return;
    }

    // 現在地を監視
    watchId = navigator.geolocation.watchPosition(
        function(position) {
            const myLat =
                position.coords.latitude;
            const myLng =
                position.coords.longitude;
            const accuracy =
                position.coords.accuracy;
            currentPosition = {
                lat: myLat,
                lng: myLng
            };
            updateCurrentMarker(
                myLat,
                myLng,
                accuracy
            );
            if(inCompassMode){
                    map.setView(
                            [myLat,myLng],
                            map.getZoom(),
                            {
                                animate:false
                            }
                    );
                    /*
                    const point =
                            map.project(
                                    [myLat,myLng]
                            );
                    //現在地アイコンのy軸上の位置
                    point.y +=
                            window.innerHeight*0.4;
                    const offsetLatLng =
                            map.unproject(point);
                    //アニメーションなしに現在地アイコンを中心に表示させる
                    map.panTo(
                            offsetLatLng,
                            {
                                    animate:false
                            }
                    );
                    */
            }
            if (selectedGoal) {
                showRoute(
                    myLat,
                    myLng,
                    selectedGoal
                );
            }
        },

        function(error) {
            console.error(
                "位置情報エラー:",
                error
            );

            if (error.code === 1) {
                alert(
                    "位置情報の利用が許可されていません。"
                );
            }
            else if (error.code === 2) {
                alert(
                    "現在地を取得できませんでした。"
                );
            }
            else if (error.code === 3) {
                alert(
                    "現在地の取得がタイムアウトしました。"
                );
            }
        },

        {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 10000
        }
    );
}

// 現在地マーカー
function updateCurrentMarker(lat,lng,accuracy) {
    const currentIcon = L.divIcon({
        className: "current-marker",
        html: `
            <div id="arrow"
                    class="current-arrow">
                ⬆️
            </div>
        `,
        iconSize: [30,30],
        iconAnchor: [16,16]
    });

    // 初回
    if (!currentMarker) {
        currentMarker = L.marker(
            [lat, lng],
            {
                icon: currentIcon
            }
        ).addTo(map);
        currentMarker.bindPopup("📍 現在地")
        currentMarker.openPopup();
    }

    // 2回目以降
    else {
        currentMarker.setLatLng(
            [lat, lng]
        );
    }
}

async function showRoute(
    myLat,
    myLng,
    goal
) {
    const url =
        `https://router.project-osrm.org/route/v1/walking/` +
        `${myLng},${myLat};${goal.lng},${goal.lat}` +
        `?overview=full&geometries=geojson`;

    try {
        const response =
            await fetch(url);
        if (!response.ok) {
            throw new Error(`ルートAPIエラー: ${response.status}`);
        }
        const data =
            await response.json();
        // ルートが存在しない
        if (
            !data.routes ||
            data.routes.length === 0
        ) {
            document
                .getElementById("info")
                .innerHTML = `
                    <div class="destination-name">
                        ${goal.icon}
                        ${goal.name}
                    </div>
                    <div class="route-error">
                        ⚠️ ルートが見つかりません
                    </div>
                `;
            return;
        }
        const route =
            data.routes[0];
        // 古いルートを削除
        if (routeLine) {
            map.removeLayer(routeLine);
        }
        // GeoJSON → Leaflet形式
        const latlngs =
            route.geometry.coordinates.map(
                point => [
                    point[1],
                    point[0]
                ]
            );
        // 新しいルート
        routeLine = L.polyline(
            latlngs,
            {
                color: "#1976d2",
                weight: 7,
                opacity: 0.85,
                lineCap: "round",
                lineJoin: "round"
            }
        ).addTo(map);
        // 距離
        const distanceKm =
            (
                route.distance / 1000
            ).toFixed(2);
        // メートル
        const distanceMeter =
            route.distance;
        // 徒歩時間 4km/h
        const walkMinutes =
            Math.max(
                1,
                Math.round(
                    distanceMeter / 66.67
                )
            );
        //自転車 15km/h
        const bicycleMinutes =
            Math.max(
                1,
                Math.round(distanceMeter/250)
            );
        //車 30km/h
        const carMinutes =
            Math.max(
                1,
                Math.round(distanceMeter/500)
            );
        // 情報表示
        document
        .getElementById("info")
        .innerHTML = `
            <div class="destination-name">
                ${goal.icon}
                ${goal.name}
            </div>
            <div class="destination-category">
                ${goal.category}
            </div>
            <div class="route-information">
                <div>🚶<strong> 約 ${walkMinutes} 分</strong></div>
                <div>🚴<strong> 約 ${bicycleMinutes} 分</strong></div>
                <div>🚙<strong>約 ${carMinutes} 分</strong></div>
                <div>📏<strong>${distanceKm} km</strong></div>
            </div>
            <div class="route-message">🧭 青い線に沿って進んでください</div>
        `;
    }
    catch (error) {
        console.error(error);
        document
        .getElementById("info")
        .innerHTML = `
            <div class="route-error">
                ⚠️ ルート検索に失敗しました
            </div>
        `;
    }
}
const categoryButtons =
    document.querySelectorAll(
        ".category-btn"
    );
categoryButtons.forEach(button => {
    button.addEventListener(
        "click",
        function() {
            const category =
                this.dataset.category;

            // ボタンの見た目を変更
            categoryButtons.forEach(
                btn => {
                    btn.classList.remove(
                        "active"
                    );
                    btn.setAttribute("aria-pressed","false");
                }
            );

            this.classList.add(
                "active"
            );
            this.setAttribute("aria-pressed","true");

            // マーカー表示切り替え
            markers.forEach(item => {
                const marker =
                    item.marker;
                const goal =
                    item.goal;

                if (
                    category === "all" ||
                    goal.category === category
                ) {
                    if (
                        !map.hasLayer(marker)
                    ) {
                        marker.addTo(map);
                    }
                }
                else {
                    if (
                        map.hasLayer(marker)
                    ) {
                        map.removeLayer(marker);
                    }
                }
            });
        }
    );
});

document
.getElementById("locationButton")
.addEventListener(
    "click",
    function() {
        // 現在地がすでに取得できている
        if (currentPosition) {
            map.setView([currentPosition.lat,currentPosition.lng],17);
            return;
        }
        // GPSが使えない
        if (!navigator.geolocation) {
            alert(
                "位置情報を利用できません。"
            );
            return;
        }
        // 現在地取得
        navigator.geolocation.getCurrentPosition(
            function(position) {
                const lat =
                    position.coords.latitude;
                const lng =
                    position.coords.longitude;
                currentPosition = {lat: lat,lng: lng};
                updateCurrentMarker(lat,lng,position.coords.accuracy);
                map.setView([lat, lng],17);
            },

            function(error) {
                console.error(error);
                alert(
                    "現在地を取得できませんでした。"
                );
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    }
);

//コンパス開始処理
const compassButton =
    document.getElementById("compassButton");

if (rotationSupported) {
    compassButton.addEventListener("click",toggleCompass);
} else {
    compassButton.disabled = true;
    compassButton.title = "この端末では地図回転を利用できません";
}

function toggleCompass(){
    inCompassMode =
        !inCompassMode;
    compassButton.setAttribute(
        "aria-pressed",
        String(inCompassMode)
    );
    if(!inCompassMode){
        map.dragging.enable();
        map.setBearing(0);
        firstHeading = true;
        window.removeEventListener(
            "deviceorientation",
            handleOrientation,
            true
        );
        window.removeEventListener(
            "deviceorientationabsolute",
            handleOrientation,
            true
        );
        return;
    }
    if(
        typeof DeviceOrientationEvent
        !== "undefined"
        &&
        typeof DeviceOrientationEvent
        .requestPermission
        === "function"
    ){
        DeviceOrientationEvent
        .requestPermission()
        .then(result=>{
            if(result==="granted"){
                startCompass();
            } else {
                inCompassMode = false;
                compassButton.setAttribute("aria-pressed","false");
            }
        })
        .catch(()=>{
            inCompassMode = false;
            compassButton.setAttribute("aria-pressed","false");
        });
    }else{
        startCompass();
    }
}

//コンパス処理
function startCompass(){

    map.dragging.disable();
    firstHeading = true;

    if("ondeviceorientationabsolute"in window){
        window.addEventListener(
            "deviceorientationabsolute",
            handleOrientation,
            true
        );
    }else{
        window.addEventListener(
            "deviceorientation",
            handleOrientation,
            true
        );
    }
}

//地図回転
let smoothHeading = 0;
let firstHeading = true;

function normalizeAngle(angle){
    return(angle + 360) % 360;
}

function handleOrientation(event){
    let heading = null;
    if(event.webkitCompassHeading !== undefined)
    {
        heading =
            event.webkitCompassHeading;
    }
    else if(event.alpha !== null)
    {
        heading =
            (360 - event.alpha) % 360;
    }
    if(heading === null){
        return;
    }
/*
    document.getElementById("info").innerHTML =
    `
    heading : ${heading.toFixed(1)}
    <br>
    smooth:${smoothHeading.toFixed(1)}
    <br>
    bearing:${map.getBearing()}
    <br>
    α : ${event.alpha?.toFixed(1)}
    <br>
    absolute : ${event.absolute}
    `;
*/

    if(firstHeading){
        smoothHeading = heading;
        firstHeading = false;
    }
    else
    {
        let delta = heading - smoothHeading;
        if(delta > 180){
            delta -= 360;
        }
        if(delta < -180){
            delta += 360;
        }
        smoothHeading += delta * 0.15;
        smoothHeading =
            normalizeAngle(
                smoothHeading
            );
    }
    const diff =
        Math.abs(
            heading -
            smoothHeading
        );
    if(diff < 1){
        return;
    }
    if (rotationSupported) {
        map.setBearing(
            -smoothHeading
        );
    }
    const arrow =
        document.getElementById(
            "arrow"
        );
    if(arrow){
        arrow.style.transform =
             `rotate(0deg)`;
    }
}
