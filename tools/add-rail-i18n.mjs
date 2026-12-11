// One-off helper: add the shell / navigation-rail i18n keys to every locale.
// Run from the extension root: node tools/add-rail-i18n.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const en = {
  navGroupOther: 'Other',
  railSideLabel: 'Navigation rail position',
  railSideHint: 'Applies to the hub navigation rail in a wide window.',
  railSideLeft: 'Left',
  railSideRight: 'Right',
  railShowLabels: 'Show the names under the icons',
};

const zhCN = {
  navGroupOther: '其他',
  railSideLabel: '导航条位置',
  railSideHint: '仅作用于统一界面在宽窗口下的导航条。',
  railSideLeft: '左侧',
  railSideRight: '右侧',
  railShowLabels: '显示图标下方的文字',
};

const zhTW = {
  navGroupOther: '其他',
  railSideLabel: '導覽列位置',
  railSideHint: '僅作用於統一介面在寬視窗下的導覽列。',
  railSideLeft: '左側',
  railSideRight: '右側',
  railShowLabels: '顯示圖示下方的文字',
};

const de = {
  navGroupOther: 'Sonstiges',
  railSideLabel: 'Position der Navigationsleiste',
  railSideHint: 'Gilt für die Navigationsleiste der einheitlichen Oberfläche in einem breiten Fenster.',
  railSideLeft: 'Links',
  railSideRight: 'Rechts',
  railShowLabels: 'Namen unter den Symbolen anzeigen',
};

const es = {
  navGroupOther: 'Otros',
  railSideLabel: 'Posición de la barra de navegación',
  railSideHint: 'Se aplica a la barra de navegación de la interfaz unificada en ventanas anchas.',
  railSideLeft: 'Izquierda',
  railSideRight: 'Derecha',
  railShowLabels: 'Mostrar los nombres bajo los iconos',
};

const fr = {
  navGroupOther: 'Autres',
  railSideLabel: 'Position de la barre de navigation',
  railSideHint: 'S\'applique à la barre de navigation de l\'interface unifiée dans une fenêtre large.',
  railSideLeft: 'Gauche',
  railSideRight: 'Droite',
  railShowLabels: 'Afficher les noms sous les icônes',
};

const id = {
  navGroupOther: 'Lainnya',
  railSideLabel: 'Posisi bilah navigasi',
  railSideHint: 'Berlaku untuk bilah navigasi antarmuka terpadu pada jendela lebar.',
  railSideLeft: 'Kiri',
  railSideRight: 'Kanan',
  railShowLabels: 'Tampilkan nama di bawah ikon',
};

const ja = {
  navGroupOther: 'その他',
  railSideLabel: 'ナビゲーションバーの位置',
  railSideHint: '横長のウィンドウで統合画面のナビゲーションバーに適用されます。',
  railSideLeft: '左',
  railSideRight: '右',
  railShowLabels: 'アイコンの下に名前を表示',
};

const ko = {
  navGroupOther: '기타',
  railSideLabel: '탐색 막대 위치',
  railSideHint: '넓은 창에서 통합 인터페이스의 탐색 막대에 적용됩니다.',
  railSideLeft: '왼쪽',
  railSideRight: '오른쪽',
  railShowLabels: '아이콘 아래 이름 표시',
};

const ptBR = {
  navGroupOther: 'Outros',
  railSideLabel: 'Posição da barra de navegação',
  railSideHint: 'Aplica-se à barra de navegação da interface unificada em janelas largas.',
  railSideLeft: 'Esquerda',
  railSideRight: 'Direita',
  railShowLabels: 'Mostrar os nomes sob os ícones',
};

const ptPT = {
  navGroupOther: 'Outros',
  railSideLabel: 'Posição da barra de navegação',
  railSideHint: 'Aplica-se à barra de navegação da interface unificada em janelas largas.',
  railSideLeft: 'Esquerda',
  railSideRight: 'Direita',
  railShowLabels: 'Mostrar os nomes sob os ícones',
};

const ru = {
  navGroupOther: 'Другое',
  railSideLabel: 'Положение панели навигации',
  railSideHint: 'Действует для панели навигации единого интерфейса в широком окне.',
  railSideLeft: 'Слева',
  railSideRight: 'Справа',
  railShowLabels: 'Показывать названия под значками',
};

const th = {
  navGroupOther: 'อื่น ๆ',
  railSideLabel: 'ตำแหน่งแถบนำทาง',
  railSideHint: 'มีผลกับแถบนำทางของหน้าจอรวมเมื่อหน้าต่างกว้าง',
  railSideLeft: 'ซ้าย',
  railSideRight: 'ขวา',
  railShowLabels: 'แสดงชื่อใต้ไอคอน',
};

const tr = {
  navGroupOther: 'Diğer',
  railSideLabel: 'Gezinme çubuğu konumu',
  railSideHint: 'Geniş pencerede birleşik arayüzün gezinme çubuğu için geçerlidir.',
  railSideLeft: 'Sol',
  railSideRight: 'Sağ',
  railShowLabels: 'Simgelerin altında adları göster',
};

const vi = {
  navGroupOther: 'Khác',
  railSideLabel: 'Vị trí thanh điều hướng',
  railSideHint: 'Áp dụng cho thanh điều hướng của giao diện hợp nhất khi cửa sổ rộng.',
  railSideLeft: 'Bên trái',
  railSideRight: 'Bên phải',
  railShowLabels: 'Hiện tên dưới biểu tượng',
};

const TABLES = {
  en, zh_CN: zhCN, zh_TW: zhTW, de, es, fr, id, ja, ko,
  pt_BR: ptBR, pt_PT: ptPT, ru, th, tr, vi
};

let changed = 0;
for (const locale of readdirSync('_locales')) {
  const path = join('_locales', locale, 'messages.json');
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const table = TABLES[locale] || en;
  let touched = false;
  for (const [key, message] of Object.entries(table)) {
    if (!data[key]?.message) {
      data[key] = { message };
      touched = true;
    }
  }
  if (touched) {
    writeFileSync(path, JSON.stringify(data, null, 4) + '\n');
    changed++;
    console.log(`updated ${locale}`);
  }
}
console.log(`done (${changed} locales changed)`);
