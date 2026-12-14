const weatherForm = document.querySelector("#weather-form");
const cityInput = document.querySelector("#city-input");
const weatherButton = document.querySelector("#weather-button");
const weatherResults = document.querySelector("#weather-results");
const message = document.querySelector("#message");
const locationSuggestions = document.querySelector("#location-suggestions");
const loginScreen = document.querySelector("#login-screen");
const dashboardScreen = document.querySelector("#dashboard-screen");
const demoLoginForm = document.querySelector("#demo-login-form");
let generatingIdeas = false;
let selectedLocation = null;
let locationSearchTimer = null;
let locationSearchSequence = 0;
let weatherRequestSequence = 0;
let activeLocationIndex = -1;

function showMessage(text, kind = "error") {
  message.textContent = text;
  message.className = kind === "info" ? "message info" : "message";
  message.hidden = false;
}

function clearMessage() {
  message.textContent = "";
  message.hidden = true;
}

async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(options.headers || {}) },
    });
  } catch {
    throw new Error("The app server could not be reached. Check the connection and try again.");
  }

  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("The server returned an unexpected response. Reload the page and try again.");
  }
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.error || `Request failed (${response.status}).`);
    error.status = response.status;
    error.retryAfter = payload.retryAfter;
    error.resetAt = payload.resetAt;
    throw error;
  }
  return payload;
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function weatherDescription(code) {
  const descriptions = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Rime fog",
    51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle",
    56: "Freezing drizzle", 57: "Heavy freezing drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain",
    66: "Freezing rain", 67: "Heavy freezing rain",
    71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
    80: "Rain showers", 81: "Showers", 82: "Heavy showers",
    85: "Snow showers", 86: "Heavy snow showers",
    95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Heavy thunderstorm",
  };
  return descriptions[code] || "Conditions unavailable";
}

function weatherSymbol(code, isDay = true) {
  if ([0, 1].includes(code)) return isDay ? "☀" : "☾";
  if ([2, 3, 45, 48].includes(code)) return "☁";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄";
  if ([95, 96, 99].includes(code)) return "ϟ";
  return "☂";
}

function renderForecast(data) {
  weatherResults.replaceChildren();
  const current = data.current;
  const units = data.units.current;
  const summary = makeElement("section", "current-weather");
  const overview = makeElement("div", "current-overview");
  const place = [data.location.name, data.location.admin1, data.location.country].filter(Boolean).join(", ");
  const location = makeElement("div", "location-heading");
  location.append(makeElement("span", "location-pin", "⌖"), makeElement("div", "", place));
  const localTime = new Date(current.time);
  location.lastChild.append(makeElement("span", "local-time", `${data.location.timezone} · ${Number.isNaN(localTime.getTime()) ? current.time : localTime.toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" })}`));

  const temp = makeElement("div", "temperature-line");
  temp.append(makeElement("span", "temperature", `${Math.round(current.temperature_2m)}°`));
  const condition = makeElement("div", "condition-block");
  condition.append(
    makeElement("span", "weather-symbol current-symbol", weatherSymbol(current.weather_code, current.is_day === 1)),
    makeElement("strong", "", weatherDescription(current.weather_code)),
    makeElement("span", "", `Feels like ${Math.round(current.apparent_temperature)}${units.apparent_temperature}`),
  );
  temp.append(condition);
  overview.append(location, temp);

  const details = makeElement("div", "weather-details");
  const detailItems = [
    ["Feels like", `${Math.round(current.apparent_temperature)}${units.apparent_temperature}`],
    ["Humidity", `${current.relative_humidity_2m}${units.relative_humidity_2m}`],
    ["Wind", `${Math.round(current.wind_speed_10m)} ${units.wind_speed_10m}`],
    ["Precipitation", `${current.precipitation} ${units.precipitation}`],
  ];
  detailItems.forEach(([label, value]) => {
    const item = makeElement("div", "weather-detail");
    item.append(makeElement("span", "", label), makeElement("strong", "", value));
    details.append(item);
  });
  summary.append(overview, details);

  const forecast = makeElement("section", "forecast-section");
  forecast.append(makeElement("div", "forecast-title", "5-day forecast"));
  const days = makeElement("div", "forecast-days");
  data.days.forEach((day, index) => {
    const date = new Date(`${day.date}T12:00:00`);
    const card = makeElement("article", "forecast-day");
    if (index === 0) card.classList.add("forecast-today");
    card.append(
      makeElement("span", "forecast-weekday", index === 0 ? "Today" : new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date)),
      makeElement("span", "weather-symbol", weatherSymbol(day.weatherCode)),
      makeElement("span", "forecast-condition", weatherDescription(day.weatherCode)),
    );
    const temps = makeElement("div", "forecast-temperatures");
    temps.append(
      makeElement("strong", "", `${Math.round(day.high)}${data.units.daily.temperature_2m_max}`),
      makeElement("span", "", `${Math.round(day.low)}${data.units.daily.temperature_2m_min}`),
    );
    card.append(temps);
    if (day.precipitationChance !== null && day.precipitationChance !== undefined) {
      card.append(makeElement("span", "rain-chance", `Drops ${day.precipitationChance}%`));
    }
    days.append(card);
  });
  forecast.append(days);
  const ideasPanel = makeElement("section", "ideas-panel");
  const ideasHeading = makeElement("div", "ideas-heading");
  ideasHeading.append(
    makeElement("div", "idea-sparkle", "✦"),
    makeElement("div", "", ""),
  );
  ideasHeading.lastChild.append(
    makeElement("h3", "", "Ideas for this forecast"),
    makeElement("p", "", "Let AI turn the weather into a few thoughtful ways to spend your day."),
    makeElement("span", "ai-provider-note", "Fast AI suggestions powered by Groq · no key required for weather-based suggestions"),
  );
  const ideaControls = makeElement("div", "idea-controls");
  const preferenceLabel = makeElement("label", "", "What sounds good?");
  preferenceLabel.htmlFor = "idea-preference";
  const preferenceInput = makeElement("input", "preference-input");
  preferenceInput.id = "idea-preference";
  preferenceInput.maxLength = 120;
  preferenceInput.placeholder = "e.g. outdoors, low-cost, family-friendly";
  const generateButton = makeElement("button", "button button-primary generate-button", "Generate ideas ✨");
  generateButton.type = "button";
  generateButton.addEventListener("click", () => generateIdeas(data, preferenceInput.value, generateButton, ideaControls));
  ideaControls.append(preferenceLabel, preferenceInput, generateButton);
  const generatedIdeas = makeElement("div", "generated-ideas");
  generatedIdeas.id = "generated-ideas";
  ideasPanel.append(ideasHeading, ideaControls, generatedIdeas);
  weatherResults.append(summary, forecast, ideasPanel);
  const updated = new Date(current.time);
  document.querySelector("#last-updated").textContent = `Updated ${Number.isNaN(updated.getTime()) ? "" : updated.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  document.querySelector("#weather-hint").textContent = `Live conditions for ${data.location.name} · ${data.location.timezone}`;
}

async function generateIdeas(data, preference, button, container) {
  if (generatingIdeas) return;
  generatingIdeas = true;
  clearMessage();
  button.disabled = true;
  button.textContent = "Creating ideas…";
  const output = document.querySelector("#generated-ideas");
  output.replaceChildren(makeElement("div", "loading", "Finding inspiration for this forecast…"));
  const payload = {
    location: { name: data.location.name },
    current: {
      temperature: data.current.temperature_2m,
      weatherCode: data.current.weather_code,
      windSpeed: data.current.wind_speed_10m,
    },
    days: data.days.map((day) => ({
      date: day.date,
      high: day.high,
      low: day.low,
      weatherCode: day.weatherCode,
      precipitationChance: day.precipitationChance ?? 0,
    })),
    preference,
  };
  try {
    const result = await requestJson("/api/ideas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    output.replaceChildren();
    const sourceNote = makeElement(
      "p",
      "idea-source-note",
      result.source === "groq" ? "AI-generated by Groq using this forecast."
        : result.source === "openai" ? "AI-generated by OpenAI using this forecast."
          : "Weather-based suggestions using this forecast (AI provider key not configured).",
    );
    output.append(sourceNote);
    result.ideas.forEach((idea, index) => {
      const card = makeElement("article", "idea-card");
      card.style.animationDelay = `${index * 70}ms`;
      card.append(
        makeElement("span", "idea-number", `IDEA 0${index + 1}`),
        makeElement("h4", "", idea.title),
        makeElement("p", "", idea.description),
        makeElement("span", "idea-best-day", `Best time · ${idea.bestDay}`),
      );
      output.append(card);
    });
    const safetyPanel = makeElement("section", "weather-safety");
    safetyPanel.setAttribute("aria-labelledby", "weather-safety-title");
    safetyPanel.append(makeElement("h4", "", "Weather safety precautions"));
    safetyPanel.firstChild.id = "weather-safety-title";
    const precautionsList = makeElement("ul", "weather-safety-list");
    result.precautions.forEach((precaution) => {
      precautionsList.append(makeElement("li", "", precaution));
    });
    safetyPanel.append(precautionsList);
    output.append(safetyPanel);
  } catch (error) {
    output.replaceChildren();
    showMessage(error.message);
  } finally {
    generatingIdeas = false;
    if (container.isConnected) {
      button.disabled = false;
      button.textContent = "Generate ideas ✨";
    }
  }
}

function locationLabel(location) {
  return [location.name, location.admin1, location.country].filter(Boolean).join(", ");
}

function closeLocationSuggestions() {
  locationSuggestions.hidden = true;
  cityInput.setAttribute("aria-expanded", "false");
  cityInput.removeAttribute("aria-activedescendant");
  activeLocationIndex = -1;
}

function setActiveLocation(index) {
  const options = [...locationSuggestions.querySelectorAll("[role='option']")];
  if (!options.length) return;
  activeLocationIndex = (index + options.length) % options.length;
  options.forEach((option, optionIndex) => {
    const active = optionIndex === activeLocationIndex;
    option.setAttribute("aria-selected", String(active));
    if (active) {
      cityInput.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({ block: "nearest" });
    }
  });
}

function chooseLocation(location) {
  selectedLocation = location;
  cityInput.value = locationLabel(location);
  document.querySelector("#clear-city").hidden = false;
  closeLocationSuggestions();
  loadWeather(cityInput.value, location);
}

function renderLocationSuggestions(locations) {
  locationSuggestions.replaceChildren();
  if (!locations.length) {
    locationSuggestions.append(makeElement("div", "location-search-status", "No matching places found. Try a nearby city or a different spelling."));
    locationSuggestions.hidden = false;
    cityInput.setAttribute("aria-expanded", "true");
    return;
  }
  locations.forEach((location, index) => {
    const option = makeElement("button", "location-option");
    option.type = "button";
    option.id = `location-option-${index}`;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    const pin = makeElement("span", "location-option-pin", "⌖");
    const details = makeElement("span", "location-option-details");
    details.append(
      makeElement("strong", "", location.name),
      makeElement("span", "", [location.admin1, location.country].filter(Boolean).join(", ")),
    );
    option.append(pin, details);
    option.addEventListener("mousedown", (event) => event.preventDefault());
    option.addEventListener("click", () => chooseLocation(location));
    locationSuggestions.append(option);
  });
  locationSuggestions.hidden = false;
  cityInput.setAttribute("aria-expanded", "true");
  activeLocationIndex = -1;
}

async function searchLocations(query, sequence) {
  locationSuggestions.replaceChildren(makeElement("div", "location-search-status", "Searching worldwide locations…"));
  locationSuggestions.hidden = false;
  cityInput.setAttribute("aria-expanded", "true");
  try {
    const payload = await requestJson(`/api/locations?q=${encodeURIComponent(query)}`);
    if (sequence !== locationSearchSequence || query !== cityInput.value.trim()) return;
    renderLocationSuggestions(payload.locations);
  } catch (error) {
    if (sequence !== locationSearchSequence) return;
    locationSuggestions.replaceChildren(makeElement("div", "location-search-status", error.message));
    locationSuggestions.hidden = false;
    cityInput.setAttribute("aria-expanded", "true");
  }
}

async function loadWeather(city, location = null) {
  const sequence = ++weatherRequestSequence;
  clearMessage();
  closeLocationSuggestions();
  weatherResults.replaceChildren(makeElement("div", "loading", `Checking the forecast for ${city}…`));
  weatherButton.disabled = true;
  weatherButton.textContent = "Loading forecast…";
  try {
    const params = new URLSearchParams({ city: location ? location.name : city });
    if (location) {
      params.set("latitude", String(location.latitude));
      params.set("longitude", String(location.longitude));
      params.set("admin1", location.admin1 || "");
      params.set("country", location.country || "");
    }
    const data = await requestJson(`/api/weather?${params}`);
    if (sequence !== weatherRequestSequence) return;
    renderForecast(data);
  } catch (error) {
    if (sequence !== weatherRequestSequence) return;
    weatherResults.replaceChildren();
    if (error.status === 429) {
      const reset = error.resetAt ? ` Try again after ${new Date(error.resetAt).toLocaleTimeString()}.` : "";
      showMessage(`${error.message}${reset}`);
    } else {
      showMessage(error.message);
    }
  } finally {
    if (sequence === weatherRequestSequence) {
      weatherButton.disabled = false;
      weatherButton.innerHTML = 'Get forecast <span aria-hidden="true">→</span>';
    }
  }
}

weatherForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (city.length < 2 || city.length > 80) {
    showMessage("City name must be between 2 and 80 characters.");
    cityInput.focus();
    return;
  }
  loadWeather(city, selectedLocation);
});

cityInput.addEventListener("input", () => {
  selectedLocation = null;
  locationSearchSequence += 1;
  window.clearTimeout(locationSearchTimer);
  document.querySelector("#clear-city").hidden = cityInput.value.length === 0;
  if (!message.hidden) clearMessage();
  const query = cityInput.value.trim();
  if (query.length < 2) {
    closeLocationSuggestions();
    return;
  }
  const sequence = locationSearchSequence;
  locationSearchTimer = window.setTimeout(() => searchLocations(query, sequence), 250);
});

cityInput.addEventListener("keydown", (event) => {
  const options = locationSuggestions.querySelectorAll("[role='option']");
  if (event.key === "ArrowDown" && !locationSuggestions.hidden && options.length) {
    event.preventDefault();
    setActiveLocation(activeLocationIndex + 1);
  } else if (event.key === "ArrowUp" && !locationSuggestions.hidden && options.length) {
    event.preventDefault();
    setActiveLocation(activeLocationIndex < 0 ? options.length - 1 : activeLocationIndex - 1);
  } else if (event.key === "Enter" && activeLocationIndex >= 0 && options[activeLocationIndex]) {
    event.preventDefault();
    options[activeLocationIndex].click();
  } else if (event.key === "Escape" && !locationSuggestions.hidden) {
    closeLocationSuggestions();
  }
});

document.querySelector("#clear-city").addEventListener("click", () => {
  cityInput.value = "";
  selectedLocation = null;
  locationSearchSequence += 1;
  window.clearTimeout(locationSearchTimer);
  cityInput.focus();
  document.querySelector("#clear-city").hidden = true;
  closeLocationSuggestions();
  document.querySelector("#weather-hint").textContent = "Forecasts are provided by Open-Meteo";
  document.querySelector("#last-updated").textContent = "";
  weatherResults.replaceChildren();
});

document.querySelectorAll("[data-city]").forEach((button) => {
  button.addEventListener("click", () => {
    locationSearchSequence += 1;
    window.clearTimeout(locationSearchTimer);
    cityInput.value = button.dataset.city;
    selectedLocation = null;
    document.querySelector("#clear-city").hidden = false;
    loadWeather(button.dataset.city);
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".location-picker")) closeLocationSuggestions();
});

function enterDemo() {
  demoLoginForm.reset();
  loginScreen.hidden = true;
  dashboardScreen.hidden = false;
  dashboardScreen.tabIndex = -1;
  dashboardScreen.focus();
  if (!weatherResults.hasChildNodes()) loadWeather(cityInput.value);
}

function exitDemo() {
  dashboardScreen.hidden = true;
  loginScreen.hidden = false;
  document.querySelector("#demo-email").focus();
}

demoLoginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  enterDemo();
});

document.querySelector("#continue-demo").addEventListener("click", enterDemo);
document.querySelector("#exit-demo").addEventListener("click", exitDemo);
