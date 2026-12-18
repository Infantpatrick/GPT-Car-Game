const groups = {
  GAME: [
    ['branding.title', 'Brand name', 'text'], ['branding.subtitle', 'Subtitle', 'text'],
    ['branding.routeName', 'Route title', 'text'], ['branding.openingText', 'Opening line', 'text']
  ],
  ROUTE: [['route.totalMiles', 'Route length (mi)', 'number']],
  WORLD: [
    ['environment.skyTop', 'Sky at top', 'color'], ['environment.skyHorizon', 'Horizon light', 'color'],
    ['environment.ground', 'Terrain color', 'color'], ['environment.road', 'Road surface', 'color'],
    ['environment.roadside', 'Road shoulder', 'color'], ['environment.fog', 'Fog color', 'color'],
    ['environment.fogDensity', 'Fog density', 'number'], ['environment.roadWidth', 'Road width (m)', 'number'],
    ['environment.treeDensity', 'Forest density (0–2)', 'number'], ['environment.trafficCount', 'Traffic cars (0–3)', 'number'],
    ['environment.curveAmount', 'Road curve amount (0–2)', 'number'], ['environment.guardrails', 'Guardrails', 'checkbox']
  ],
  DRIVING: [
    ['driving.maxSpeed', 'Maximum speed (mph)', 'number'], ['driving.acceleration', 'Acceleration', 'number'],
    ['driving.braking', 'Brake force', 'number'], ['driving.coastingDrag', 'Coasting drag', 'number'],
    ['driving.handbrake', 'Handbrake force', 'number'], ['driving.steering', 'Steering response', 'number'],
    ['driving.steeringResponse', 'Steering return', 'number'], ['driving.offRoadLimit', 'Road edge threshold', 'number'],
    ['driving.offRoadPenalty', 'Off-road speed loss', 'number'], ['driving.mileRate', 'Distance scaling', 'number'],
    ['driving.startingSpeed', 'Starting speed (mph)', 'number']
  ],
  HUD: [
    ['hud.accent', 'Highlight color', 'color'], ['hud.warningAfterSeconds', 'Tyre alert delay (sec)', 'number'],
    ['hud.showMap', 'Show route map', 'checkbox'], ['hud.showSpeed', 'Show speedometer', 'checkbox'],
    ['hud.showRoute', 'Show route label', 'checkbox'], ['hud.showAudio', 'Show audio button', 'checkbox'],
    ['hud.showMobileControls', 'Show touch controls', 'checkbox']
  ],
  CONTROLS: [
    ['controls.accelerate', 'Accelerate', 'text'], ['controls.brake', 'Brake / reverse', 'text'],
    ['controls.left', 'Steer left', 'text'], ['controls.right', 'Steer right', 'text'],
    ['controls.handbrake', 'Handbrake', 'text'], ['controls.repair', 'Recover / repair', 'text'],
    ['controls.camera', 'Camera', 'text'], ['controls.lookLeft', 'Look left', 'text'],
    ['controls.lookRight', 'Look right', 'text'], ['controls.lookBack', 'Look back', 'text'],
    ['controls.shiftDown', 'Paddle down', 'text'], ['controls.shiftUp', 'Paddle up', 'text'],
    ['controls.pause', 'Pause', 'text'], ['controls.audio', 'Sound', 'text'],
    ['controls.nextTrack', 'Next track', 'text'], ['controls.cruise', 'Cruise control', 'text'],
    ['controls.photo', 'Photo mode', 'text'], ['controls.hud', 'Toggle HUD', 'text'],
    ['controls.fullscreen', 'Fullscreen', 'text']
  ]
};

function getPath(object, path) { return path.split('.').reduce((value, key) => value?.[key], object); }
function setPath(object, path, value) {
  const keys = path.split('.');
  const key = keys.pop();
  const target = keys.reduce((value, part) => value[part], object);
  target[key] = value;
}

function field([path, label, type], config) {
  const value = getPath(config, path);
  const attrs = type === 'checkbox'
    ? `type="checkbox" ${value ? 'checked' : ''}`
    : `type="${type}" value="${String(value ?? '').replaceAll('"', '&quot;')}" ${type === 'number' ? 'step="any"' : ''}`;
  return `<label class="editor-field"><span>${label}</span><input data-path="${path}" ${attrs}></label>`;
}

export function mountEditor(container, config, { onChange, onReset }) {
  let tab = 'GAME';
  let carIndex = config.selectedCar || 0;
  const render = () => {
    const tabs = ['GAME', 'ROUTE', 'CARS', 'WORLD', 'DRIVING', 'HUD', 'CONTROLS', 'JSON'];
    container.innerHTML = `<div class="editor-intro">Edit each part on its own. Changes save in this browser; use Export JSON to back them up.</div>
      <nav class="editor-tabs">${tabs.map(name => `<button class="editor-tab ${tab === name ? 'active' : ''}" data-tab="${name}">${name}</button>`).join('')}</nav>
      <div class="editor-fields" id="editorFields">${renderTab()}</div>
      <div class="editor-actions"><button class="editor-action primary" data-action="save">Apply & Save</button><button class="editor-action" data-action="export">Export JSON</button><button class="editor-action" data-action="import">Import JSON</button><button class="editor-action danger" data-action="reset">Reset defaults</button><input class="hidden" id="configUpload" type="file" accept="application/json,.json"></div>
      <p class="editor-status" id="editorStatus">Saved locally on this device.</p>`;
    container.querySelectorAll('[data-path]').forEach(input => {
      input.addEventListener('input', () => {
        const value = input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value;
        setPath(config, input.dataset.path, value);
        onChange(config, false);
        const status = container.querySelector('#editorStatus');
        if (status) status.textContent = 'Unsaved changes';
      });
      input.addEventListener('change', () => onChange(config, false));
    });
    container.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => { tab = button.dataset.tab; render(); }));
    container.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => action(button.dataset.action)));
    container.querySelectorAll('[data-route-field]').forEach(input => input.addEventListener('input', () => {
      const [index, key] = input.dataset.routeField.split(':');
      config.route.stops[Number(index)][key] = key === 'mile' ? Number(input.value) : input.value;
      onChange(config, false);
    }));
    container.querySelectorAll('[data-car-field]').forEach(input => input.addEventListener('input', () => {
      const [index, key] = input.dataset.carField.split(':');
      config.cars[Number(index)][key] = input.type === 'number' ? Number(input.value) : input.value;
      onChange(config, false);
    }));
    container.querySelectorAll('[data-array-action]').forEach(button => button.addEventListener('click', () => {
      const action = button.dataset.arrayAction;
      if (action === 'add-stop') config.route.stops.push({ name: 'New stop', mile: config.route.stops.at(-1)?.mile + 1 || 1 });
      if (action.startsWith('remove-stop:')) config.route.stops.splice(Number(action.split(':')[1]), 1);
      if (action === 'add-car') config.cars.push({ ...config.cars.at(-1), name: 'New car', color: '#65706a' });
      if (action.startsWith('remove-car:') && config.cars.length > 1) config.cars.splice(Number(action.split(':')[1]), 1);
      carIndex = Math.min(carIndex, config.cars.length - 1);
      render(); onChange(config, false);
    }));
    const carSelect = container.querySelector('#editorCarSelect');
    if (carSelect) carSelect.addEventListener('change', () => { carIndex = Number(carSelect.value); config.selectedCar = carIndex; onChange(config, false); render(); });
    const jsonApply = container.querySelector('#jsonApply');
    if (jsonApply) jsonApply.addEventListener('click', () => {
      try { const updated = JSON.parse(container.querySelector('#jsonText').value); onReset(updated); tab = 'JSON'; render(); }
      catch { container.querySelector('#editorStatus').textContent = 'Could not read JSON. Check commas and quotes.'; }
    });
  };

  function renderTab() {
    if (tab === 'JSON') return `<p class="editor-help">Advanced: edit the complete game configuration as JSON. This includes every car, route stop, color, control, and handling value.</p><textarea id="jsonText" class="editor-json" spellcheck="false">${JSON.stringify(config, null, 2)}</textarea><button class="editor-action primary" id="jsonApply">Apply JSON</button>`;
    if (tab === 'ROUTE') return `<div class="editor-section"><h2>Route</h2>${field(groups.ROUTE[0], config)}<h3>Stops</h3>${config.route.stops.map((stop, i) => `<div class="editor-array-row"><label><span>Name</span><input data-route-field="${i}:name" value="${escapeHtml(stop.name)}"></label><label><span>Mile</span><input data-route-field="${i}:mile" type="number" step="any" value="${stop.mile}"></label><button class="editor-remove" data-array-action="remove-stop:${i}" aria-label="Remove stop">×</button></div>`).join('')}<button class="editor-action" data-array-action="add-stop">Add route stop</button></div>`;
    if (tab === 'CARS') {
      const car = config.cars[carIndex];
      const properties = [['name', 'Car name', 'text'], ['spec', 'Description', 'text'], ['color', 'Body color', 'color'], ['horsepower', 'Horsepower', 'number'], ['maxSpeed', 'Top speed (mph)', 'number'], ['acceleration', 'Acceleration', 'number'], ['braking', 'Brake force', 'number'], ['steering', 'Steering response', 'number']];
      return `<div class="editor-section"><h2>Car garage</h2><label class="editor-field"><span>Selected car</span><select id="editorCarSelect">${config.cars.map((entry, i) => `<option value="${i}" ${i === carIndex ? 'selected' : ''}>${escapeHtml(entry.name)}</option>`).join('')}</select></label>${properties.map(([key,label,type]) => `<label class="editor-field"><span>${label}</span><input data-car-field="${carIndex}:${key}" type="${type}" ${type === 'number' ? 'step="any"' : ''} value="${String(car[key] ?? '').replaceAll('"', '&quot;')}"></label>`).join('')}<div class="editor-inline-actions"><button class="editor-action" data-array-action="add-car">Add car</button><button class="editor-action danger" data-array-action="remove-car:${carIndex}">Remove selected car</button></div></div>`;
    }
    const controlsHelp = tab === 'CONTROLS' ? '<p class="editor-help">Use a single letter or a browser key name such as escape, arrowup, or arrowleft. For the spacebar, enter one blank space.</p>' : '';
    return `<div class="editor-section"><h2>${tab[0]}${tab.slice(1).toLowerCase()}</h2>${controlsHelp}${groups[tab].map(item => field(item, config)).join('')}</div>`;
  }

  function action(name) {
    if (name === 'save') { onChange(config, true); const status = container.querySelector('#editorStatus'); if (status) status.textContent = 'Saved locally on this device.'; }
    if (name === 'reset') onReset();
    if (name === 'export') {
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'strada-game-config.json'; link.click(); URL.revokeObjectURL(url);
    }
    if (name === 'import') container.querySelector('#configUpload').click();
  }
  container.addEventListener('change', event => {
    if (event.target.id !== 'configUpload' || !event.target.files?.[0]) return;
    const reader = new FileReader();
    reader.onload = () => { try { onReset(JSON.parse(reader.result)); } catch { const status = container.querySelector('#editorStatus'); if (status) status.textContent = 'This file is not valid game JSON.'; } };
    reader.readAsText(event.target.files[0]);
  });
  render();
}

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
