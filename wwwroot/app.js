const $ = selector => document.querySelector(selector);
const message = $('#message');
const dialog = $('#dialog');

// ---------- Допоміжні функції ----------

// Надсилає запит до REST API. Якщо сервер повернув помилку, кидає виняток з її текстом
async function api(url, method = 'GET', body) {
  const response = await fetch('/api/' + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
  }).catch(() => { throw new Error('Сервер не відповідає. Перевірте, чи запущено застосунок.'); });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  // Пункт 4: помилку згенеровано в базі даних (THROW або RAISERROR)
  if (data?.sqlErrorNumber) throw new Error(`Помилка з бази даних №${data.sqlErrorNumber}: ${data.detail}`);
  if (!response.ok) throw new Error(data?.detail ?? `Помилка запиту (код ${response.status}).`);
  return data;
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.className = isError ? 'error' : '';
  message.hidden = false;
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => message.hidden = true, 6000);
}

// Виконує дію і показує користувачу помилку, якщо вона виникла
async function run(action) {
  try {
    await action();
  } catch (error) {
    showMessage(error.message, true);
  }
}

// Захист від HTML-коду в даних з бази
function esc(value) {
  const div = document.createElement('div');
  div.textContent = value ?? '–';
  return div.innerHTML;
}

const money = value => value.toLocaleString('uk-UA', { minimumFractionDigits: 2 }) + ' грн';
const date = value => value.slice(0, 10).split('-').reverse().join('.');

// Назва зони з кольоровим диском
const zoneName = (id, name) =>
  id ? `<span class="zone"><span class="plate plate-${id % 4}"></span>${esc(name)}</span>` : esc(null);

// Список для вибору бренду або зони
const options = (items, id, name) =>
  '<option value="">–</option>' + items.map(i => `<option value="${i[id]}">${esc(i[name])}</option>`).join('');

// Таблиця. columns - пари [назва, клас], rows - масиви готових клітинок
function table(columns, rows, empty, footer) {
  if (rows.length === 0) return `<p class="panel empty">${empty}</p>`;

  const cells = row => row.map((cell, i) =>
    `<td class="${columns[i][1] ?? ''}" data-label="${columns[i][0]}">${cell}</td>`).join('');

  return `
    <div class="panel">
      <table>
        <thead><tr>${columns.map(([name, style]) => `<th scope="col" class="${style ?? ''}">${name}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(row => `<tr>${cells(row)}</tr>`).join('')}</tbody>
        ${footer ? `<tfoot><tr>${cells(footer)}</tr></tfoot>` : ''}
      </table>
    </div>`;
}

const editButton = '<button class="edit">Редагувати</button>';

// Головна кнопка сторінки. При наведенні текст змінюється, а літачок летить по колу (style.css).
// aria-label лишає для програм читання з екрана тільки справжню назву дії
const addButton = text => `
  <button class="add" aria-label="${text}">
    <svg class="plane" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3l20 9-20 9 4-9zM6 12h7"/></svg>
    <span class="words"><span>${text}</span><span>Полетіли!</span></span>
  </button>`;

// Видалення рідкісне й небезпечне, тому воно сховане в меню «Ще»
const removeMenu = text =>
  `<details class="menu"><summary>Ще</summary><div><button class="remove">${text}</button></div></details>`;

// Призначає дію кнопкам у рядках: перша кнопка працює з items[0], друга з items[1] і так далі
function onRowClick(page, selector, items, action) {
  page.querySelectorAll('.actions ' + selector).forEach((button, i) =>
    button.addEventListener('click', () => action(items[i])));
}

// Значення полів форми. Порожнє поле означає, що значення немає (null)
function formData(form) {
  const data = {};
  for (const [name, value] of new FormData(form)) data[name] = value.trim() || null;
  return data;
}

// Відкриває вікно з формою або підтвердженням.
// item - рядок, даними якого треба заповнити поля; save(data) надсилає запит;
// refresh() оновлює сторінку після збереження; done - текст про успіх
function openDialog({ title, content, button, danger = false, item, save, refresh, done }) {
  const form = dialog.querySelector('form');
  const submit = $('#dialog-submit');
  const error = $('#dialog-error');

  $('#dialog-title').textContent = title;
  $('#dialog-content').innerHTML = content;
  submit.textContent = button;
  submit.className = danger ? 'danger' : '';
  error.hidden = true;

  for (const field of form.elements) {
    if (item && field.name) field.value = item[field.name] ?? '';
  }

  form.onsubmit = async event => {
    event.preventDefault();
    error.hidden = true;
    submit.disabled = true;   // щоб подвійний клік не надіслав форму двічі
    try {
      await save(formData(form));
    } catch (e) {
      error.textContent = e.message;   // вікно лишається відкритим, дані можна виправити
      error.hidden = false;
      return;
    } finally {
      submit.disabled = false;
    }
    dialog.close();
    run(async () => {
      await refresh();
      showMessage(done);
    });
  };

  message.hidden = true;
  dialog.showModal();
}

$('#dialog-cancel').addEventListener('click', () => dialog.close());

// ---------- Сторінки ----------
// page - елемент, у який виводиться сторінка (його створює router)

// Пункт 1: послуги, згруповані за зонами, їх додавання та редагування
async function servicesPage(page) {
  const [services, brands, zones] = await Promise.all([api('services'), api('brands'), api('zones')]);

  // Послуги кожної зони, а в кінці послуги без зони. Порожні групи не показуємо
  const groups = [...zones, { zoneId: null, zoneName: 'Без зони' }]
    .map(zone => ({ ...zone, services: services.filter(s => s.zoneId === zone.zoneId) }))
    .filter(group => group.services.length > 0);

  page.innerHTML = `
    <div class="heading">
      <h1>Послуги</h1>
      ${addButton('Додати послугу')}
    </div>` +
    (groups.map(group => `
      <details class="group" open>
        <summary>
          <h2>${group.zoneId ? zoneName(group.zoneId, group.zoneName) : group.zoneName}</h2>
          <span class="count">${group.services.length}</span>
        </summary>
        ${table(
          [['Назва'], ['Бренд'], ['Місць', 'num'], ['Вартість', 'num'], ['', 'actions']],
          group.services.map(s => [
            `<a href="#/services/${s.serviceId}">${esc(s.serviceName)}</a>`,
            esc(s.brandName),
            s.availableSlots,
            money(s.cost),
            editButton + removeMenu('Видалити послугу')
          ]))}
      </details>`).join('') || '<p class="panel empty">Послуг ще немає.</p>');

  const edit = service => openDialog({
    title: service ? 'Редагувати послугу' : 'Нова послуга',
    button: service ? 'Зберегти' : 'Додати',
    item: service,
    content: `
      <label class="wide">Назва <input name="serviceName" maxlength="100" pattern=".*\\S.*" required></label>
      <label>Вартість, грн <input name="cost" type="number" min="0" max="99999999.99" step="0.01" required></label>
      <label>Місць <input name="availableSlots" type="number" min="0" max="2147483647" required></label>
      <label class="wide">Зона <select name="zoneId">${options(zones, 'zoneId', 'zoneName')}</select></label>
      <details class="more">
        <summary>Додатково: бренд і опис</summary>
        <label>Бренд <select name="brandId">${options(brands, 'brandId', 'brandName')}</select></label>
        <label>Опис <input name="description" maxlength="250"></label>
      </details>`,
    save: data => service
      ? api('services/' + service.serviceId, 'PUT', data)
      : api('services', 'POST', data),
    refresh: () => servicesPage(page),
    done: 'Послугу збережено.'
  });

  page.querySelector('.add').addEventListener('click', () => edit());
  const rows = groups.flatMap(group => group.services);
  onRowClick(page, '.edit', rows, edit);
  onRowClick(page, '.remove', rows, service => openDialog({
    title: `Видалити послугу ${service.serviceName}?`,
    button: 'Видалити послугу',
    danger: true,
    content: '<p>Послугу можна видалити лише тоді, коли за нею немає продажів.</p>',
    save: () => api('services/' + service.serviceId, 'DELETE'),
    refresh: () => servicesPage(page),
    done: `Послугу ${service.serviceName} видалено.`
  }));
}

// Пункт 1: одна послуга і всі її продажі. Пункти 2 і 4: додавання та редагування продажу
async function servicePage(page, id) {
  const service = await api('services/' + id);
  const sales = service.sales.map(s => ({ ...s, saleDate: s.saleDate.slice(0, 10) }));
  const quantity = sales.reduce((sum, s) => sum + s.quantity, 0);
  const total = sales.reduce((sum, s) => sum + s.total, 0);

  page.innerHTML = `
    <a class="back" href="#/">← Усі послуги</a>
    <div class="heading"><h1>${esc(service.serviceName)}</h1></div>
    <dl>
      <div><dt>Вартість</dt><dd>${money(service.cost)}</dd></div>
      <div><dt>Доступно місць</dt><dd>${service.availableSlots}</dd></div>
      <div><dt>Зона</dt><dd>${zoneName(service.zoneId, service.zoneName)}</dd></div>
      <div><dt>Бренд обладнання</dt><dd>${esc(service.brandName)}</dd></div>
    </dl>
    ${service.description ? `
      <details class="more"><summary>Опис послуги</summary><p>${esc(service.description)}</p></details>` : ''}
    <section class="sales">
      <div class="heading">
        <h2>Продажі</h2>
        ${addButton('Додати продаж')}
      </div>
      ${table(
        [['Чек'], ['Дата'], ['Кількість', 'num'], ['Сума', 'num'], ['', 'actions']],
        sales.map(s => [`<span><span class="phone-only">Чек </span>${s.checkNo}</span>`, date(s.saleDate), s.quantity, money(s.total), editButton]),
        'Продажів ще немає.',
        ['Разом', '', quantity, money(total), ''])}
    </section>`;

  // Кількість навмисно перевіряє база: процедури кидають помилку через THROW
  const edit = sale => openDialog({
    title: sale ? 'Редагувати продаж' : 'Новий продаж',
    button: sale ? 'Зберегти' : 'Додати',
    item: sale ?? { quantity: 1 },
    content: `
      <label class="wide">Номер чека <input name="checkNo" type="number" min="1" max="2147483647" required></label>
      <label>Дата <input name="saleDate" type="date" min="2000-01-01" required></label>
      <label>Кількість <input name="quantity" type="number" max="2147483647" required></label>
      <p class="hint">Зберігає і перевіряє процедура <code>${sale ? 'usp_UpdateServiceSale' : 'usp_AddServiceSale'}</code>.</p>`,
    save: data => sale
      ? api('sales/' + sale.saleId, 'PUT', data)
      : api('sales', 'POST', { ...data, serviceId: service.serviceId }),
    refresh: () => servicePage(page, id),
    done: 'Продаж збережено.'
  });

  page.querySelector('.add').addEventListener('click', () => edit());
  onRowClick(page, '.edit', sales, edit);
}

// Бренди: додавання та редагування. Пункт 2: процедура з ЛБ 1, яка видаляє продажі бренду
async function brandsPage(page) {
  const brands = await api('brands');

  page.innerHTML = `
    <div class="heading">
      <h1>Бренди обладнання</h1>
      ${addButton('Додати бренд')}
    </div>` +
    table(
      [['Бренд'], ['Країна'], ['', 'actions']],
      brands.map(b => [esc(b.brandName), esc(b.country), editButton + removeMenu('Видалити продажі')]),
      'Брендів ще немає.');

  const edit = brand => openDialog({
    title: brand ? 'Редагувати бренд' : 'Новий бренд',
    button: brand ? 'Зберегти' : 'Додати',
    item: brand,
    content: `
      <label class="wide">Назва <input name="brandName" maxlength="50" pattern=".*\\S.*" required></label>
      <label class="wide">Країна <input name="country" maxlength="30"></label>`,
    save: data => brand
      ? api('brands/' + brand.brandId, 'PUT', data)
      : api('brands', 'POST', data),
    refresh: () => brandsPage(page),
    done: 'Бренд збережено.'
  });

  page.querySelector('.add').addEventListener('click', () => edit());
  onRowClick(page, '.edit', brands, edit);
  onRowClick(page, '.remove', brands, brand => openDialog({
    title: `Видалити продажі ${brand.brandName}?`,
    button: 'Видалити продажі',
    danger: true,
    content: `
      <p>Буде видалено всі продажі послуг цього бренду. Повернути їх не можна.</p>
      <p class="hint">Виконує процедура <code>usp_DeleteSalesByBrand</code>.</p>`,
    save: () => api('sales?brandName=' + encodeURIComponent(brand.brandName), 'DELETE'),
    refresh: () => brandsPage(page),
    done: `Продажі бренду ${brand.brandName} видалено.`
  }));
}

// Зони: додавання, редагування та видалення
async function zonesPage(page) {
  const zones = await api('zones');

  page.innerHTML = `
    <div class="heading">
      <h1>Зони клубу</h1>
      ${addButton('Додати зону')}
    </div>` +
    table(
      [['Зона'], ['Опис'], ['', 'actions']],
      zones.map(z => [zoneName(z.zoneId, z.zoneName), esc(z.description), editButton + removeMenu('Видалити зону')]),
      'Зон ще немає.');

  const edit = zone => openDialog({
    title: zone ? 'Редагувати зону' : 'Нова зона',
    button: zone ? 'Зберегти' : 'Додати',
    item: zone,
    content: `
      <label class="wide">Назва <input name="zoneName" maxlength="50" pattern=".*\\S.*" required></label>
      <label class="wide">Опис <input name="description" maxlength="100"></label>`,
    save: data => zone
      ? api('zones/' + zone.zoneId, 'PUT', data)
      : api('zones', 'POST', data),
    refresh: () => zonesPage(page),
    done: 'Зону збережено.'
  });

  page.querySelector('.add').addEventListener('click', () => edit());
  onRowClick(page, '.edit', zones, edit);
  onRowClick(page, '.remove', zones, zone => openDialog({
    title: `Видалити зону ${zone.zoneName}?`,
    button: 'Видалити зону',
    danger: true,
    content: '<p>Видалити можна лише зону, яку не використовують послуги та тренери.</p>',
    save: () => api('zones/' + zone.zoneId, 'DELETE'),
    refresh: () => zonesPage(page),
    done: `Зону ${zone.zoneName} видалено.`
  }));
}

// Пункт 3: скалярна і таблична функції
async function statisticsPage(page) {
  const zones = await api('zones');

  page.innerHTML = `
    <div class="heading"><h1>Функції бази даних</h1></div>
    <div class="functions">
      <section class="panel">
        <h2>Скалярна функція</h2>
        <p class="hint">Мінімальна вартість проданої послуги за день</p>
        <form id="cost-form">
          <label>Дата <input name="date" type="date" value="2026-03-02" required></label>
          <button>Показати</button>
        </form>
        <div class="result" id="cost-result" aria-live="polite" hidden></div>
        <details class="more">
          <summary>Запит до бази</summary>
          <pre><code>SELECT dbo.GetCheapestServiceCostByData1(@date)</code></pre>
        </details>
      </section>
      <section class="panel">
        <h2>Таблична функція</h2>
        <p class="hint">Найдешевші продані послуги за день у зоні</p>
        <form id="services-form">
          <label>Дата <input name="date" type="date" value="2026-03-02" required></label>
          <label>Зона
            <select name="zoneId">${zones.map(z => `<option value="${z.zoneId}">${esc(z.zoneName)}</option>`).join('')}</select>
          </label>
          <button>Показати</button>
        </form>
        <div class="result" id="services-result" aria-live="polite" hidden></div>
        <details class="more">
          <summary>Запит до бази</summary>
          <pre><code>SELECT ServiceName FROM dbo.fn_GetCheapestServiceByDateAndZone(@date, @zoneId)</code></pre>
        </details>
      </section>
    </div>`;

  // Надсилає форму і виводить HTML, який повернула функція load
  function showResult(form, result, load) {
    const button = form.querySelector('button');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      result.hidden = true;
      button.disabled = true;
      await run(async () => {
        result.innerHTML = await load(formData(form));
        result.hidden = false;
      });
      button.disabled = false;
    });
  }

  showResult(page.querySelector('#cost-form'), page.querySelector('#cost-result'), async form => {
    const { cost } = await api('statistics/cheapest-cost?date=' + form.date);
    return cost === null ? 'Цього дня продажів не було.' : `<span class="value">${money(cost)}</span>`;
  });

  showResult(page.querySelector('#services-form'), page.querySelector('#services-result'), async form => {
    const names = await api(`statistics/cheapest-services?date=${form.date}&zoneId=${form.zoneId}`);
    return `<ul>${names.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  });
}

// ---------- Меню, що випадають ----------

// Закриває всі відкриті меню, крім того, всередині якого клацнули
function closeMenus(target) {
  document.querySelectorAll('.menu[open]').forEach(menu => {
    if (!menu.contains(target)) menu.open = false;
  });
}

document.addEventListener('click', event =>
  closeMenus(event.target.closest('.menu button, .menu a') ? null : event.target));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMenus(null);
});

// ---------- Швидкі дії (Ctrl+K або ⌘K) ----------

const palette = $('#palette');
const paletteInput = $('#palette-input');
const paletteList = $('#palette-list');
let paletteItems = [];     // усе, що можна знайти
let openAddForm = false;   // чи відкрити форму додавання, коли завантажиться сторінка

if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#palette-key').textContent = '⌘K';

// Переходить на сторінку. add - одразу відкрити на ній форму додавання
function goTo(hash, add = false) {
  openAddForm = add;
  if (location.hash === hash) router();   // адреса та сама, тому hashchange не спрацює
  else location.hash = hash;
}

function openPalette() {
  const actions = [
    { group: 'Дії', text: 'Додати послугу', hash: '#/', add: true },
    { group: 'Дії', text: 'Додати бренд', hash: '#/brands', add: true },
    { group: 'Дії', text: 'Додати зону', hash: '#/zones', add: true }
  ];
  // На сторінці послуги найпотрібніше - додати до неї продаж
  if (location.hash.startsWith('#/services/'))
    actions.unshift({ group: 'Дії', text: 'Додати продаж', hash: location.hash, add: true });

  // Сторінки беремо з меню, щоб не писати їх двічі
  const pages = [...document.querySelectorAll('nav a')].map(a =>
    ({ group: 'Сторінки', text: a.textContent, hash: a.getAttribute('href') }));

  paletteItems = [...actions, ...pages];
  paletteInput.value = '';
  showPaletteItems();
  message.hidden = true;
  palette.showModal();

  // Послуги з'являться, щойно відповість сервер. Без них дії та сторінки все одно працюють
  api('services').then(services => {
    paletteItems = [...paletteItems.filter(item => item.group !== 'Послуги'), ...services.map(s =>
      ({ group: 'Послуги', text: s.serviceName, hash: '#/services/' + s.serviceId }))];
    showPaletteItems(paletteList.querySelector('[aria-selected=true]')?.dataset.index);
  }).catch(() => {});
}

// Показує пункти, у назві яких є всі введені слова
function showPaletteItems(selected) {
  const words = paletteInput.value.toLowerCase().split(/\s+/);
  let group = '';
  paletteList.innerHTML = paletteItems.map((item, i) => {
    if (!words.every(word => item.text.toLowerCase().includes(word))) return '';
    const caption = item.group === group ? '' : `<p role="presentation">${group = item.group}</p>`;
    return `${caption}<div role="option" id="palette-${i}" data-index="${i}">${esc(item.text)}</div>`;
  }).join('') || '<p class="empty">Нічого не знайдено</p>';
  selectPaletteItem(paletteList.querySelector(`[data-index="${selected}"]`) ?? paletteList.querySelector('[role=option]'));
}

function selectPaletteItem(option) {
  paletteList.querySelector('[aria-selected=true]')?.removeAttribute('aria-selected');
  option?.setAttribute('aria-selected', 'true');
  option?.scrollIntoView({ block: 'nearest' });
  paletteInput.setAttribute('aria-activedescendant', option?.id ?? '');
}

function runPaletteItem(option) {
  if (!option) return;
  const { hash, add } = paletteItems[option.dataset.index];
  palette.close();
  if (hash.startsWith('#')) goTo(hash, add);
  else location.href = hash;   // Swagger - окрема сторінка
}

$('#palette-open').addEventListener('click', openPalette);
paletteInput.addEventListener('input', () => showPaletteItems());
paletteInput.addEventListener('keydown', event => {
  const found = [...paletteList.querySelectorAll('[role=option]')];
  const current = found.findIndex(option => option.ariaSelected === 'true');
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];

  if (step && found.length) selectPaletteItem(found[(current + step + found.length) % found.length]);
  else if (event.key === 'Enter') runPaletteItem(found[current]);
  else return;
  event.preventDefault();
});
// mousemove, а не mouseover: інакше список, що прокрутився під нерухомою мишею, збивав би вибір
paletteList.addEventListener('mousemove', event => {
  const option = event.target.closest('[role=option]');
  if (option && option.ariaSelected !== 'true') selectPaletteItem(option);
});
paletteList.addEventListener('click', event => runPaletteItem(event.target.closest('[role=option]')));
palette.addEventListener('click', event => { if (event.target === palette) palette.close(); });   // клік повз вікно

document.addEventListener('keydown', event => {
  // code, а не key: в українській розкладці на цій клавіші літера «л»
  if (event.code !== 'KeyK' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (palette.open) palette.close();
  else if (!dialog.open) openPalette();   // відкриту форму не перекриваємо
});

// ---------- Перемикання сторінок за адресою після # ----------

function router() {
  const [name, id] = location.hash.slice(2).split('/');
  const pages = {
    services: page => servicePage(page, id),
    brands: brandsPage,
    zones: zonesPage,
    statistics: statisticsPage
  };

  document.querySelectorAll('nav a').forEach(a => {
    const active = a.getAttribute('href') === '#/' + (name === 'services' ? '' : name);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  closeMenus();

  // Кожна сторінка отримує новий елемент. Якщо користувач уже перейшов далі,
  // запізніла відповідь потрапить у старий елемент і не зіпсує нову сторінку
  const page = document.createElement('div');
  page.innerHTML = '<p class="loading">Завантаження…</p>';
  $('#page').replaceChildren(page);
  message.hidden = true;
  dialog.close();
  palette.close();
  const add = openAddForm;
  openAddForm = false;

  run(async () => {
    try {
      await (pages[name] ?? servicesPage)(page);
      if (add && page.isConnected) page.querySelector('.add').click();
    } catch (error) {
      page.innerHTML = '<div class="failed"><p>Не вдалося відкрити сторінку.</p><button>Спробувати ще раз</button></div>';
      page.querySelector('button').addEventListener('click', router);
      throw error;
    }
  });
}

window.addEventListener('hashchange', router);
router();
