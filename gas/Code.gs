/**
 * LEAGUE/Sumai+ 経費管理アプリ バックエンド (Google Apps Script)
 *
 * セットアップ手順:
 * 1. Google スプレッドシートを新規作成する（シート名は何でもよい）
 * 2. 拡張機能 > Apps Script を開く
 * 3. このファイルの内容を全てコピーしてエディタに貼り付ける
 * 4. 左メニューの歯車アイコン（プロジェクトの設定）> スクリプト プロパティ で
 *    プロパティ名: ACCESS_TOKEN / 値: 任意の英数字（自分だけが知る合言葉）を追加
 * 5. 「デプロイ」>「新しいデプロイ」>種類「ウェブアプリ」
 *    - 実行するユーザー: 自分
 *    - アクセスできるユーザー: 全員
 *    - デプロイしてURL（.../exec で終わるURL）を取得
 * 6. 取得したURLと手順4のACCESS_TOKENを js/config.js に設定する
 *
 * レシート画像はGoogleドライブの「経費レシート」フォルダに保存される
 * （初回のレシートアップロード時に自動作成、DriveAppの権限承認が必要）
 */

const SHEET_NAME = 'expenses';
const SPREADSHEET_ID = '13FpZUdZ6sc4o6LGMKxlvXG1OPKZI5z4P4PIThRx4v04';
const RECEIPT_FOLDER_NAME = '経費レシート';
const HEADERS = ['ID', '日付', 'カテゴリ', '金額', '内容', '支払方法', '備考', '登録日時', 'レシートURL'];

function doGet(e) {
  try {
    if (!checkToken(e.parameter.token)) {
      return jsonOutput({ error: 'unauthorized' });
    }
    const sheet = getSheet();
    const data = sheet.getDataRange().getValues();
    const tz = Session.getScriptTimeZone();
    const rows = data.slice(1)
      .filter(row => row[0]) // IDが空の行は除外
      .map(row => {
        const obj = {};
        HEADERS.forEach((h, i) => {
          const v = row[i];
          if (Object.prototype.toString.call(v) === '[object Date]') {
            obj[h] = h === '日付'
              ? Utilities.formatDate(v, tz, 'yyyy-MM-dd')
              : Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm:ss');
          } else {
            obj[h] = v;
          }
        });
        return obj;
      });
    return jsonOutput({ expenses: rows });
  } catch (err) {
    return jsonOutput({ error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (!checkToken(body.token)) {
      return jsonOutput({ error: 'unauthorized' });
    }
    const sheet = getSheet();

    if (body.action === 'add') {
      const id = Utilities.getUuid();
      let receiptUrl = '';
      if (body.receiptImage) {
        receiptUrl = saveReceiptImage(body.receiptImage, body.receiptMimeType, id);
      }
      sheet.appendRow([
        id,
        body.date || '',
        body.category || '',
        Number(body.amount) || 0,
        body.memo || '',
        body.paymentMethod || '',
        body.note || '',
        new Date(),
        receiptUrl
      ]);
      return jsonOutput({ success: true, id: id, receiptUrl: receiptUrl });
    }

    if (body.action === 'delete') {
      const data = sheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (data[i][0] === body.id) {
          sheet.deleteRow(i + 1);
          break;
        }
      }
      return jsonOutput({ success: true });
    }

    return jsonOutput({ error: 'unknown action' });
  } catch (err) {
    return jsonOutput({ error: String(err) });
  }
}

function saveReceiptImage(base64Data, mimeType, id) {
  const folder = getReceiptFolder();
  const bytes = Utilities.base64Decode(base64Data);
  const ext = (mimeType || 'image/jpeg').split('/')[1] || 'jpg';
  const blob = Utilities.newBlob(bytes, mimeType || 'image/jpeg', 'receipt_' + id + '.' + ext);
  const file = folder.createFile(blob);
  return file.getUrl();
}

function getReceiptFolder() {
  const folders = DriveApp.getFoldersByName(RECEIPT_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(RECEIPT_FOLDER_NAME);
}

function checkToken(token) {
  const secret = PropertiesService.getScriptProperties().getProperty('ACCESS_TOKEN');
  return !!token && !!secret && token === secret;
}

function getSheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
  } else {
    const lastCol = sheet.getLastColumn();
    const currentHeaders = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
    if (currentHeaders.length < HEADERS.length) {
      sheet.getRange(1, currentHeaders.length + 1, 1, HEADERS.length - currentHeaders.length)
        .setValues([HEADERS.slice(currentHeaders.length)]);
    }
  }
  return sheet;
}

function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
