(function () {
  "use strict";

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function emptyData() {
    return {
      schemaVersion: 3,
      app: "しばコレ",
      spots: [],
      testData: {quizSpot: null},
      titles: [],
      achievements: [],
      missions: [],
      onlineQuiz: [],
      shelters: [],
      tourismAr: {spots: [], instructions: {}},
      arTest: {areas: [], models: []}
    };
  }

  function loadData() {
    const request = new XMLHttpRequest();
    request.open("GET", "app-data.json", false);
    request.send(null);
    if (!((request.status >= 200 && request.status < 300) ||
          (request.status === 0 && request.responseText))) {
      throw new Error("app-data.jsonを読み込めませんでした");
    }
    const parsed = JSON.parse(request.responseText);
    if (!parsed || !Array.isArray(parsed.spots)) {
      throw new Error("app-data.jsonのspotsが正しくありません");
    }
    return parsed;
  }

  let data;
  try {
    data = loadData();
  } catch (error) {
    console.error(error);
    data = emptyData();
    window.ShibakoreDataError = error;
  }

  function collectionSpots() {
    return data.spots
      .filter(spot => spot.inCollection)
      .map(spot => ({
        id: spot.id,
        name: spot.name,
        category: spot.category,
        lat: spot.lat,
        lng: spot.lng,
        radius: spot.radius,
        model: spot.model,
        photo: spot.photo,
        gallery: clone(spot.gallery || []),
        description: spot.description || ""
      }));
  }

  function mapSpots() {
    return data.spots.map(spot => ({
      id: spot.id,
      name: spot.mapName || spot.name,
      lat: spot.lat,
      lng: spot.lng,
      category: spot.mapCategory || "観光",
      icon: spot.icon || "📍",
      description: spot.description || ""
    }));
  }

  function gameSpots(rarity) {
    return data.spots
      .filter(spot => spot.quiz && spot.quiz.enabled !== false && spot.quiz.rarity === rarity)
      .map(spot => ({
        id: spot.id,
        name: spot.quiz.name || spot.name,
        lat: spot.quiz.lat,
        lng: spot.quiz.lng,
        radius: spot.quiz.radius,
        unlockPoint: spot.quiz.unlockPoint || 0,
        image: spot.quiz.image || spot.photo || null
      }));
  }

  function quizData() {
    const result = {};
    data.spots.filter(spot => spot.quiz && spot.quiz.enabled !== false).forEach(spot => {
      result[spot.quiz.name || spot.name] = (spot.quiz.questions || []).map(question => ({
        q: question.question,
        a: Boolean(question.answerIsTrue),
        explanation: question.explanation || ""
      }));
    });
    const test = data.testData && data.testData.quizSpot;
    if (test) {
      result[test.name] = (test.questions || []).map(question => ({
        q: question.question,
        a: Boolean(question.answerIsTrue),
        explanation: question.explanation || ""
      }));
    }
    return result;
  }

  function landmarkPoints() {
    const result = {};
    data.spots.filter(spot => spot.quiz && spot.quiz.enabled !== false).forEach(spot => {
      result[spot.quiz.name || spot.name] = Number(spot.quiz.points) || 0;
    });
    const test = data.testData && data.testData.quizSpot;
    if (test) result[test.name] = Number(test.points) || 0;
    return result;
  }

  function quizSpotNames(rarity) {
    return data.spots
      .filter(spot => spot.quiz && spot.quiz.enabled !== false && spot.quiz.rarity === rarity)
      .map(spot => spot.quiz.name || spot.name);
  }

  function recommendations() {
    return data.spots
      .filter(spot => spot.recommendation)
      .map(spot => ({
        id: spot.id,
        name: spot.recommendation.displayName || spot.name,
        category: clone(spot.recommendation.categories || []),
        people: clone(spot.recommendation.people || []),
        time: clone(spot.recommendation.times || []),
        score: clone(spot.recommendation.scores || {}),
        access: spot.recommendation.access || "",
        description: spot.recommendation.description || ""
      }));
  }

  function arSpots() {
    return data.spots
      .filter(spot => spot.ar && spot.ar.enabled)
      .map(spot => ({
        id: spot.id,
        name: spot.name,
        lat: spot.lat,
        lng: spot.lng,
        model: spot.ar.model || spot.model,
        scale: spot.ar.scale || "1 1 1"
      }));
  }

  const api = {
    raw: data,
    spots: () => clone(data.spots),
    spotById: id => clone(data.spots.find(spot => spot.id === id) || null),
    collectionSpots,
    mapSpots,
    gameSpots,
    gameTestSpot: () => clone(data.testData && data.testData.quizSpot),
    quizData,
    landmarkPoints,
    quizSpotNames,
    recommendations,
    arSpots,
    titles: () => clone(data.titles || []),
    achievements: () => clone(data.achievements || []),
    missions: () => clone(data.missions || []),
    onlineQuiz: () => clone(data.onlineQuiz || []),
    shelters: () => clone(data.shelters || []),
    tourismAr: () => clone(data.tourismAr || {spots: [], instructions: {}}),
    arTest: () => clone(data.arTest || {areas: [], models: []})
  };

  window.ShibakoreData = Object.freeze(api);
  window.dispatchEvent(new CustomEvent("shibakore-data-ready", {
    detail: {schemaVersion: data.schemaVersion || 0}
  }));
}());

