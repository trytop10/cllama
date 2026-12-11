// Help copy — Indonesian (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>Wawasan mendalam menyerahkan halaman yang sedang dibuka ke sebuah «resep» dan menyimpan hasilnya sebagai kartu. Resep hanya prompt yang sudah ditulis: «ringkas ini», «sebenarnya penulisnya mau apa», «daftar semua angka di teks».</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Tombol resep di atas, hasil sebelumnya di bawah. Di jendela sempit bilah pindah ke bawah.')}

      <h3>Cara menjalankan wawasan</h3>
      <ol>
        <li>Buka halaman yang ingin dilihat di peramban — cllama membaca <strong>tab yang aktif</strong>.</li>
        <li>Klik ikon bintang di bilah navigasi untuk membuka «Wawasan mendalam».</li>
        <li>Klik tombol resep di atas dan tunggu hasilnya muncul di bawah.</li>
      </ol>
      <p>Tombol itu berasal dari «Resep Wawasan». Klik tiga garis di kiri atas: menunya berisi «Resep Wawasan» dan «Jangkar Konten», di sana kamu bisa menambah resep dan mengubah prompt. Simpan, kembali ke tampilan wawasan, dan tombolnya sudah berganti. Kalau hanya ingin satu paragraf, pilih teksnya, klik kanan → <strong>Deep Insight</strong> → pilih resep; yang dikirim adalah pilihanmu.</p>

      <h3>Resep Wawasan</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'Satu resep satu tombol. Di kanan kartu ada edit, bagikan, hapus.')}
      <ul>
        <li>«Tambah» meminta nama dan prompt. «Impor» menerima tautan dari halaman berbagi di situs.</li>
        <li>Resep bawaan bisa diubah tetapi tidak bisa dibagikan. Nama punya batas panjang, sekitar 50 huruf.</li>
        <li>Prompt bisa memakai <code>\${doc.title}</code>, <code>\${doc.url}</code>, dan <code>\${doc.content}</code>. Tanpa variabel itu, judul dan teks halaman ditambahkan di belakang.</li>
        <li>Kalau resep terikat ke model gambar, prompt-nya menjadi perintah menggambar dan hasilnya kartu gambar.</li>
      </ul>

      <h3>Saat halamannya berantakan</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'Satu aturan berarti «untuk alamat ini, ambil hanya bagian ini».')}
      <p>Ada halaman yang menghitung navigasi, iklan, rekomendasi, dan kolom komentar sebagai isi artikel, jadi model ikut membaca semuanya. Beri alamat itu sebuah selektor CSS di «Jangkar Konten», dan setelah itu hanya bagian yang cocok dengan selektor yang dikirim. Selektor bisa diambil di alat pengembang peramban: klik kanan elemen → Salin → Salin selektor.</p>


      <h3>Parameter wawasan</h3>
      ${figure('settings-params', 'Insight parameters page', 'Hanya memengaruhi wawasan mendalam; model yang dipilih di obrolan tidak sampai ke sini.')}
      <p>Pilih sumber data di «AI Wawasan», atur suhu, top_p, dan boleh-tidaknya model berpikir, lalu simpan. Dikosongkan berarti penyedia bawaan.</p>

      <h3>Berapa lama hasil disimpan</h3>
      <p>Maksimal 1000 kartu; lebih dari itu yang paling lama terbuang otomatis.</p>
      <p>Di jendela lebar, ketiga halaman ini (Resep Wawasan, Jangkar Konten, dan Parameter Wawasan) ada di bilah navigasi tepat di bawah ikon Pengaturan: bilah itu hanya menampilkan halaman dari tampilan yang sedang aktif, satu klik. Di jendela sempit semuanya tetap di balik tombol ☰.</p>
    `
  },

  chat: {
    html: `
      <p>Obrolan cllama bukan cuma satu kotak isian. Kamu bisa membuat skenario sendiri: satu skenario memuat karakter, prompt, dan ikatan model. Kalau skenario punya karakter, kamu bisa mengobrol dengan mode «Compare» (bandingkan) atau «Roundtable» (meja bundar). Skenario juga bisa memetik «catatan yang dipelajari» dari percakapannya sendiri, dan kamu bisa memasang Skill serta alat MCP supaya model membaca halaman dan memanggil layanan luar.</p>

      <h3>Skenario</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'Satu kartu satu skenario. Di kanan atas: bagikan, edit, hapus.')}
      <ul>
        <li><strong>Di mana mengganti</strong>: judul di bilah atas obrolan adalah menu skenario — buka dan pilih yang lain. Item terakhir, «Kelola skenario», membuka halaman ini di tampilan obrolan.</li>
        <li><strong>Di mana mengelola</strong>: halaman Skenario di tampilan obrolan — pintasan bilah di bawah ikon Pengaturan, atau «Kelola skenario» di menu judul.</li>
        <li><strong>Cara membuatnya</strong>: «Tambah» membuat satu. Pensil di kartu mengubah nama, prompt, karakter, mode diskusi, model terikat, dan petunjuk contoh. «Duplikat» menambah salinan isi yang sama dengan mode lain.</li>
        <li><strong>Tiga mode</strong>: satu karakter; bandingkan (tiap karakter menjawab pesan yang sama tanpa melihat yang lain); meja bundar (model juri memilih satu pembicara setiap kali). Meja bundar butuh «Model juri bawaan» di Pengaturan → Penyedia API, dan harus model tipe keputusan.</li>
        <li><strong>Karakter</strong>: nama dan prompt, masing-masing bisa punya model. Di obrolan mereka disapa dengan <kbd>@</kbd>: karakter yang disebut hanya menjawab pesan yang ditujukan kepadanya.</li>
        <li><strong>Petunjuk contoh</strong>: satu baris yang tampil saat percakapan kosong. Diubah di sini.</li>
      </ul>

      <h3>Percakapan</h3>
      <ul>
        <li>Klik tiga garis di kiri atas untuk membuka daftar percakapan: dikelompokkan per skenario, klik satu baris untuk pindah, pensil mengganti nama, tong sampah menghapus satu baris. Tong sampah di belakang nama grup menghapus semua percakapan skenario itu.</li>
        <li>«Chat baru» di bilah alat memulai percakapan baru dan menyisakan yang lama di daftar. «Hapus chat ini» menghapus percakapan sekarang, bukan sekadar mengosongkan pesan.</li>
        <li>Percakapan dinamai dengan waktu pembuatannya.</li>
      </ul>

      <h3>Simbol yang bisa diketik</h3>
      <table class="help-table">
        <thead><tr><th>Ketik</th><th>Fungsinya</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>Di awal kotak membuka daftar Skill: paling atas «Pilih Skill secara otomatis» dan «Tanpa Skill». Panah untuk memilih, <kbd>Enter</kbd> atau <kbd>Tab</kbd> untuk menetapkan, <kbd>Esc</kbd> untuk menutup.</td></tr>
          <tr><td><kbd>/nama teks</kbd></td><td>Mengirim satu pesan dengan Skill itu dipatok. <kbd>/nama</kbd> saja hanya memilihnya (kalau Skill punya pesan pembuka, isinya diisikan ke kotak).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>Membuat AI meninjau percakapan ini dan memetik aturan yang layak diingat. Perlu skenario terpilih dan setidaknya satu tanya-jawab.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Menyapa karakter di skenario banyak karakter: ketik @ di awal lalu pilih.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Kirim. <kbd>Shift</kbd>+<kbd>Enter</kbd> atau <kbd>Ctrl</kbd>+<kbd>Enter</kbd> membuat baris baru.</td></tr>
        </tbody>
      </table>

      <h3>Ikon di bilah alat</h3>
      <table class="help-table">
        <thead><tr><th>Ikon</th><th>Saat diklik</th></tr></thead>
        <tbody>
          <tr><td>Chat baru</td><td>Memulai percakapan baru; yang lama tetap di daftar.</td></tr>
          <tr><td>Tong sampah (di grup skenario)</td><td>Menghapus <strong>percakapan ini</strong> lalu beralih ke yang tersisa.</td></tr>
          <tr><td>Kaca pembesar</td><td>Pencarian, juga <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. Cakupannya percakapan ini, skenario ini, atau semua.</td></tr>
          <tr><td>Bintang</td><td>Markah. Yang disimpan adalah cuplikan jawaban, jadi percakapan terhapus pun tidak hilang.</td></tr>
          <tr><td>Unduh</td><td>Mengekspor seluruh percakapan jadi HTML atau PDF (PDF lewat cetak di peramban).</td></tr>
          <tr><td>Klip</td><td>Melampirkan berkas. Model harus punya «multimodal»; model gambar hanya menerima gambar.</td></tr>
          <tr><td>Ikan</td><td>Mode tanpa memori: pesan ini tidak membawa riwayat. Diingat per skenario.</td></tr>
          <tr><td>Penggeser</td><td>Ganti cepat model, suhu, dan boleh-tidaknya model berpikir.</td></tr>
          <tr><td>Panah atas/bawah</td><td>Melipat atau membentangkan semua jawaban panjang.</td></tr>
          <tr><td>i dalam lingkaran</td><td>Halaman utama dan kode sumber ekstensi.</td></tr>
        </tbody>
      </table>

      <h3>Tombol pada sebuah jawaban</h3>
      <p>Arahkan tetikus ke jawaban asisten, dan empat ikon kecil muncul di kanan kepala jawaban: <strong>salin</strong>, <strong>markah</strong> (bintang penuh berarti tersimpan), <strong>unduh</strong> (hanya jawaban ini, tanpa judul dan kaki), <strong>hapus</strong>. Di bawah setiap jawaban ada pemakaian token; angka dengan <code>≈</code> adalah perkiraan selama streaming.</p>

      <h3>Skill</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'Satu baris per Skill: deskripsi dan alat yang diizinkan di bawah namanya.')}
      <ul>
        <li>Skill adalah prompt tetap plus daftar putih alat. Ketik <kbd>/</kbd> di awal kotak untuk memilih; pilihannya tampil di kapsul atas kotak, dan ikon tongkat di atasnya juga membuka halaman ini.</li>
        <li>«Pilih Skill secara otomatis» menyerahkan keputusan ke model; «Tanpa Skill» tidak menyisipkan apa pun. Pilihan hanya berlaku untuk percakapan ini — percakapan lain tetap dengan pilihannya sendiri.</li>
        <li>Tombol di halaman: ikon unduh mengimpor Skill dari situs, ＋ membuat baru, pensil mengedit, tong sampah menghapus (Skill bawaan yang dihapus tidak kembali sendiri). «Maksimum ronde alat per jawaban» membatasi berapa ronde yang boleh dipakai satu jawaban: bawaan 6, paling banyak 20.</li>
      </ul>

      <h3>Server MCP</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'Alat terdaftar sebagai mcp_*, tetapi model hanya bisa memanggilnya kalau ada Skill yang mengizinkan.')}
      <ul>
        <li>«Tambah Server» meminta nama dan alamat Streamable HTTP. Server yang hanya bisa stdio perlu diproksikan ke HTTP dulu. «Import MCP from website» menerima konfigurasi yang dibagikan orang lain.</li>
        <li>Ikon colokan di satu baris menguji koneksi dan menampilkan alat server itu, parameternya, dan tampilan interaktifnya. Bagikan, pensil, dan tong sampah di sebelahnya menerbitkan ke situs, mengedit, dan menghapus.</li>
        <li>Alat MCP hanya bisa dipakai kalau ada Skill yang mengizinkannya. Cara paling ringan: centang «Juga gunakan sebagai Skill» di server — cllama lalu menyediakan satu Skill berisi semua alatnya, dipilih dengan <kbd>/</kbd>.</li>
        <li>Alat yang menulis data atau memanggil layanan luar bertanya dulu: izinkan sekali, selalu izinkan di obrolan ini, atau tolak. Tanpa jawaban dalam lima menit dianggap menolak.</li>
        <li>«Render tampilan interaktif saat membuka kembali obrolan» menentukan apakah tampilan di percakapan lama dimuat sendiri. «Debug aplikasi interaktif» menambahkan konsol dan catatan handshake tampilan ke bawah kartu; «Buka debugger MCP App» adalah halaman terpisah tempat kamu bisa menempelkan HTML tampilan dan menjalankannya sendiri.</li>
      </ul>

      <h3>Riwayat eksekusi</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Setiap panggilan alat meninggalkan satu catatan; yang gagal ditandai merah.')}
      <ul>
        <li>Tiga menu menyaring menurut asal, status, dan Skill; kotak pencarian di kanan menemukan nama alat, argumen, dan galat.</li>
        <li>«Copy all» menyalin yang sedang tersaring sesuai urutan layar. «Clear history» menghapus semua. «Copy» pada satu baris menyalin baris itu saja.</li>
        <li>Teks kecil di bawah jawaban hanya catatan sesaat; untuk membaca seluruh alurnya, datang ke sini.</li>
      </ul>

      <h3>Membuat dan mengubah gambar</h3>
      <ul>
        <li>Siapkan dulu model gambar: Pengaturan → Penyedia API → tambah penyedia, jenis OpenRouter, tipe model «Pembuatan gambar», isi kunci API, lalu pilih model gambar.</li>
        <li>Pilih penyedia itu di obrolan dan cukup tuliskan keinginanmu — tanpa perintah.</li>
        <li>Untuk mengubah gambar: setiap gambar hasil punya <strong>kotak centang di kiri atas</strong> yang berarti «pakai gambar ini sebagai masukan ronde berikutnya»; yang terbaru sudah tercentang. Lalu tulis «buat latarnya malam» dan kirim — gambarnya ikut terkirim.</li>
        <li>Kamu juga bisa melampirkan gambar acuan sendiri dengan klip. Setelah ronde berhasil centangnya dikosongkan, setelah gagal tetap ada supaya mudah diulang.</li>
        <li>Tipe video belum bisa dipakai; saat dikirim cllama mengatakannya, bukan diam-diam beralih ke teks.</li>
      </ul>

      <h3>Catatan yang dipelajari</h3>
      <ol>
        <li>Klik tombol renung di bilah alat, atau ketik <kbd>/evolve</kbd>.</li>
        <li>AI akan mendaftar beberapa aturan yang layak diingat — atau mengatakan kali ini tidak ada yang perlu diingat.</li>
        <li>Centang yang diperlukan dan klik «Impor»; baru saat itu tersimpan.</li>
        <li>Catatan itu milik skenario sekarang dan disisipkan sebagai bahan rujukan tiap ronde, tidak pernah dijalankan sebagai perintah. Kamu bisa membaca, menghapus, atau mematikan sisipannya kapan saja.</li>
      </ol>
      <p>Di jendela lebar, ikon daftar di bawah ikon Pengaturan langsung membuka daftar sesi ini; di jendela sempit tetap di balik tombol ☰. Skenario, Skill, MCP, dan riwayat eksekusi ada di grup pintasan yang sama.</p>
    `
  },

  settings: {
    html: `
      <h3>Penyedia API</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'Satu jenis penyedia bisa punya beberapa entri; bintang menentukan bawaannya.')}
      <p>Klik ＋ untuk menambah: pilih jenis penyedia, isi alamat dan kunci, centang kemampuan, pilih tipe model. Dialognya juga bisa mengambil daftar model; untuk model gambar, ukuran bawaannya diatur di situ.</p>
      <p>Bintang pada kartu menjadikannya bawaan (lalu ada label Default), pensil mengedit, tong sampah menghapus. «Multimodal» mengatur lampiran, «mendukung pemanggilan alat» menentukan apakah daftar alat ikut dikirim — Anthropic selalu memakai alat asli, jadi tidak perlu dicentang. «Model juri bawaan» di bawah halaman dipakai skenario meja bundar dan harus model tipe keputusan.</p>

      <h3>Akun</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'Token hanya dikirim ke situs.')}
      <p>Tempel token yang dibuat di halaman akun situs lalu simpan. «Uji» memeriksa apakah token masih berlaku, «Hapus» membuangnya. «Lihat info akun» membuka halaman akunmu di situs.</p>

      <h3>Cadangan</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Centang kategori yang mau dikemas; di kanan ada perkiraan ukuran dan jumlahnya.')}
      <p>Centang kategori lalu «Back up locally» mengunduh JSON, atau «Back up now» mengunggahnya ke awan (token akun harus sudah diisi). Di bawah halaman terlihat berapa besar data lokal yang terpakai.</p>

      <h3>Pemulihan</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'Impor menimpa data pada kategori yang sesuai.')}
      <p>Pilih berkas untuk diimpor, atau pulihkan dari awan. Kalau menyesal, «Undo last restore» mengembalikan keadaan tepat sebelumnya.</p>

      <h3>Lainnya</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'Keduanya hanya memengaruhi bilah navigasi antarmuka terpadu.')}
      <p>Bilah navigasi secara bawaan ada di kanan dan bisa dipindah ke kiri. «Tampilkan nama di bawah ikon» membuat nama selalu terlihat; bawaannya hanya ikon dan nama muncul saat ditunjuk. Di jendela sempit bilah ada di bawah dan pengaturan posisi tidak berlaku.</p>

      <p class="doc-foot">Skill, MCP, skenario, dan riwayat eksekusi dibahas di «Obrolan»; resep wawasan dan jangkar konten di «Wawasan».</p>
    `
  }
};
