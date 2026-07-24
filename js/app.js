const CATEGORIES = [
  '仕入れ', '広告宣伝費', '交通費', '通信費',
  'ツール・サブスク', '接待交際費', '消耗品費', 'その他'
];

const PAYMENT_METHODS = ['カード', '現金', '振込', 'その他'];

const CATEGORY_COLORS = {
  '仕入れ': '#1a2d5a',
  '広告宣伝費': '#c8a96e',
  '交通費': '#5b7fb5',
  '通信費': '#7fa66e',
  'ツール・サブスク': '#a66e9e',
  '接待交際費': '#c96b4f',
  '消耗品費': '#6ea6a3',
  'その他': '#999999'
};

let expenses = [];

function fmtYen(n) {
  return '¥' + Number(n).toLocaleString('ja-JP');
}

function todayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

async function apiRequest(action, payload) {
  if (action === 'list') {
    const url = `${CONFIG.GAS_URL}?token=${encodeURIComponent(CONFIG.ACCESS_TOKEN)}`;
    const res = await fetch(url);
    return res.json();
  }
  const res = await fetch(CONFIG.GAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token: CONFIG.ACCESS_TOKEN, ...payload })
  });
  return res.json();
}

async function loadExpenses() {
  setStatus('読み込み中...');
  try {
    const data = await apiRequest('list');
    if (data.error) throw new Error(data.error);
    expenses = data.expenses || [];
    expenses.sort((a, b) => (b['日付'] || '').localeCompare(a['日付'] || ''));
    renderList();
    renderSummary();
    setStatus('');
  } catch (err) {
    setStatus('読み込みエラー: ' + err.message, true);
  }
}

function setStatus(msg, isError) {
  const el = document.getElementById('status');
  el.textContent = msg;
  el.className = isError ? 'status error' : 'status';
}

function populateSelects() {
  const catSelect = document.getElementById('category');
  const filterCat = document.getElementById('filterCategory');
  CATEGORIES.forEach(c => {
    catSelect.appendChild(new Option(c, c));
    filterCat.appendChild(new Option(c, c));
  });
  const paySelect = document.getElementById('paymentMethod');
  PAYMENT_METHODS.forEach(p => paySelect.appendChild(new Option(p, p)));
}

function currentMonthKey() {
  return todayStr().slice(0, 7);
}

function renderList() {
  const monthFilter = document.getElementById('filterMonth').value;
  const catFilter = document.getElementById('filterCategory').value;

  const filtered = expenses.filter(e => {
    if (monthFilter && !(e['日付'] || '').startsWith(monthFilter)) return false;
    if (catFilter && e['カテゴリ'] !== catFilter) return false;
    return true;
  });

  const tbody = document.getElementById('listBody');
  tbody.innerHTML = '';
  let total = 0;

  filtered.forEach(e => {
    total += Number(e['金額']) || 0;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${e['日付'] || ''}</td>
      <td><span class="tag" style="background:${CATEGORY_COLORS[e['カテゴリ']] || '#999'}">${e['カテゴリ'] || ''}</span></td>
      <td class="amount">${fmtYen(e['金額'] || 0)}</td>
      <td>${escapeHtml(e['内容'] || '')}</td>
      <td>${e['支払方法'] || ''}</td>
      <td>${escapeHtml(e['備考'] || '')}</td>
      <td>${e['レシートURL'] ? `<a class="receipt-link" href="${e['レシートURL']}" target="_blank" rel="noopener noreferrer">🧾</a>` : ''}</td>
      <td><button class="btn-delete" data-id="${e['ID']}">削除</button></td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById('listTotal').textContent = fmtYen(total);
  document.getElementById('listCount').textContent = filtered.length;

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteExpense(btn.dataset.id));
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function renderSummary() {
  const monthKey = document.getElementById('summaryMonth').value || currentMonthKey();
  const monthExpenses = expenses.filter(e => (e['日付'] || '').startsWith(monthKey));

  const totalsByCategory = {};
  CATEGORIES.forEach(c => totalsByCategory[c] = 0);
  let monthTotal = 0;
  monthExpenses.forEach(e => {
    const cat = e['カテゴリ'] || 'その他';
    totalsByCategory[cat] = (totalsByCategory[cat] || 0) + (Number(e['金額']) || 0);
    monthTotal += Number(e['金額']) || 0;
  });

  document.getElementById('summaryMonthTotal').textContent = fmtYen(monthTotal);
  document.getElementById('summaryMonthCount').textContent = monthExpenses.length;

  const maxVal = Math.max(1, ...Object.values(totalsByCategory));
  const barsEl = document.getElementById('categoryBars');
  barsEl.innerHTML = '';
  CATEGORIES.forEach(cat => {
    const val = totalsByCategory[cat];
    const pct = Math.round((val / maxVal) * 100);
    const row = document.createElement('div');
    row.className = 'bar-row';
    row.innerHTML = `
      <div class="bar-label">${cat}</div>
      <div class="bar-track">
        <div class="bar-fill" style="width:${pct}%; background:${CATEGORY_COLORS[cat]}"></div>
      </div>
      <div class="bar-value">${fmtYen(val)}</div>
    `;
    barsEl.appendChild(row);
  });
}

function compressImageToBase64(file, maxWidth, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxWidth) {
          h = Math.round(h * (maxWidth / w));
          w = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl.split(',')[1]);
      };
      img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました'));
    reader.readAsDataURL(file);
  });
}

function initReceiptPreview() {
  document.getElementById('receiptFile').addEventListener('change', (evt) => {
    const file = evt.target.files[0];
    const preview = document.getElementById('receiptPreview');
    if (!file) {
      preview.style.display = 'none';
      return;
    }
    preview.src = URL.createObjectURL(file);
    preview.style.display = 'block';
  });
}

async function addExpense(evt) {
  evt.preventDefault();
  const payload = {
    date: document.getElementById('date').value,
    category: document.getElementById('category').value,
    amount: document.getElementById('amount').value,
    memo: document.getElementById('memo').value,
    paymentMethod: document.getElementById('paymentMethod').value,
    note: document.getElementById('note').value
  };
  if (!payload.date || !payload.category || !payload.amount) {
    setStatus('日付・カテゴリ・金額は必須です', true);
    return;
  }

  const receiptFile = document.getElementById('receiptFile').files[0];
  if (receiptFile) {
    setStatus('画像を処理中...');
    try {
      payload.receiptImage = await compressImageToBase64(receiptFile, 1600, 0.8);
      payload.receiptMimeType = 'image/jpeg';
    } catch (err) {
      setStatus('画像処理エラー: ' + err.message, true);
      return;
    }
  }

  setStatus('登録中...');
  try {
    const res = await apiRequest('add', payload);
    if (res.error) throw new Error(res.error);
    document.getElementById('expenseForm').reset();
    document.getElementById('date').value = todayStr();
    document.getElementById('receiptPreview').style.display = 'none';
    await loadExpenses();
    setStatus('登録しました');
  } catch (err) {
    setStatus('登録エラー: ' + err.message, true);
  }
}

async function deleteExpense(id) {
  if (!confirm('この経費を削除しますか？')) return;
  setStatus('削除中...');
  try {
    const res = await apiRequest('delete', { id });
    if (res.error) throw new Error(res.error);
    await loadExpenses();
    setStatus('削除しました');
  } catch (err) {
    setStatus('削除エラー: ' + err.message, true);
  }
}

function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });
}

function init() {
  populateSelects();
  initTabs();
  initReceiptPreview();
  document.getElementById('date').value = todayStr();
  document.getElementById('summaryMonth').value = currentMonthKey();
  document.getElementById('filterMonth').value = currentMonthKey();

  document.getElementById('expenseForm').addEventListener('submit', addExpense);
  document.getElementById('filterMonth').addEventListener('change', renderList);
  document.getElementById('filterCategory').addEventListener('change', renderList);
  document.getElementById('summaryMonth').addEventListener('change', renderSummary);
  document.getElementById('refreshBtn').addEventListener('click', loadExpenses);

  if (CONFIG.GAS_URL.includes('XXXX')) {
    setStatus('js/config.js に GAS_URL と ACCESS_TOKEN を設定してください', true);
    return;
  }
  loadExpenses();
}

document.addEventListener('DOMContentLoaded', init);
