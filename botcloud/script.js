// Мессенджеры и тарифы
const platforms = [
  { name: 'Telegram', logo: '../tg.svg' },
  { name: 'MAX', logo: '../max.svg' },
  { name: 'Discord', logo: '../dc.svg' },
];
const plans = [
  {
    name: 'Старт',
    price: 49,
    desc: 'Для первого бота и небольших задач',
    cpu: '0,25 vCPU',
    ram: '256 МБ', mb: 256,
    disk: '1 ГБ',
    max: 1,
  },
  {
    name: 'Стандарт',
    price: 99,
    desc: 'Для нескольких ботов и активных проектов',
    cpu: '0,5 vCPU',
    ram: '512 МБ', mb: 512,
    disk: '3 ГБ',
    max: 3,
  },
  {
    name: 'Профи',
    price: 179,
    desc: 'Для крупных ботов и команд',
    cpu: '1 vCPU',
    ram: '1 ГБ', mb: 1024,
    disk: '5 ГБ',
    max: 5,
  },
];

let platform = 0,
  account = load('bc-account', null),
  bots = load('bc-bots:' + (account?.email || ''), []),
  plan = load('bc-plan:' + (account?.email || ''), null),
  tab = 'bots';
// Данные демо сохраняются в браузере на этом устройстве.
function load(k, d) {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
}

function save() {
  try {
    localStorage.setItem('bc-account', JSON.stringify(account));
    if (account) {
      localStorage.setItem('bc-bots:' + account.email, JSON.stringify(bots));
      localStorage.setItem('bc-plan:' + account.email, JSON.stringify(plan));
    }
    return true;
  } catch {
    toast('Не удалось сохранить данные в браузере.');
    return false;
  }
}

function esc(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

function sym(p) {
  return `<img class="symbol" src="${p.logo}" alt="${p.name}">`;
}

function toast(s) {
  let e = document.querySelector('#toast');
  e.textContent = s;
  e.hidden = false;
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => (e.hidden = true), 3200);
}

// Главная страница: выбор платформы и тарифа.
function renderPlans() {
  const list = document.getElementById('platforms');
  if (!list) return;
  list.innerHTML = platforms
    .map(
      (p, i) => `
    <button class="platform ${i === platform ? 'active' : ''}" aria-pressed="${i === platform}" onclick="choosePlatform(${i})">
      <img class="symbol" src="${p.logo}" alt=""><b>${p.name}</b>
    </button>`,
    )
    .join('');
  document.getElementById('selection').textContent =
    'Для ботов в ' + platforms[platform].name + '. Цены за месяц.';
  document.getElementById('plans').innerHTML = plans
    .map(
      (p, i) => `
    <article class="plan ${i === 1 ? 'recommended' : ''}">
      <div class="plan-title">
        <h3>${p.name}</h3>
        ${i === 1 ? '<span class="plan-label">Оптимальный</span>' : ''}
      </div>
      <div class="price">${p.price} ₽ <small>/ мес.</small></div>
      <p class="desc">${p.desc}</p>
      <div class="specs">
        <div><span>Ботов</span><b>до ${p.max}</b></div>
        <div><span>Процессор</span><b>${p.cpu}</b></div>
        <div><span>RAM</span><b>${p.ram}</b></div>
        <div><span>SSD</span><b>${p.disk}</b></div>
      </div>
      <div class="included"><span>✓</span> Работа 24/7<br><span>✓</span> Python и Node.js<br><span>✓</span> Автоперезапуск<br><span>✓</span> Панель и логи</div>
      <button class="btn ${i === 1 ? '' : 'outline'}" onclick="buy(${i})">Подключить</button>
    </article>`,
    )
    .join('');
}
function choosePlatform(i) {
  platform = i;
  renderPlans();
  document.querySelectorAll('.platform')[i].focus({ preventScroll: true });
}
// Запоминаем выбор до перехода на страницу входа или в кабинет.
function buy(i) {
  localStorage.setItem('bc-pending', JSON.stringify({ plan: i, platform: platform }));
  location.href = account ? 'dashboard.html' : 'register.html';
}
function showPurchase(i) {
  modal(/* HTML */ `
    <h2>Подключение тарифа</h2>
    <p>${plans[i].name} — ${plans[i].price} ₽/мес.</p>
    <p class="note">Деньги не списываются.</p>
    <div class="actions">
      <button class="btn outline" onclick="closeModal()">Отмена</button>
      <button class="btn" onclick="activate(${i})">Подключить</button>
    </div>
  `);
}
function activate(i) {
  if (bots.length > plans[i].max) {
    toast('На этом тарифе недостаточно мест для текущих ботов');
    return;
  }
  if (ramUsed() > plans[i].mb) {
    toast('Уменьшите лимиты памяти ботов перед сменой тарифа.');
    return;
  }
  const previous = plan;
  plan = i;
  if (!save()) {
    plan = previous;
    return;
  }
  closeModal();
  setTab('bots');
  toast('Тариф выбран');
}

// Вход и регистрация. Пароли в демо не сохраняются.
const authForm = document.getElementById('auth-form');
if (authForm) {
  authForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const data = new FormData(authForm);
    const email = data.get('email').trim().toLowerCase();
    const previous = load('bc-profile:' + email, null);
    account = { name: data.get('name') || (previous ? previous.name : email.split('@')[0]), email: email };
    localStorage.setItem('bc-profile:' + email, JSON.stringify(account));
    bots = load('bc-bots:' + email, []);
    plan = load('bc-plan:' + email, null);
    save();
    location.href = 'dashboard.html';
  });
}
function demoLogin() {
  const email = 'demo@example.com';
  account = { name: 'Разработчик', email: email };
  bots = load('bc-bots:' + email, []);
  plan = load('bc-plan:' + email, null);
  save();
  location.href = 'dashboard.html';
}
// Тариф и список ботов используют одни и те же данные.
function planSummary() {
  const current = plans[plan];
  if (!current) {
    return `
      <section class="panel plan-summary no-plan">
        <div>
          <h2>Тариф не выбран</h2>
          <p>Выберите тариф от ${plans[0].price} ₽ в месяц, чтобы добавить первого бота.</p>
        </div>
        <button class="btn" onclick="choosePlan()">Выбрать тариф</button>
      </section>`;
  }

  const online = bots.filter(b => b.running).length;
  const free = current.max - bots.length;
  // Один сегмент соответствует одному месту на тарифе.
  let slots = '';
  for (let i = 0; i < current.max; i++) {
    slots += i < bots.length ? '<span class="used"></span>' : '<span></span>';
  }
  return `
    <section class="panel plan-summary">
      <div>
        <div class="summary-line">
          <h2>Тариф «${current.name}»</h2>
          <button class="change-plan" onclick="choosePlan()">Сменить тариф</button>
        </div>
        <div class="monthly">${current.price} ₽ <small>в месяц</small></div>
        <p>Автопродление и списания отключены.</p>
      </div>
      <div class="capacity">
        <div class="summary-line">
          <b>Места для ботов</b>
          <b>${bots.length} из ${current.max}</b>
        </div>
        <div class="slots" aria-hidden="true">${slots}</div>
        <div class="summary-line counts">
          <span>Онлайн <b>${online}</b></span>
          <span>Свободно <b>${free}</b></span>
        </div>
        <p>${current.cpu} · ${current.disk} SSD · RAM ${ramUsed()} из ${current.mb} МБ</p>
      </div>
    </section>`;
}

// Смена тарифа прямо в кабинете.
function choosePlan() {
  const options = plans.map((p, i) => {
    const tooSmall = bots.length > p.max;
    const lowRam = ramUsed() > p.mb;
    const capacity = p.max === 1 ? '1 бот' : 'до ' + p.max + ' ботов';
    const label = i === plan ? 'Текущий' : tooSmall ? 'Мало мест' : lowRam ? 'Мало памяти' : p.price + ' ₽/мес.';
    return `
      <button class="plan-option" onclick="showPurchase(${i})" ${i === plan || tooSmall || lowRam ? 'disabled' : ''}>
        <span><b>${p.name}</b> · ${capacity}</span>
        <strong>${label}</strong>
        <small>${p.cpu} · ${p.ram} RAM · ${p.disk} SSD</small>
      </button>`;
  });
  modal(`
    <h2>Выберите тариф</h2>
    ${options.join('')}
    <div class="actions"><button class="btn outline" onclick="closeModal()">Отмена</button></div>`);
}

function renderDashboard() {
  const content = document.getElementById('dashboard-content');
  if (!content || !account) return;
  if (tab === 'profile') {
    content.innerHTML = `
      <div class="dash-head"><h1>Профиль</h1></div>
      <div class="panel">
        <img src="../avatar.svg" width="52" height="52" alt="BotCloud">
        <h2>Данные аккаунта</h2>
        <label>Имя</label><p>${esc(account.name)}</p>
        <label>Почта</label><p>${account.email === 'demo@example.com' ? 'Не указана' : esc(account.email)}</p>
      </div>`;
    return;
  }

  content.innerHTML = `
    <div class="dash-head">
      <h1>Мои боты</h1>
      ${plan !== null ? '<button class="btn" onclick="newBot()">+ Создать бота</button>' : ''}
    </div>
    ${planSummary()}
    <section class="panel projects">
      <h2>Ваши проекты</h2>
      ${bots.length ? bots.map(botRow).join('') : `
        <div class="empty">
          <img src="../avatar.svg" width="48" height="48" alt="">
          <b>Здесь появятся ваши боты</b>
          ${plan === null ? 'После выбора тарифа можно создать проект.' : 'Нажмите «Создать бота», чтобы добавить первый проект.'}
        </div>`}
    </section>`;
  scrollLog();
}


function setTab(t) {
  tab = t;
  document
    .querySelectorAll('[data-tab]')
    .forEach((button) => button.classList.toggle('active', button.dataset.tab === t));
  renderDashboard();
}
function logout() {
  localStorage.removeItem('bc-account');
  localStorage.removeItem('bc-pending');
  location.href = 'index.html';
}
function modal(html) {
  document.getElementById('toast').hidden = true;
  let o = document.querySelector('#overlay');
  o.className = 'modalback';
  o.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
  o.hidden = false;
  o.querySelector('input, button:not(:disabled)')?.focus();
  o.onclick = (e) => {
    if (e.target === o) closeModal();
  };
}

function closeModal() {
  const overlay = document.querySelector('#overlay');
  overlay.hidden = true;
  overlay.replaceChildren();
  if (typeof draft !== 'undefined') draft = null;
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});
// Старые записи показываем в новом формате без перезаписи истории.
function formatLog(entry) {
  return esc(entry
    .replace(/Демо-проект создан$/, 'Проект создан')
    .replace(/Демо-запуск выполнен$/, 'Статус изменён на «Работает»')
    .replace(/Демо-остановка выполнена$/, 'Статус изменён на «Остановлен»'));
}

function removeBot(i) {
  modal(/* HTML */ `
    <h2>Удалить бота?</h2>
    <p>Проект «${esc(bots[i].name)}» будет удалён вместе с файлами и журналом.</p>
    <div class="actions">
      <button class="btn outline" onclick="closeModal()">Отмена</button>
      <button class="btn dark" onclick="confirmRemove(${i})">Удалить</button>
    </div>
  `);
}

function confirmRemove(i) {
  const removed = bots.splice(i, 1);
  if (!save()) {
    bots.splice(i, 0, removed[0]);
    return;
  }
  openedBot = -1;
  closeModal();
  renderDashboard();
}

// Запуск нужной части сайта.
if (account) {
  document.getElementById('nav-actions').innerHTML =
    '<a class="btn" href="dashboard.html">Личный кабинет</a>';
}
renderPlans();
if (document.getElementById('dashboard-content')) {
  if (!account) {
    location.href = 'login.html';
  } else {
    renderDashboard();
    const pending = load('bc-pending', null);
    if (pending) {
      localStorage.removeItem('bc-pending');
      platform = pending.platform;
      showPurchase(pending.plan);
    }
  }
}

// У вошедшего пользователя кнопка ведёт в его кабинет.
const demoButton = document.getElementById('try-demo');
if (demoButton && account) {
  demoButton.textContent = 'Мои боты';
  demoButton.onclick = function () {
    location.href = 'dashboard.html';
  };
}
