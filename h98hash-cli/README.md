# H98Hash CLI Miner 🚀

CLI auto-mining bot untuk [h98hash.xyz](https://www.h98hash.xyz)

---

## ⚡ Instalasi

```bash
npm install
```

---

## ⚙️ Konfigurasi

```bash
cp .env.example .env
```

Edit file `.env`:

```env
# Login pakai username/password
USERNAME=emailmu@gmail.com
PASSWORD=passwordmu

# Atau pakai API token (ambil dari dashboard web)
API_TOKEN=token_dari_dashboard

# Wallet untuk menerima hasil mining
WALLET_ADDRESS=0xAlamatWalletKamu

# Interval klaim (detik)
INTERVAL_SEC=60
```

---

## 🚀 Cara Pakai

```bash
# Jalankan sekali
npm start

# Jalankan sekali saja (flag eksplisit)
node miner.js --once

# Loop otomatis (terus berjalan)
node miner.js --loop

# Loop dengan interval custom (90 detik)
node miner.js --loop --interval=90

# Mode verbose (lihat detail request/response)
VERBOSE=true node miner.js --loop
```

---

## 🔧 Sesuaikan Endpoint API

Karena h98hash.xyz tidak punya dokumentasi API publik, kamu perlu cek
endpoint-nya sendiri lewat **Browser DevTools**:

1. Buka https://www.h98hash.xyz di Chrome/Firefox
2. Tekan **F12** → tab **Network**
3. Klik tombol mining/claim di web
4. Lihat request yang muncul → catat **URL**, **Method**, dan **Payload**
5. Update bagian `endpoints` di `miner.js`:

```js
// Di fungsi doClaim(), ganti endpoint sesuai hasil observasi:
const endpoints = [
  { method: 'POST', path: '/api/mine', body: { wallet: CONFIG.WALLET_ADDRESS } },
  // tambahkan endpoint yang kamu temukan
];
```

---

## 📁 Struktur File

```
h98hash-cli/
├── miner.js        ← Script utama
├── .env.example    ← Template konfigurasi
├── .env            ← Konfigurasi kamu (jangan di-commit!)
├── package.json
└── README.md
```

---

## ⚠️ Catatan

- File `.env` jangan pernah di-upload/share ke publik
- Sesuaikan `INTERVAL_SEC` agar tidak terlalu cepat (hindari rate limit)
- Gunakan `VERBOSE=true` untuk debug jika ada error
