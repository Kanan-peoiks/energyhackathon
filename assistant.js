/* elyaro AI köməkçi (Plan W1-9, §4.4).
   Əsas: deterministik, kontekstə bağlı cavablar (oflayn, açarsız, public Space-də təhlükəsiz). Rəqəmlər yalnız analiz
   nəticəsindən götürülür. İstəyə bağlı: server lokal noutbukda ANTHROPIC_API_KEY ilə işləyirsə (public deyil),
   başlıqda "Claude (lokal)" seçimi görünür; açar brauzerə heç vaxt gəlmir, xəta olanda oflayn cavab göstərilir.
   Kontekst: aktiv bölmə (elyaro:view), seçilmiş tapıntı, təqvimdə açılan gün (elyaro:day), 3D-də seçilən otaq,
   əsas KPI-lar. Söhbət sessionStorage-da qalır (tab bağlananda silinir). */
import { formatNumber, escapeHtml } from './twin/story.js';

const STORAGE_KEY = 'elyaro-assistant';
const STARTERS = ['Bu bölmədə nə edə bilərəm?', 'İllik artıq enerji xərci neçə manatdır?', 'Daha ətraflı haradan baxa bilərəm?'];
const VIEW_NAMES = {
  upload: 'Data', overview: 'İdarəetmə paneli', building: '3D Model', calendar: 'Təqvim', alerts: 'Canlı xəbərdarlıq',
  results: 'Tapıntılar', charts: 'Analitika', settings: 'Parametrlər', example: 'Nümunə rəqəmsal əkiz',
};
const VIEW_HELP = {
  upload: 'Burada binanın saatlıq istehlak faylını (Excel və ya CSV) yükləyirsiniz: "Fayl seç" və ya faylı sürüşdürüb buraxın. İstəsəniz "+ Başqa data əlavə et" ilə avadanlıq faylı və əl ilə qeydlər (məs. mətbəx çilleri, kW və saat) əlavə edin, sonra "Analiz et". Həddlər və tarif "Ətraflı parametrlər"dədir.',
  overview: 'İdarəetmə paneli bütün nəticənin xülasəsidir: ümumi istehlak, artıq (israf) enerji, illik artıq xərc və CO₂, aylıq faktiki və normal qrafik, səmərəlilik faizi və ən vacib tövsiyə. Tövsiyə kartındakı ox sizi həmin tapıntıya aparır.',
  building: '3D Modeldə binanı sol düymə ilə fırladın, sağ düymə ilə sürüşdürün, təkərlə kursora doğru yaxınlaşdırın, iki kliklə mərtəbəyə fokuslanın. Sağdakı siyahıdan mərtəbə seçin: paneldə enerji payı (simulyasiya) və insan sayı görünür. Cihazın üzərinə gəlin — nömrəsi və adı çıxır.',
  calendar: 'Təqvimdə hər gün bir xanadır. Qırmızı günlər israf dövrünə düşür, xanadakı "+%" normadan artıq hissədir. Günün üzərinə gəlin — qısa məlumat; klikləyin — saatlıq qrafik, səbəb, məbləğ və şübhəli sistemlər açılır.',
  alerts: 'Canlı xəbərdarlıq ilin saatlarını real vaxt kimi oynadır və israf başlayanda siqnalın nə vaxt veriləcəyini göstərir. Buradan xəbərdarlıq sisteminin nə qədər itkinin qarşısını alacağını görürsünüz.',
  results: 'Tapıntılarda hər israf dövrü bir sətirdir: tarixlər, artıq kVt·saat (±95%), ehtimal olunan səbəb, əminlik və baza ssenarisi qənaəti. Sətrə klikləyin — sübut, avadanlıq yoxlaması və tədbir açılır. "İxrac et" ilə saatlıq, günlük və ya həftəlik faylı yükləyin.',
  charts: 'Analitikada günlük faktiki və normal istehlak qrafikləri var. Tapıntıya klikləyin — həmin dövrün saatlıq detalı açılır.',
  settings: 'Parametrlərdə zəif kompüter üçün effektləri (kölgə, parıltı, ağaclar, insanlar, animasiya, bulanıqlıq) ayrıca söndürə və ya hazır profil seçə bilərsiniz. Seçim yadda qalır və 3D binaya dərhal tətbiq olunur.',
  example: 'Bu, nümunə rəqəmsal əkiz ekranıdır (simulyasiya): binanın BMS-i qoşulsa hər otaq, hər cihaz və hər 15 dəqiqə görünür. Mərtəbə seçin, otağa və ya cihaza klikləyin; Tapıntılar tabında hansı cihazın niyə artıq işlədiyi, sübut qrafiki və tövsiyə var.',
};
const VIEW_MORE = {
  upload: 'Analizdən sonra İdarəetmə paneli açılır. Ətraflı: Tapıntılar (hər dövrün sübutu), Təqvim (gün-gün) və 3D Model (harada).',
  overview: 'Ətraflı üçün: Tapıntılar — hər dövrün sübutu və tədbiri; Təqvim — hansı günlər; 3D Model — binanın harasında; Analitika — saatlıq qrafik.',
  building: 'Mərtəbəni seçin və paneldə "Mərtəbələr israf payına görə" bölməsini açın. Səbəb və tədbir üçün Tapıntılar, günlər üçün Təqvim.',
  calendar: 'Günə klikləyin — pəncərədə saatlıq qrafik və tapıntı var. Tapıntının tam sübutu Tapıntılar bölməsindədir; faylı "İxrac et" ilə yükləyə bilərsiniz.',
  alerts: 'Hər tapıntının xəbərdarlıq nəticəsi Tapıntılar cədvəlində, sətri açanda "Xəbərdarlıq sistemi" bölməsindədir.',
  results: 'Sətri açın: sübut, avadanlıq yoxlaması, tədbir və "Qrafikdə göstər" / "3D binada göstər" düymələri var.',
  charts: 'Səbəb və tədbir Tapıntılar bölməsindədir; günlər Təqvimdə.',
  settings: 'Effektlərin 3D-yə təsirini 3D Model bölməsində FPS sayğacında görürsünüz.',
  example: 'Real datanın analizi (İdarəetmə paneli, Tapıntılar, 3D Model) bu nümunədən ayrıdır: nümunə ekranındakı rəqəmlər simulyasiyadır.',
};

let getAppState = () => ({});
let context = { view: 'upload', day: null, room: null };
let history = [];
let memory = { findingId: null };
let llm = { available: false, enabled: false };
let busy = false;

/* ---------- vəziyyət ---------- */
function loadHistory() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.history)) { history = saved.history.slice(-40); memory = saved.memory || memory; llm.enabled = Boolean(saved.llmEnabled); }
  } catch (error) { history = []; }
}
function saveHistory() {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ history: history.slice(-40), memory, llmEnabled: llm.enabled })); } catch (error) { /* keç */ }
}
function result() { return getAppState().result || null; }
function findingsByExcess() { return [...((result() && result().findings) || [])].sort((first, second) => second.excess_kwh - first.excess_kwh); }
function findingById(identifier) { return ((result() && result().findings) || []).find((finding) => finding.identifier === identifier) || null; }
function currentFinding() {
  return findingById(memory.findingId) || findingById(getAppState().selectedFindingId) || (context.day && context.day.findingIds && findingById(context.day.findingIds[0])) || null;
}

/* Testlər və app.js üçün: vəziyyət mənbəyini və konteksti təyin edir. */
export function configureAssistant({ getState, view, day, resetMemory } = {}) {
  if (getState) { getAppState = getState; }
  if (view) { context.view = view; }
  if (day !== undefined) { context.day = day; }
  if (resetMemory) { memory = { findingId: null }; }
}

/* ---------- deterministik cavablar ---------- */
/* Azərbaycan sıra sayı şəkilçisi: 1-ci, 3-cü, 6-cı, 9-cu, 10-cu, 12-ci ... */
export function ordinal(number) {
  const lastDigit = number % 10;
  const suffix = number % 100 === 0 ? 'cü' : number % 10 === 0 ? (number % 100 === 10 || number % 100 === 30 ? 'cu' : number % 100 === 20 || number % 100 === 50 ? 'ci' : number % 100 === 40 || number % 100 === 60 || number % 100 === 90 ? 'cı' : 'ci')
    : ({ 1: 'ci', 2: 'ci', 3: 'cü', 4: 'cü', 5: 'ci', 6: 'cı', 7: 'ci', 8: 'ci', 9: 'cu' })[lastDigit];
  return `${number}-${suffix}`;
}
function normalize(text) { return text.toLocaleLowerCase('az').replace(/[?!.,;:«»"()]/g, ' ').replace(/\s+/g, ' ').trim(); }
const has = (text, pattern) => pattern.test(text);

function needsData() { return 'Hələ analiz yoxdur. Data bölməsində saatlıq istehlak faylını yükləyin və "Analiz et" düyməsini basın — sonra rəqəmlərlə cavab verə bilərəm.'; }
const savingWhen = () => (result()?.summary?.saving_basis === 'data dövrü' ? 'data dövrü üzrə' : 'ildə');
function periodText(summary) { return `${summary.period_start.slice(0, 10)} – ${summary.period_end.slice(0, 10)}`; }

function describeFinding(finding, prefix) {
  memory.findingId = finding.identifier;
  return `${prefix}${finding.identifier} · ${finding.category_label}: ${finding.start_date} – ${finding.end_date}, ${finding.hours_text || finding.day_part || ''}. Artıq ${formatNumber(finding.excess_kwh)} kVt·saat (±${formatNumber(finding.uncertainty_kwh_95 || 0)}), baza ssenarisində ${savingWhen()} ${formatNumber(finding.annual_saving_azn)} AZN qənaət. Səbəbini və ya tədbirini soruşa bilərsiniz.`;
}

export function answerOffline(question) {
  const text = normalize(question);
  const payload = result();
  const summary = payload && payload.summary;
  const view = context.view;

  if (has(text, /^(salam|hello|hi|sağ ol|təşəkkür)/)) {
    return has(text, /sağ ol|təşəkkür/) ? 'Buyurun! Başqa sualınız olsa, yazın.' : `Salam! ${VIEW_NAMES[view] || ''} bölməsindəsiniz. Aşağıdakı suallardan birini seçin və ya öz sualınızı yazın.`;
  }
  if (has(text, /nə edə bilərəm|bu bölmə|burada nə|necə istifadə|bu ekran|bu səhifə/)) {
    return `${VIEW_NAMES[view] || 'Bu bölmə'}: ${VIEW_HELP[view] || VIEW_HELP.overview}`;
  }
  if (has(text, /ətraflı|haradan bax|harada bax|harada gör|haradan gör|daha çox məlumat/)) {
    const finding = memory.findingId && findingById(memory.findingId);
    const extra = finding ? ` ${finding.identifier} üçün: Tapıntılar bölməsində həmin sətri açın (sübut və yoxlama siyahısı), Təqvimdə ${finding.start_date} tarixinə baxın.` : '';
    return (VIEW_MORE[view] || VIEW_MORE.overview) + extra;
  }
  if (!payload) { return needsData(); }

  if (has(text, /manat|azn|xərc|pul|qənaət|nə qədər itir/)) {
    const days = (Date.parse(summary.period_end) - Date.parse(summary.period_start)) / 86400000 + 1;
    const span = days >= 360 ? '' : ` Diqqət: data cəmi ${Math.round(days)} gündür, ona görə bu rəqəm illik deyil, həmin dövr üçündür.`;
    return `${periodText(summary)} dövründə artıq (israf) istehlak ${formatNumber(summary.total_excess_kwh)} kVt·saat, yəni ${formatNumber(summary.total_excess_azn)} AZN-dir (tarif ${formatNumber(summary.tariff_azn_per_kwh, 3)} AZN/kVt·saat, ümumi istehlakın ${formatNumber(summary.excess_share_of_consumption * 100, 1)}%-i). Baza ssenarisində ${savingWhen()} təxminən ${formatNumber(summary.annual_saving_azn)} AZN qənaət əldə edilə bilər (effektivlik və təkrarlanma fərziyyələri ilə; bu, artıq istehlakın dəyərindən ayrı rəqəmdir); canlı xəbərdarlıq ${formatNumber(summary.alert_preventable_azn)} AZN-in qarşısını alardı.${span}`;
  }
  if (has(text, /co2|co₂|karbon|emissiya|iqlim/)) {
    return `İsrafın CO₂ izi ${formatNumber(summary.total_excess_co2_tonnes, 1)} t-dur (${summary.co2_kg_per_kwh} kq/kVt·saat, mənbə: ${summary.co2_source || 'nəticədə göstərilib'}). Baza ssenarisində ${savingWhen()} ${formatNumber(summary.annual_saving_co2_tonnes, 1)} t CO₂ azala bilər.`;
  }
  if (has(text, /neçə tapıntı|neçə dövr|neçə problem|tapıntı sayı/)) {
    const findings = findingsByExcess();
    return `${findings.length} israf dövrü tapılıb${summary.high_confidence_findings !== undefined ? `, ${summary.high_confidence_findings}-i yüksək əminliklə` : ''}. Ən böyüyü: ${findings[0] ? findings[0].identifier + ' · ' + findings[0].category_label : '—'}.`;
  }
  if (has(text, /(ikinci|növbəti|digər|sonrakı|başqa) (tapıntı|dövr|problem)?|bəs (ikincisi|o biri|digəri)/)) {
    const findings = findingsByExcess();
    const index = findings.findIndex((finding) => finding.identifier === memory.findingId);
    const next = findings[index + 1];
    return next ? describeFinding(next, `${ordinal(index + 2)} ən böyük: `) : 'Başqa tapıntı yoxdur — hamısını sadaladım.';
  }
  if (has(text, /ən (böyük|çox|vacib|pis)|əsas problem|ən böyük israf|harada israf/)) {
    if (has(text, /mərtəbə/)) { return floorAnswer(); }
    const top = findingsByExcess()[0];
    return top ? describeFinding(top, 'Ən böyük israf dövrü: ') : 'Bu analizdə israf dövrü tapılmayıb.';
  }
  if (has(text, /mərtəbə|otaq/)) { return floorAnswer(); }
  if (has(text, /bu gün|həmin gün|o gün|seçilmiş gün|seçdiyim gün/)) { return dayAnswer(); }
  if (has(text, /niyə|səbəb|nədən|nə üçün/)) {
    const finding = currentFinding();
    if (!finding) { return 'Hansı tapıntını nəzərdə tutursunuz? Əvvəl "Ən böyük israf hansıdır?" soruşun və ya Tapıntılar cədvəlində sətri seçin.'; }
    memory.findingId = finding.identifier;
    return `${finding.identifier} üçün ehtimal olunan səbəb (fərziyyə — ümumi sayğac avadanlığı təsdiqləmir, yerində yoxlanılmalıdır): ${finding.cause}`;
  }
  if (has(text, /nə etmək|nə edək|tədbir|necə azalt|qarşısını|həll|düzəlt/)) {
    const finding = currentFinding() || findingsByExcess()[0];
    if (!finding) { return 'Bu analizdə tədbir tələb edən israf dövrü yoxdur.'; }
    memory.findingId = finding.identifier;
    return `${finding.identifier} üçün tədbir: ${finding.measure} Qənaət (baza ssenarisi): ${savingWhen()} ${formatNumber(finding.annual_saving_kwh)} kVt·saat / ${formatNumber(finding.annual_saving_azn)} AZN (effektivlik fərziyyəsi ${Math.round((finding.prevention_efficacy || 0) * 100)}%).`;
  }
  if (has(text, /yay|kondisioner|soyutma|isti hava/)) {
    return 'Yayda kondisionerin işləməsi israf sayılmır: "normal" istehlak eyni temperaturlu adi günlərdən hesablanır və soyutmanı artıq daxil edir. İsraf yalnız ondan ARTIQ olan hissədir.';
  }
  if (has(text, /dəqiq|etibar|model|cv|nmbe|səhv/)) {
    const quality = summary.model_quality;
    if (!quality || !quality.clean_hours) { return 'Model dəqiqliyi bu nəticədə qiymətləndirilməyib.'; }
    return `Normal istehlak modeli təmiz saatlarda CV(RMSE) ${formatNumber(quality.clean_hours.cv_rmse_pct, 1)}%, NMBE ${formatNumber(quality.clean_hours.nmbe_pct, 1)}% xəta verir (ASHRAE Guideline 14 həddi: ≤30% və ±10%) — ${quality.passes ? 'tələbi ödəyir' : 'tələbi ödəmir'}. Yoxlama bütöv həftələrlə kross-validasiya ilə aparılıb; WAPE ${formatNumber(quality.clean_hours.wape_pct, 1)}%. Recall, precision, gecikmə və yalançı xəbərdarlıq "Dəqiqlik" bölməsində ayrıca göstərilir.`;
  }
  return `Bunu dəqiq başa düşmədim. Soruşa bilərsiniz: bu bölmədə nə etmək olar, illik artıq xərc, ən böyük israf və onun səbəbi/tədbiri, hansı mərtəbə, seçdiyiniz gün, CO₂, model dəqiqliyi.`;
}

function floorAnswer() {
  const allocation = result() && result().allocation;
  if (!allocation || !Array.isArray(allocation.floors)) { return 'Mərtəbə payı bu nəticədə yoxdur. Binada bir ümumi sayğac var — mərtəbələr ayrıca ölçülmür.'; }
  const sorted = allocation.floors.slice().sort((first, second) => second.excess_kwh - first.excess_kwh);
  const top = sorted.filter((floor) => floor.rank === sorted[0].rank);
  const names = top.map((floor) => floor.level).join(', ');
  return `Ən çox israf payı ${top.length > 1 ? `${names} mərtəbələrindədir (hər biri` : `${ordinal(top[0].level)} mərtəbədədir (`} ${formatNumber(sorted[0].excess_kwh)} kVt·saat). Diqqət — ${allocation.label || 'simulyasiya'}: ${allocation.note} 3D Modeldə mərtəbəni seçin, paneldə tam siyahı var.`;
}

function dayAnswer() {
  const day = context.day;
  if (!day) { return 'Əvvəl Təqvimdə bir günə klikləyin — sonra həmin gün haqqında soruşun.'; }
  const finding = day.findingIds && findingById(day.findingIds[0]);
  if (finding) { memory.findingId = finding.identifier; }
  const status = day.status === 'excess' ? `israf payı ${formatNumber(day.excess)} kVt·saat (${formatNumber(day.excessAzn)} AZN)` : day.status === 'watch' ? 'normadan bir az yuxarı, amma tapıntı yoxdur' : 'normal gün';
  return `${day.date}: faktiki ${formatNumber(day.actual)}, normal ${formatNumber(day.normal)} kVt·saat — ${status}.${finding ? ` Aid olduğu tapıntı: ${finding.identifier} · ${finding.category_label}. Səbəbini soruşa bilərsiniz.` : ''}${day.event ? ' Bu gün ehtimal olunan tədbir günüdür (insan sayı çox) — qanuni əlavə istehlak ola bilər.' : ''}`;
}

/* ---------- Claude (lokal, istəyə bağlı) ---------- */
function compactContext() {
  const payload = result();
  const summary = payload ? payload.summary : null;
  return {
    view: context.view, view_name: VIEW_NAMES[context.view] || context.view,
    summary: summary ? {
      period: periodText(summary), total_consumption_kwh: Math.round(summary.total_consumption_kwh), total_excess_kwh: Math.round(summary.total_excess_kwh),
      total_excess_azn: Math.round(summary.total_excess_azn), tariff_azn_per_kwh: summary.tariff_azn_per_kwh, annual_saving_azn: Math.round(summary.annual_saving_azn),
      alert_preventable_azn: Math.round(summary.alert_preventable_azn), total_excess_co2_tonnes: summary.total_excess_co2_tonnes,
    } : null,
    findings: findingsByExcess().slice(0, 6).map((finding) => ({ id: finding.identifier, category: finding.category_label, start: finding.start_date, end: finding.end_date,
      hours: finding.hours_text, excess_kwh: Math.round(finding.excess_kwh), annual_saving_azn: Math.round(finding.annual_saving_azn), cause_hypothesis: finding.cause, measure: finding.measure })),
    selected_finding: memory.findingId || getAppState().selectedFindingId || null,
    selected_day: context.day,
    selected_room: context.room,
    floors_simulated: payload && payload.allocation && Array.isArray(payload.allocation.floors)
      ? { note: payload.allocation.note, label: payload.allocation.label, top: payload.allocation.floors.slice().sort((first, second) => second.excess_kwh - first.excess_kwh).slice(0, 4).map((floor) => ({ level: floor.level, excess_kwh: Math.round(floor.excess_kwh), rank: floor.rank })) }
      : null,
  };
}

async function answerWithClaude(question) {
  const response = await fetch('/api/assistant/ask', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, context: compactContext(), history: history.slice(-10).map((item) => ({ role: item.role, text: item.text })) }),
  });
  if (!response.ok) { throw new Error('claude unavailable'); }
  const data = await response.json();
  return data.answer;
}

/* ---------- UI ---------- */
function render() {
  const list = document.getElementById('assistant-messages');
  if (!history.length) {
    list.innerHTML = `<li class="el-assistant__msg is-assistant"><p>Salam! Mən elyaro köməkçisiyəm. Hazırda <b>${escapeHtml(VIEW_NAMES[context.view] || '')}</b> bölməsindəsiniz. Sual seçin və ya yazın.</p></li>`;
  } else {
    list.innerHTML = history.map((item) => `<li class="el-assistant__msg is-${item.role}"><p>${escapeHtml(item.text)}</p>${item.role === 'assistant' ? `<small>${item.source === 'claude' ? 'Claude (lokal)' : 'oflayn cavab · analiz nəticəsindən'}${item.note ? ' · ' + escapeHtml(item.note) : ''}</small>` : ''}</li>`).join('');
  }
  list.scrollTop = list.scrollHeight;
  document.getElementById('assistant-context').textContent = `Kontekst: ${VIEW_NAMES[context.view] || context.view}${context.day ? ' · ' + context.day.date : ''}${memory.findingId ? ' · ' + memory.findingId : ''}`;
  const toggle = document.getElementById('assistant-llm');
  toggle.hidden = !llm.available;
  toggle.setAttribute('aria-pressed', String(llm.enabled));
  toggle.textContent = llm.enabled ? 'Claude (lokal): açıq' : 'Claude (lokal): bağlı';
}

async function ask(question) {
  const trimmed = question.trim();
  if (!trimmed || busy) { return; }
  busy = true;
  history.push({ role: 'user', text: trimmed });
  render();
  let entry = { role: 'assistant', text: answerOffline(trimmed), source: 'offline' };
  if (llm.available && llm.enabled) {
    const list = document.getElementById('assistant-messages');
    list.insertAdjacentHTML('beforeend', '<li class="el-assistant__msg is-assistant is-typing"><p>…</p></li>');
    try { entry = { role: 'assistant', text: await answerWithClaude(trimmed), source: 'claude' }; } catch (error) { entry.note = 'Claude cavab vermədi'; }
  }
  history.push(entry);
  saveHistory();
  busy = false;
  render();
}

function setOpen(open) {
  const panel = document.getElementById('assistant-panel');
  const button = document.getElementById('assistant-fab');
  button.setAttribute('aria-expanded', String(open));
  if (open) {
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('is-open'));
    render();
    setTimeout(() => document.getElementById('assistant-input').focus(), 50);
  } else {
    panel.classList.remove('is-open');
    const reduced = document.documentElement.classList.contains('motion-off');
    setTimeout(() => { if (!panel.classList.contains('is-open')) { panel.hidden = true; } }, reduced ? 0 : 460);
    button.focus();
  }
}

export function initAssistant(options = {}) {
  getAppState = options.getState || getAppState;
  loadHistory();
  const panel = document.getElementById('assistant-panel');
  document.getElementById('assistant-fab').addEventListener('click', () => setOpen(panel.hidden));
  document.getElementById('assistant-close').addEventListener('click', () => setOpen(false));
  document.getElementById('assistant-clear').addEventListener('click', () => { history = []; memory = { findingId: null }; saveHistory(); render(); });
  document.getElementById('assistant-starters').innerHTML = STARTERS.map((text) => `<button type="button" class="el-assistant__starter">${escapeHtml(text)}</button>`).join('');
  document.getElementById('assistant-starters').addEventListener('click', (event) => { const button = event.target.closest('button'); if (button) { ask(button.textContent); } });
  document.getElementById('assistant-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = document.getElementById('assistant-input');
    const value = input.value; input.value = '';
    ask(value);
  });
  document.getElementById('assistant-llm').addEventListener('click', () => { llm.enabled = !llm.enabled; saveHistory(); render(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !panel.hidden && !document.querySelector('.day-modal:not([hidden])')) { setOpen(false); } });
  document.addEventListener('elyaro:view', (event) => { context.view = event.detail.view; if (!panel.hidden) { render(); } });
  document.addEventListener('elyaro:day', (event) => { context.day = event.detail; });
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'theta-room-selected') { context.room = { name: event.data.roomName, findingIds: event.data.findingIds || [] }; if (event.data.findingIds && event.data.findingIds[0]) { memory.findingId = event.data.findingIds[0]; } }
  });
  fetch('/api/assistant/status').then((response) => (response.ok ? response.json() : { llm_available: false })).then((status) => {
    llm.available = Boolean(status.llm_available);
    if (!llm.available) { llm.enabled = false; }
    if (!panel.hidden) { render(); }
  }).catch(() => { llm.available = false; });
}
