// Проекты хранятся в браузере. Исходный код открывается только как текст.
const maxSource = 256 * 1024;
const memorySizes = [64, 128, 256, 512, 1024];
const allowed = '.py,.js,.mjs,.cjs,.json,.txt,.md,.yaml,.yml,.toml,.csv';
let openedBot = -1;
let draft = null;

function ramUsed(except = -1) {
  return bots.reduce((sum, b, i) => sum + (i === except ? 0 : b.ram || 128), 0);
}

function bytes(text) {
  return new TextEncoder().encode(text).length;
}

function sourceSize(files) {
  return files.reduce((total, file) => total + bytes(file.text), 0);
}

function sizeLabel(n) {
  return n < 1024 ? n + ' Б' : (n / 1024).toFixed(1) + ' КБ';
}

function runnable(name, runtime) {
  return runtime === 'Python' ? /\.py$/i.test(name) : /\.(js|mjs|cjs)$/i.test(name);
}

function launchLine(runtime, file) {
  if (!file) return 'Файл запуска не выбран';
  if (file.includes(' ')) file = '"' + file + '"';
  return (runtime === 'Python' ? 'python ' : 'node ') + file;
}

function newBot() {
  if (plan === null) return choosePlan();
  if (bots.length >= plans[plan].max) return toast('Достигнут лимит ботов на тарифе');
  if (plans[plan].mb - ramUsed() < 64) {
    return toast('Недостаточно памяти. Уменьшите лимит другого бота или смените тариф.');
  }
  editProject(-1);
}

// Одна форма для нового и существующего проекта. Изменения применяются при сохранении.
function editProject(i) {
  document.getElementById('toast').hidden = true;
  const b = bots[i];
  if (b?.running) return toast('Сначала остановите бота');
  const available = plans[plan].mb - ramUsed(i);
  const memory = b?.ram || Math.min(available, 128);
  draft = { index: i, files: (b?.files || []).map(file => ({ ...file })), entry: b?.entry || '' };
  modal(`
    <form id="project-form" onsubmit="saveProject(event)">
      <h2>${b ? 'Настройки бота' : 'Новый бот'}</h2>
      <label for="project-name">Название проекта</label>
      <input id="project-name" name="name" maxlength="50" value="${esc(b?.name || '')}" placeholder="Например, StudyBot" required>
      <div class="project-grid">
        <label>Мессенджер
          <select name="platform">${platforms.map((p, n) =>
            `<option value="${n}" ${n === (b?.platform ?? platform) ? 'selected' : ''}>${p.name}</option>`).join('')}
          </select>
        </label>
        <label>Среда
          <select name="runtime" onchange="drawFiles()">
            <option>Python</option><option ${b?.runtime === 'Node.js' ? 'selected' : ''}>Node.js</option>
          </select>
        </label>
        <label>Память
          <select name="ram">${memorySizes.filter(n => n <= available).map(n =>
            `<option value="${n}" ${n === memory ? 'selected' : ''}>${n} МБ</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="file-heading">
        <b>Файлы проекта</b>
        <button type="button" class="change-plan" onclick="addSample()">Добавить пример</button>
      </div>
      <label class="file-drop" id="file-drop">
        <input type="file" id="upload" multiple accept="${allowed}" onchange="importFiles(this.files)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/></svg>
        <span>Выберите файлы или перетащите их сюда</span>
        <small>Исходники и текстовые файлы · до 256 КБ всего</small>
      </label>
      <p class="file-help">Файлы сохраняются в этом браузере. Используйте примеры без токенов и паролей.</p>
      <div id="source-list"></div>
      <label for="entry">Файл запуска</label>
      <select id="entry" required onchange="draft.entry = this.value; showCommand()"></select>
      <code class="launch-line" id="launch-line"></code>
      <div role="alert" id="file-error"></div>
      <div class="actions">
        <button class="btn outline" type="button" onclick="closeModal()">Отмена</button>
        <button class="btn" type="submit">${b ? 'Сохранить' : 'Создать бота'}</button>
      </div>
    </form>`);
  const drop = document.getElementById('file-drop');
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => {
    e.preventDefault();
    drop.classList.remove('over');
    importFiles(e.dataTransfer.files);
  };
  drawFiles();
}

function fileError(message) {
  document.getElementById('file-error').textContent = message;
}

function drawFiles() {
  const runtime = document.querySelector('#project-form select[name=runtime]').value;
  document.getElementById('source-list').innerHTML = draft.files.map((file, i) => `
    <div class="source-row">
      <span>${esc(file.name)}</span><small>${sizeLabel(bytes(file.text))}</small>
      <button type="button" aria-label="Убрать ${esc(file.name)}" onclick="draft.files.splice(${i},1); drawFiles()">×</button>
    </div>`).join('');
  const entry = document.getElementById('entry');
  const choices = draft.files.filter(file => runnable(file.name, runtime));
  entry.replaceChildren();
  if (!choices.length) {
    entry.add(new Option(runtime === 'Python' ? 'Добавьте файл .py' : 'Добавьте .js, .mjs или .cjs', ''));
  }
  for (const file of choices) entry.add(new Option(file.name, file.name));
  const main = choices.find(f => /^(main|index|bot|app)\./i.test(f.name));
  entry.value = choices.find(f => f.name === draft.entry)?.name || main?.name || choices[0]?.name || '';
  draft.entry = entry.value;
  fileError('');
  showCommand();
}

function showCommand() {
  const runtime = document.querySelector('#project-form select[name=runtime]').value;
  document.getElementById('launch-line').textContent = launchLine(runtime, draft.entry);
}

function addSample() {
  const python = document.querySelector('#project-form select[name=runtime]').value === 'Python';
  const name = python ? 'main.py' : 'index.js';
  if (draft.files.some(f => f.name === name)) return fileError('Файл с таким именем уже есть.');
  if (draft.files.length >= 100) return fileError('Достигнут лимит в 100 файлов.');
  const text = python
    ? 'def reply(message):\n    return "Привет!" if message == "/start" else message\n\nprint(reply("/start"))\n'
    : 'function reply(message) {\n  return message === "/start" ? "Привет!" : message;\n}\n\nconsole.log(reply("/start"));\n';
  if (sourceSize(draft.files) + bytes(text) > maxSource) return fileError('Превышен лимит 256 КБ.');
  draft.files.push({ name, text });
  draft.entry = name;
  drawFiles();
}

// Читаем файлы как UTF-8. Сначала проверяем весь набор, затем обновляем форму.
async function importFiles(input) {
  const form = document.getElementById('project-form');
  const files = Array.from(input);
  if (draft.files.length + files.length > 100) {
    fileError('В одном проекте можно сохранить до 100 файлов.');
    form.querySelector('#upload').value = '';
    return;
  }
  if (!files.length || form.classList.contains('busy')) return;
  form.classList.add('busy');
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  const incoming = [];
  try {
    let size = sourceSize(draft.files);
    for (const file of files) {
      size += file.size;
      if (size > maxSource) throw Error('Размер проекта превышает 256 КБ.');
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!allowed.split(',').includes(ext) || !/^[\p{L}\d_][\p{L}\d_. -]*$/u.test(file.name)) {
        throw Error('Выберите исходники или текстовые файлы с простыми именами. Архивы нужно распаковать.');
      }
      if ([...draft.files, ...incoming].some(f => f.name === file.name)) {
        throw Error('Уже есть ' + file.name + '. Уберите прежнюю версию перед заменой.');
      }
      const data = await file.arrayBuffer();
      if (!form.isConnected) return;
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data);
      if (text.includes('\0')) throw Error('Ожидается текстовый файл UTF-8.');
      incoming.push({ name: file.name, text });
    }
    if (sourceSize([...draft.files, ...incoming]) > maxSource) throw Error('Размер проекта превышает 256 КБ.');
    draft.files.push(...incoming);
    drawFiles();
  } catch (error) {
    if (form.isConnected) fileError(error instanceof TypeError ? 'Нужны текстовые файлы в кодировке UTF-8.' : error.message);
  } finally {
    form.classList.remove('busy');
    form.querySelector('#upload').value = '';
    submit.disabled = false;
  }
}

function saveProject(event) {
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  const i = draft.index;
  const current = bots[i];
  const entry = draft.files.find(f => f.name === draft.entry);
  const name = data.get('name').trim();
  if (!name) return fileError('Введите название проекта.');
  if (!entry?.text.trim()) return fileError('Выберите непустой файл запуска.');
  if (form.classList.contains('busy')) return;
  const project = {
    name, platform: Number(data.get('platform')), runtime: data.get('runtime'),
    ram: Number(data.get('ram')), files: draft.files, entry: entry.name,
    running: false, logs: current ? [...current.logs] : []
  };
  log(project, current ? 'Настройки сохранены' : 'Проект создан');
  log(project, 'Файлов: ' + project.files.length + ' · ' + launchLine(project.runtime, project.entry));
  if (current) bots[i] = project;
  else bots.push(project);
  if (!save()) {
    if (current) bots[i] = current;
    else bots.pop();
    return fileError('Не удалось сохранить проект. Проверьте свободное место в браузере.');
  }
  closeModal();
  draft = null;
  openedBot = current ? i : bots.length - 1;
  renderDashboard();
  document.querySelector('.bot-project:has(.bot-tools)').scrollIntoView({block:'nearest'});
}


// Панель открывается под выбранным ботом, не закрывая сводку по тарифу.
// Общие значки панели.
function icon(key) {
  const paths = {
    start: 'M6 4l13 8-13 8Z',
    stop: 'M6 6h12v12H6z',
    down: 'M6 9l6 6 6-6',
    trash: 'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
    terminal: 'M4 5l7 7-7 7m9-1h7',
    folder: 'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
    settings: 'M4 7h3m5 0h8M4 17h8m5 0h3M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m5 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
    refresh: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
    send: 'M12 20V4m-7 7 7-7 7 7',
    code: 'M6 8l-4 4 4 4m12-8 4 4-4 4M14 4l-4 16'
  };
  return `<svg class="tool-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}

function logLines(b) {
  return b.logs.map(entry => {
    const text = formatLog(entry);
    const pos = text.indexOf(' — ');
    if (pos < 0) return `<p>${text}</p>`;
    const time = text.slice(0, pos);
    return `<p><time title="${time}">${time.split(', ').pop()}</time><span>${text.slice(pos+3)}</span></p>`;
  }).join('');
}

function botRow(b, i) {
  const open = openedBot === i;
  return `
    <article class="bot-project ${open ? 'expanded' : ''}">
      <div class="botrow">
        ${sym(platforms[b.platform])}
        <div class="botmeta">
          <div class="project-name"><b>${esc(b.name)}</b>
            <span class="status ${b.running ? 'on' : ''}">${b.running ? 'Работает' : 'Остановлен'}</span>
          </div>
          <small>${platforms[b.platform].name} · ${esc(b.runtime)} · ${b.ram || 128} МБ</small>
        </div>
        <div class="bot-actions">
          <button class="btn small outline" onclick="toggleBot(${i})">${icon(b.running ? 'stop' : 'start')}${b.running ? 'Стоп' : 'Запуск'}</button>
          <button class="btn small outline" aria-expanded="${open}" onclick="openTools(${i})">Управление ${icon('down')}</button>
          <button class="btn small outline danger" aria-label="Удалить бота ${esc(b.name)}" title="Удалить бота" onclick="removeBot(${i})">${icon('trash')}</button>
        </div>
      </div>
      ${open ? toolsPanel(b,i) : ''}
    </article>`;
}

function openTools(i) {
  openedBot = openedBot === i ? -1 : i;
  renderDashboard();
  if (openedBot !== -1) document.querySelector('.bot-tools').scrollIntoView({block:'nearest'});
}

function toolsPanel(b,i) {
  return `
    <div class="bot-tools">
      <div class="tools-bar">
        <div class="tools-tabs">
          <button class="selected" aria-pressed="true" onclick="toolPage('terminal')">${icon('terminal')}Консоль</button>
          <button aria-pressed="false" onclick="toolPage('files')">${icon('folder')}Файлы <small>${b.files?.length || 0}</small></button>
        </div>
        <button class="change-plan" onclick="editProject(${i})">${icon('settings')}Настройки</button>
      </div>
      <div id="terminal">
        <div class="command-bar">
          <code>${icon('code')}${esc(launchLine(b.runtime,b.entry))}</code>
          <button class="btn small outline" onclick="botAction(${i},'restart')" ${b.running && b.entry ? '' : 'disabled'}>${icon('refresh')}Перезапуск</button>
        </div>
        <div id="terminal-log" aria-label="Журнал событий" role="log" tabindex="0">${logLines(b)}</div>
        <form class="terminal-input" onsubmit="runCommand(event,${i})">
          <span aria-hidden="true">❯</span>
          <input name="command" aria-label="Команда" maxlength="64" autocomplete="off" spellcheck="false" placeholder="Введите команду или help">
          <button type="submit" aria-label="Отправить команду">${icon('send')}</button>
        </form>
        <small class="terminal-info">Локальная консоль управления · код файлов не исполняется</small>
      </div>
      <div id="files" hidden>
        <div class="command-bar">
          <span>${sizeLabel(sourceSize(b.files || []))} из 256 КБ</span>
          <button class="btn small outline" onclick="editProject(${i})">Изменить файлы</button>
        </div>
        <div id="file-list"></div>
        <p class="file-help">${b.running ? 'Остановите бота, чтобы изменить файлы.' : 'Чтобы заменить файл, уберите старую версию и выберите новую в настройках.'}</p>
      </div>
    </div>`;
}

function toolPage(page) {
  const filesOpen = page === 'files';
  document.getElementById('terminal').hidden = filesOpen;
  document.getElementById('files').hidden = !filesOpen;
  const tabs = document.querySelectorAll('.tools-tabs button');
  tabs[0].classList.toggle('selected', !filesOpen);
  tabs[1].classList.toggle('selected', filesOpen);
  tabs[0].setAttribute('aria-pressed', String(!filesOpen));
  tabs[1].setAttribute('aria-pressed', String(filesOpen));
  if (!filesOpen) return scrollLog();
  const b = bots[openedBot];
  document.getElementById('file-list').innerHTML = b.files?.length
    ? b.files.map((file, n) => `
      <details class="file-preview">
        <summary>${esc(file.name)} ${file.name === b.entry ? '<small>Запуск</small>' : ''} <small>${sizeLabel(bytes(file.text))}</small></summary>
        <pre>${esc(file.text)}</pre>
        <button class="change-plan" onclick="downloadSource(${n})">Скачать файл</button>
      </details>`).join('')
    : '<p>Загрузите файлы проекта в настройках.</p>';
}

function downloadSource(n) {
  const file = bots[openedBot].files[n];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([file.text], {type:'text/plain;charset=utf-8'}));
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function log(b, message) {
  b.logs.push(new Date().toLocaleTimeString('ru-RU') + ' — ' + message);
  if (b.logs.length > 100) b.logs = b.logs.slice(-100);
}

function scrollLog() {
  const box = document.getElementById('terminal-log');
  if (box) box.scrollTop = box.scrollHeight;
}

function toggleBot(i) {
  botAction(i, bots[i].running ? 'stop' : 'start');
}

function botAction(i, action) {
  const b = bots[i];
  if (action !== 'stop' && !b.entry) {
    toast('Добавьте файл запуска в настройках.');
    if (!b.running) editProject(i);
    return;
  }
  if (action === 'restart' && !b.running) return reply('Бот остановлен. Введите start.');
  if (action === 'start' && b.running) return reply('Бот уже работает.');
  if (action === 'stop' && !b.running) return reply('Бот уже остановлен.');
  const previous = { ...b, logs: [...b.logs] };
  b.running = action !== 'stop';
  if (b.running) log(b, (action === 'restart' ? 'Перезапуск' : 'Запуск') + ' · ' + launchLine(b.runtime,b.entry));
  log(b, b.running ? 'Статус изменён на «Работает»' : 'Статус изменён на «Остановлен»');
  if (!save()) bots[i] = previous;
  renderDashboard();
}

function reply(text) {
  const line = document.createElement('div');
  line.textContent = text;
  document.getElementById('terminal-log').append(line);
  scrollLog();
}

// Разбираем только команды панели. Введённые строки не передаются в ОС.
function runCommand(e,i) {
  e.preventDefault();
  const input = e.target.elements.command;
  const cmd = input.value.trim().toLowerCase();
  input.value = '';
  if (!cmd) return;
  const b = bots[i];
  switch (cmd) {
    case 'help':
      reply('start — запуск · stop — остановка · restart — перезапуск\nstatus — состояние · files — список файлов · logs — журнал · clear — очистить экран');
      break;
    case 'status':
      reply([b.name, b.running ? 'Работает' : 'Остановлен', b.runtime, (b.ram || 128) + ' МБ', launchLine(b.runtime,b.entry)].join(' · '));
      break;
    case 'files':
      reply(b.files?.map(f => f.name + ' · ' + sizeLabel(bytes(f.text))).join('\n') || 'Нет файлов');
      break;
    case 'logs':
      document.getElementById('terminal-log').innerHTML = logLines(b);
      scrollLog();
      break;
    case 'clear':
      document.getElementById('terminal-log').replaceChildren();
      break;
    case 'start':
    case 'stop':
    case 'restart':
      botAction(i,cmd);
      break;
    default: reply('Неизвестная команда. Введите help.');
  }
  if (document.getElementById('overlay').hidden) document.querySelector('[name=command]')?.focus({preventScroll:true});
}
