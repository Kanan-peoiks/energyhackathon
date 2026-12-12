/* Telegram bot SİMULYASİYASI: real bot və internet olmadan təqdimat üçün sağda Telegram çatı.
   Açılan kimi bot salamlayır, 2 saniyə sonra canlı monitorun anlıq xəbərdarlığı gəlir (tarixi datada monitorun həqiqətən
   siqnal verdiyi saat: /api/results/{id}/telegram/demo). /report və ya düymə: həmin günün PDF hesabatı.
   Mənim mesajlarım sağda (yaşıl), botunku solda (ağ) — Telegram-da olduğu kimi. Heç nə real Telegram-a getmir. */

const byId = (id) => document.getElementById(id);
const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const formatNumber = (value, digits = 0) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) { return '—'; }
  const [integerPart, fractionPart] = Math.abs(Number(value)).toFixed(digits).split('.');
  return (Number(value) < 0 ? '−' : '') + integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (fractionPart ? ',' + fractionPart : '');
};
const signed = (value, digits = 0) => (Number(value) >= 0 ? '+' : '') + formatNumber(value, digits);
const azDate = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);

const ALERT_DELAY_MS = 2000;
const TYPING_MS = 900;

let getResult = () => null;
let demo = null;            // serverdən gələn xəbərdarlıq + hesabat
let clock = null;           // simulyasiya saatı (dəqiqə)
let timers = [];
let lastFocused = null;
let session = 0;

function panelHtml() {
  return '<header class="tg-demo__head">' +
    '<button type="button" class="tg-demo__back" data-tg-close aria-label="Bağla">←</button>' +
    '<span class="tg-demo__avatar" aria-hidden="true"><img src="./brand/elyaro-mark.svg" alt=""></span>' +
    '<div class="tg-demo__who"><b>Elyaro Energy Bot</b><small id="tg-status">bot</small></div>' +
    '<span class="tg-demo__sim" title="Mesajlar real Telegram-a getmir">SİMULYASİYA</span></header>' +
    '<div class="tg-demo__chat" id="tg-chat" role="log" aria-live="polite" aria-label="Telegram çatı (simulyasiya)"></div>' +
    '<div class="tg-demo__commands" role="group" aria-label="Bot komandaları">' +
    '<button type="button" class="is-main" data-tg-command="/report">/report · günün hesabatı</button>' +
    '<button type="button" data-tg-command="/status">/status</button>' +
    '<button type="button" data-tg-command="/help">/help</button></div>' +
    '<form class="tg-demo__form" id="tg-form" autocomplete="off">' +
    '<label class="el-visually-hidden" for="tg-input">Mesaj</label>' +
    '<input id="tg-input" type="text" maxlength="200" placeholder="Mesaj (məs. /report)">' +
    '<button type="submit" class="tg-demo__send" aria-label="Göndər"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg></button></form>' +
    '<p class="tg-demo__note">Simulyasiya: tarixi data saat-saat oynadılır, mesaj real Telegram-a getmir. Real bot İnteqrasiya → Telegram ilə qoşulur.</p>';
}

export function initTelegramDemo(resultGetter) {
  getResult = resultGetter;
  if (byId('tg-demo')) { return; }
  const panel = document.createElement('aside');
  panel.className = 'tg-demo';
  panel.id = 'tg-demo';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Telegram bot simulyasiyası');
  panel.innerHTML = panelHtml();
  document.body.appendChild(panel);
  panel.addEventListener('click', onPanelClick);
  byId('tg-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = byId('tg-input');
    const text = input.value.trim();
    input.value = '';
    if (text) { userSays(text); }
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !panel.hidden) { closeTelegramDemo(); } });
}

export async function openTelegramDemo() {
  const panel = byId('tg-demo');
  if (!panel) { return; }
  const assistant = byId('assistant-panel');
  if (assistant && !assistant.hidden) { byId('assistant-close')?.click(); }
  lastFocused = document.activeElement;
  session += 1;
  const current = session;
  clearTimers();
  byId('tg-chat').innerHTML = '';
  panel.hidden = false;
  requestAnimationFrame(() => panel.classList.add('is-open'));
  byId('tg-input').focus({ preventScroll: true });

  const result = getResult();
  demo = null;
  if (!result) {
    clock = 9 * 60;
    addPill('Bu gün');
    botSays('👋 Salam! Mən <b>Elyaro</b> enerji botuyam.\nƏvvəlcə binanın datasını yükləyin və analiz edin — sonra normadan artıq sərfiyyatı buraya anında yazacam.');
    return;
  }
  try {
    const response = await fetch('/api/results/' + result.result_id + '/telegram/demo');
    if (!response.ok) { throw new Error('demo'); }
    demo = await response.json();
  } catch (error) {
    demo = { available: false, reason: 'Server cavab vermədi. Analizi yenidən işə salın.' };
  }
  if (current !== session) { return; }
  const [hour, minute] = (demo.alert?.timestamp || '2025-01-01 09:00').slice(11, 16).split(':').map(Number);
  clock = hour * 60 + minute - 2;
  addPill(demo.available ? azDate(demo.alert.date) : 'Bu gün');
  addPill('Simulyasiya rejimi açıqdır', true);
  botSays('👋 Salam! Mən <b>Elyaro</b> enerji botuyam. Binanın sayğacını saat-saat izləyirəm və istehlak normadan artıq olanda dərhal yazıram.\n' +
    'Komandalar: <span class="tg-msg__command">/report</span> günün hesabatı (PDF), <span class="tg-msg__command">/status</span>, <span class="tg-msg__command">/help</span>');
  if (!demo.available) { later(ALERT_DELAY_MS, () => botSays('ℹ️ ' + escapeHtml(demo.reason))); return; }
  later(ALERT_DELAY_MS - TYPING_MS, () => setTyping(true));
  later(ALERT_DELAY_MS, () => { setTyping(false); clock += 2; botSays(alertHtml(demo.alert), { alert: true, keyboard: [['📄 Günün hesabatı (PDF)', '/report'], ['✅ Qəbul etdim', 'ack']] }); });
  prefetchReport(result);
}

export function closeTelegramDemo() {
  const panel = byId('tg-demo');
  if (!panel || panel.hidden) { return; }
  session += 1;
  clearTimers();
  panel.classList.remove('is-open');
  panel.hidden = true;
  if (lastFocused && lastFocused.isConnected) { lastFocused.focus(); }
}

function clearTimers() { timers.forEach(clearTimeout); timers = []; setTyping(false); }
function later(milliseconds, action) {
  const current = session;
  timers.push(setTimeout(() => { if (current === session) { action(); } }, milliseconds));
}

function timeText() {
  const minutes = ((clock % 1440) + 1440) % 1440;
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

function scrollChat() { const chat = byId('tg-chat'); chat.scrollTop = chat.scrollHeight; }

function addPill(text, simulation = false) {
  const pill = document.createElement('div');
  pill.className = 'tg-demo__pill' + (simulation ? ' tg-demo__pill--sim' : '');
  pill.textContent = text;
  byId('tg-chat').appendChild(pill);
}

function setTyping(on) {
  const status = byId('tg-status');
  const existing = byId('tg-typing');
  if (status) { status.textContent = on ? 'yazır…' : 'bot'; status.classList.toggle('is-typing', on); }
  if (on && !existing) {
    const bubble = document.createElement('div');
    bubble.className = 'tg-typing';
    bubble.id = 'tg-typing';
    bubble.setAttribute('aria-label', 'Bot yazır');
    bubble.innerHTML = '<i></i><i></i><i></i>';
    byId('tg-chat').appendChild(bubble);
    scrollChat();
  }
  if (!on && existing) { existing.remove(); }
}

function botSays(html, options = {}) {
  const message = document.createElement('div');
  message.className = 'tg-msg tg-msg--in' + (options.alert ? ' tg-msg--alert' : '');
  message.innerHTML = html + '<span class="tg-msg__meta">' + timeText() + '</span>';
  byId('tg-chat').appendChild(message);
  if (options.keyboard) {
    const keyboard = document.createElement('div');
    keyboard.className = 'tg-keyboard';
    keyboard.innerHTML = options.keyboard.map(([label, action]) => '<button type="button" data-tg-action="' + escapeHtml(action) + '">' + escapeHtml(label) + '</button>').join('');
    byId('tg-chat').appendChild(keyboard);
  }
  scrollChat();
  return message;
}

function userSays(text) {
  clock += 1;
  const message = document.createElement('div');
  message.className = 'tg-msg tg-msg--out';
  message.innerHTML = escapeHtml(text) + '<span class="tg-msg__meta">' + timeText() + '<span class="tg-msg__ticks" aria-label="oxundu">✓✓</span></span>';
  byId('tg-chat').appendChild(message);
  scrollChat();
  respond(text.trim());
}

function reply(action) {
  setTyping(true);
  later(TYPING_MS, () => { setTyping(false); action(); });
}

function respond(text) {
  const command = text.toLowerCase().split(/\s+/)[0].replace(/@\w+$/, '');
  if (command === '/report' || command === 'report') { reply(sendReport); return; }
  if (command === '/status') { reply(() => botSays(statusHtml())); return; }
  if (command === '/help' || command === '/start') { reply(() => botSays(helpHtml())); return; }
  if (text === '✅ Qəbul etdim') {
    reply(() => botSays('Qeyd edildi ✅\nTapşırıq: <b>' + escapeHtml(demo?.alert?.responsible || 'Enerji meneceri') + '</b>.\n' +
      'Tədbirdən sonra sistem 14 günü normal ilə müqayisə edib qənaəti kVt·saat və manatla göstərəcək.\n<span class="tg-msg__muted">(simulyasiya)</span>'));
    return;
  }
  reply(() => botSays('Bu simulyasiyadır. <span class="tg-msg__command">/report</span>, <span class="tg-msg__command">/status</span> və ya <span class="tg-msg__command">/help</span> yazın.'));
}

function onPanelClick(event) {
  if (event.target.closest('[data-tg-close]')) { closeTelegramDemo(); return; }
  const command = event.target.closest('[data-tg-command]');
  if (command) { userSays(command.dataset.tgCommand); return; }
  const action = event.target.closest('[data-tg-action]');
  if (action) {
    action.disabled = true;
    userSays(action.dataset.tgAction === 'ack' ? '✅ Qəbul etdim' : '/report');
  }
}

function alertHtml(alert) {
  const places = (alert.places || []).slice(0, 2).map((place) => '• ' + escapeHtml(place.level_name) + ' · ' + escapeHtml(place.room) + ' ' + escapeHtml(place.room_name) +
    (place.equipment ? ' (' + escapeHtml(place.equipment) + ')' : '') +
    ' — bu gün ≈ <b>+' + formatNumber(place.day_excess_kwh) + ' kVt·saat</b>' +
    (place.typical_day_kwh ? ' (adi gün ≈ ' + formatNumber(place.typical_day_kwh) + ')' : '')).join('\n');
  const conditions = [alert.temperature !== null ? 'çöldə ' + formatNumber(alert.temperature, 1) + ' °C' : '', alert.occupancy !== null ? 'binada ' + formatNumber(alert.occupancy) + ' nəfər' : '']
    .filter(Boolean).join(' · ');
  return '⚠️ <b>Anlıq monitorinq: normadan artıq enerji sərfiyyatı</b>\n' +
    '🕐 ' + azDate(alert.date) + ', ' + escapeHtml(alert.weekday) + ', ' + alert.timestamp.slice(11, 16) + ' · ' + escapeHtml(alert.day_part) + '\n' +
    '⚡ Faktiki <b>' + formatNumber(alert.actual_kwh) + ' kVt·saat</b>, gözlənilən ' + formatNumber(alert.expected_kwh) +
    ' → <b>' + signed(alert.deviation_kwh) + ' kVt·saat (' + signed(alert.deviation_percent) + '%)</b>\n' +
    (conditions ? '🌡 ' + conditions + '\n' : '') +
    (places ? '\n🏢 <b>Harada</b> <span class="tg-msg__muted">(simulyasiya: bir sayğac, səbəbə uyğun avadanlığa bölgü)</span>\n' + places + '\n' : '') +
    '\n🔎 <b>Ehtimal olunan səbəb:</b> ' + escapeHtml(alert.cause_label) + ' — ' + escapeHtml(alert.cause) + '\n' +
    '👤 <b>Kimə müraciət edin:</b> ' + escapeHtml(alert.responsible) + '\n' +
    '🛠 <b>Nə etmək lazımdır:</b> ' + escapeHtml(alert.measure) + '\n' +
    '💸 <b>Bu sürətlə davam etsə:</b> ' + escapeHtml(alert.day_part) + ' ərzində ≈ ' + formatNumber(alert.daily_loss_kwh) + ' kVt·saat ≈ ' + formatNumber(alert.daily_loss_azn) + ' AZN/gün\n\n' +
    '<span class="tg-msg__muted">ℹ️ Bu ehtimaldır, təsdiqlənmiş nasazlıq deyil — yerində yoxlayın. Tapıntı ' + escapeHtml(alert.finding) + ': ' +
    azDate(alert.period.start) + ' – ' + azDate(alert.period.end) + '.</span>';
}

function statusHtml() {
  if (!demo?.available) { return 'Monitor hazırdır, aktiv xəbərdarlıq yoxdur.'; }
  const report = demo.report.summary;
  return '🟢 <b>Monitor işləyir</b> (simulyasiya saatı ' + timeText() + ')\n' +
    'Aktiv xəbərdarlıq: ' + escapeHtml(demo.alert.finding) + ' · ' + escapeHtml(demo.alert.cause_label) + '\n' +
    'Bu gün: faktiki ' + formatNumber(report.actual_kwh) + ' kVt·saat, gözlənilən ' + formatNumber(report.expected_kwh) +
    ' → ' + signed(report.excess_kwh) + ' kVt·saat (' + signed(report.excess_percent, 1) + '%)\n' +
    'Pik: ' + report.peak_hour + ' (' + formatNumber(report.peak_kwh) + ' kVt·saat) · orta temperatur ' + formatNumber(report.mean_temperature, 1) + ' °C';
}

function helpHtml() {
  return '<b>Komandalar</b>\n<span class="tg-msg__command">/report</span> — günün hesabatı (PDF)\n<span class="tg-msg__command">/status</span> — indiki vəziyyət\n' +
    '<span class="tg-msg__command">/help</span> — kömək\n\nXəbərdarlıq özü gəlir: istehlak normadan davamlı artanda (CUSUM) səbəb, yer, məsul şəxs və gündəlik itki ilə.';
}

let prefetched = null;       // { url, size, ready }: PDF xəbərdarlıqla eyni anda arxa planda hazırlanır ki, /report dərhal cavab versin
function reportUrl(result) { return '/api/results/' + result.result_id + '/telegram/report?date=' + encodeURIComponent(demo.report.date); }
function prefetchReport(result) {
  const url = reportUrl(result);
  if (prefetched?.url === url) { return; }
  const entry = { url, size: null, ready: null };
  entry.ready = fetch(url).then((response) => (response.ok ? response.blob() : null)).then((blob) => { entry.size = blob ? blob.size : null; }).catch(() => {});
  prefetched = entry;
}

async function sendReport() {
  const result = getResult();
  if (!result || !demo?.available) { botSays('Hesabat üçün əvvəlcə data analiz olunmalıdır.'); return; }
  const report = demo.report;
  const summary = report.summary;
  const url = reportUrl(result);
  const findings = summary.findings.map((item) => escapeHtml(item.identifier) + ' · ' + escapeHtml(item.cause_label)).join('; ') || 'yoxdur';
  botSays('📊 <b>' + azDate(report.date) + ' gündəlik hesabat</b>\n' +
    'Faktiki ' + formatNumber(summary.actual_kwh) + ' kVt·saat · gözlənilən ' + formatNumber(summary.expected_kwh) + '\n' +
    'Normadan fərq: <b>' + signed(summary.excess_kwh) + ' kVt·saat (' + signed(summary.excess_percent, 1) + '%)</b> ≈ ' + formatNumber(summary.excess_azn) + ' AZN\n' +
    'Aktiv tapıntılar: ' + findings);
  const isPdf = report.format === 'pdf';
  const name = isPdf ? report.file_name : report.file_name.replace(/\.pdf$/, '.html');
  const documentMessage = botSays('<a class="tg-doc" href="' + url + '" target="_blank" rel="noopener">' +
    '<span class="tg-doc__icon" aria-hidden="true">' + (isPdf ? 'PDF' : 'HTML') + '</span>' +
    '<span><span class="tg-doc__name">' + escapeHtml(name) + '</span><span class="tg-doc__size" data-size>hazırlanır…</span></span></a>');
  prefetchReport(result);
  const entry = prefetched;
  await entry.ready;
  const size = documentMessage.querySelector('[data-size]');
  if (size) { size.textContent = entry.size ? formatNumber(entry.size / 1024) + ' KB · açmaq üçün klikləyin' : 'açmaq üçün klikləyin'; }
}
