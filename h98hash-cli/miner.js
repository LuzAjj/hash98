#!/usr/bin/env node
/**
 * ╔═══════════════════════════════════════════════════════╗
 * ║          H98HASH CLI MINER  —  v2.0.0                ║
 * ║   EVM PoW Inscription Miner  |  rpc.h98hash.xyz      ║
 * ╚═══════════════════════════════════════════════════════╝
 *
 * Cara pakai:
 *   cp .env.example .env   # isi PRIVATE_KEY & WALLET_ADDRESS
 *   npm install
 *   node miner.js
 */

require('dotenv').config();
const { ethers } = require('ethers');

// ─── Warna terminal ───────────────────────────────────────
const C = {
  reset:  '\x1b[0m',  bright: '\x1b[1m',
  green:  '\x1b[32m', yellow: '\x1b[33m',
  red:    '\x1b[31m', cyan:   '\x1b[36m',
  blue:   '\x1b[34m', gray:   '\x1b[90m',
  purple: '\x1b[35m',
};

const log = {
  info:  (m) => console.log(`${C.cyan}[INFO]${C.reset}  ${m}`),
  ok:    (m) => console.log(`${C.green}[✓]${C.reset}    ${m}`),
  warn:  (m) => console.log(`${C.yellow}[WARN]${C.reset}  ${m}`),
  error: (m) => console.log(`${C.red}[✗]${C.reset}    ${m}`),
  mine:  (m) => console.log(`${C.purple}[⛏]${C.reset}   ${m}`),
  tx:    (m) => console.log(`${C.blue}[TX]${C.reset}   ${m}`),
  div:   () =>  console.log(`${C.gray}${'─'.repeat(58)}${C.reset}`),
};

function banner() {
  console.log(`\n${C.bright}${C.blue}`);
  console.log(' ██╗  ██╗ █████╗  █████╗██╗  ██╗ █████╗  █████╗ ');
  console.log(' ██║  ██║██╔══██╗██╔════╝██║  ██║╚════██╗██╔══██╗');
  console.log(' ███████║╚█████╔╝╚█████╗ ███████║ █████╔╝╚█████╔╝');
  console.log(' ██╔══██║██╔══██╗ ╚═══██╗██╔══██║██╔═══╝ ██╔══██╗');
  console.log(' ██║  ██║╚█████╔╝██████╔╝██║  ██║███████╗╚█████╔╝');
  console.log(' ╚═╝  ╚═╝ ╚════╝ ╚═════╝ ╚═╝  ╚═╝╚══════╝ ╚════╝ ');
  console.log(`${C.reset}${C.gray}          CLI Miner v2.0  —  EVM PoW Inscription${C.reset}\n`);
}

// ─── Konfigurasi ──────────────────────────────────────────
const CFG = {
  // RPC endpoints (dari DevTools screenshot)
  RPC_PRIMARY:    process.env.RPC_URL      || 'https://rpc.h98hash.xyz/',
  RPC_FALLBACK:   process.env.RPC_FALLBACK || 'https://eth.drpc.org/',

  // Wallet — WAJIB diisi di .env
  PRIVATE_KEY:    process.env.PRIVATE_KEY  || '',
  WALLET_ADDRESS: process.env.WALLET_ADDRESS || '',

  // Contract H98Hash (dari UI: 0x1E5a...9e6f — lengkapi di .env jika tahu)
  CONTRACT:       process.env.CONTRACT_ADDRESS || '0x1E5a000000000000000000000000000000009e6f',

  // Mining settings
  MAX_NONCE:      parseInt(process.env.MAX_NONCE     || '9999999'),
  BATCH_SIZE:     parseInt(process.env.BATCH_SIZE    || '5000'),    // nonce per batch
  THREADS:        parseInt(process.env.THREADS       || '1'),
  GAS_LIMIT:      process.env.GAS_LIMIT   || '200000',
  GAS_PRICE_GWEI: process.env.GAS_PRICE   || 'auto',               // 'auto' = dari network
  LOOP:           process.env.LOOP        === 'true',
  VERBOSE:        process.env.VERBOSE     === 'true',
};

// ─── ABI minimal untuk inscription mint ──────────────────
// Format umum PoW inscription: mint(address to, uint256 nonce)
// Sesuaikan jika ABI berbeda (cek via contract explorer)
const ABI_MINIMAL = [
  'function mint(address to, uint256 nonce) external',
  'function balanceOf(address owner) view returns (uint256)',
  'function totalMinted() view returns (uint256)',
  'function remainingMints() view returns (uint256)',
  'function difficulty() view returns (uint256)',
  'function getChallenge() view returns (bytes32)',
  // Fallback: beberapa protokol pakai format ini
  'function mine(uint256 nonce) external',
  'function claim(address wallet, uint256 nonce) external',
];

let provider;
let wallet;
let contract;

// ─── Inisialisasi provider & wallet ──────────────────────
async function init() {
  // Coba primary RPC dulu, fallback jika gagal
  try {
    provider = new ethers.JsonRpcProvider(CFG.RPC_PRIMARY);
    await provider.getNetwork();
    log.ok(`Terhubung ke RPC: ${CFG.RPC_PRIMARY}`);
  } catch (e) {
    log.warn(`Primary RPC gagal, coba fallback: ${CFG.RPC_FALLBACK}`);
    provider = new ethers.JsonRpcProvider(CFG.RPC_FALLBACK);
    await provider.getNetwork();
    log.ok(`Terhubung ke fallback: ${CFG.RPC_FALLBACK}`);
  }

  const network = await provider.getNetwork();
  log.info(`Network : ${network.name} (chainId: ${network.chainId})`);

  wallet   = new ethers.Wallet(CFG.PRIVATE_KEY, provider);
  contract = new ethers.Contract(CFG.CONTRACT, ABI_MINIMAL, wallet);

  const balance = await provider.getBalance(wallet.address);
  log.info(`Wallet  : ${wallet.address}`);
  log.info(`Balance : ${ethers.formatEther(balance)} ETH`);
}

// ─── Ambil info mining dari contract ─────────────────────
async function getContractInfo() {
  const info = {};
  const calls = [
    ['totalMinted',    () => contract.totalMinted()],
    ['remainingMints', () => contract.remainingMints()],
    ['difficulty',     () => contract.difficulty()],
    ['challenge',      () => contract.getChallenge()],
    ['myBalance',      () => contract.balanceOf(wallet.address)],
  ];

  for (const [key, fn] of calls) {
    try { info[key] = await fn(); } catch { /* fungsi tidak ada di contract ini */ }
  }
  return info;
}

// ─── PoW: Cari nonce yang valid ────────────────────────────
// Format hash standar inscription: keccak256(address ++ nonce) < difficulty
async function findNonce(difficulty, challenge, startNonce = 0) {
  const target  = difficulty
    ? BigInt('0x' + 'f'.repeat(64)) / BigInt(difficulty)
    : BigInt('0x' + 'f'.repeat(64)); // tanpa difficulty = semua valid

  log.mine(`Mencari nonce... (start: ${startNonce}, batch: ${CFG.BATCH_SIZE})`);

  for (let n = startNonce; n < startNonce + CFG.BATCH_SIZE; n++) {
    // Hash berbeda tiap protokol — coba beberapa format umum
    const hashInput1 = ethers.solidityPackedKeccak256(
      ['address', 'uint256'],
      [wallet.address, n]
    );
    const hashInput2 = challenge
      ? ethers.solidityPackedKeccak256(['bytes32', 'uint256'], [challenge, n])
      : null;

    const hash = BigInt(hashInput2 || hashInput1);
    if (hash < target) {
      log.ok(`Nonce ditemukan: ${n}  (hash: ${hashInput1.substring(0, 18)}...)`);
      return n;
    }
  }
  return null; // tidak ketemu di batch ini
}

// ─── Kirim transaksi mint ─────────────────────────────────
async function sendMint(nonce, info) {
  let gasPrice;
  if (CFG.GAS_PRICE_GWEI === 'auto') {
    const feeData = await provider.getFeeData();
    gasPrice = feeData.gasPrice;
  } else {
    gasPrice = ethers.parseUnits(CFG.GAS_PRICE_GWEI, 'gwei');
  }

  const txOpts = {
    gasLimit: BigInt(CFG.GAS_LIMIT),
    gasPrice,
  };

  log.tx(`Mengirim transaksi mint (nonce: ${nonce}, gas: ${ethers.formatUnits(gasPrice, 'gwei')} gwei)...`);

  // Coba berbagai signature fungsi
  let tx;
  const attempts = [
    () => contract.mint(wallet.address, nonce, txOpts),
    () => contract.mine(nonce, txOpts),
    () => contract.claim(wallet.address, nonce, txOpts),
  ];

  for (const attempt of attempts) {
    try {
      tx = await attempt();
      break;
    } catch (e) {
      if (CFG.VERBOSE) log.warn(`  Attempt gagal: ${e.message.substring(0, 80)}`);
    }
  }

  if (!tx) throw new Error('Semua fungsi mint gagal. Cek ABI_MINIMAL di miner.js');

  log.tx(`TX sent: ${tx.hash}`);
  log.info('Menunggu konfirmasi...');

  const receipt = await tx.wait();
  log.ok(`${C.bright}Mint BERHASIL!${C.reset} Block: ${receipt.blockNumber} | Gas used: ${receipt.gasUsed}`);
  return receipt;
}

// ─── Satu siklus mining ───────────────────────────────────
async function mineCycle(round) {
  console.log(`\n${C.bright}⛏  Round #${round} — ${new Date().toLocaleTimeString('id-ID')}${C.reset}`);
  log.div();

  // Cek info contract
  const info = await getContractInfo();
  if (Object.keys(info).length > 0) {
    if (info.totalMinted !== undefined)    log.info(`Total minted    : ${info.totalMinted}`);
    if (info.remainingMints !== undefined) log.info(`Sisa mint       : ${info.remainingMints}`);
    if (info.difficulty !== undefined)     log.info(`Difficulty      : ${info.difficulty}`);
    if (info.myBalance !== undefined)      log.info(`Balance kamu    : ${info.myBalance}`);
  }

  // Cek apakah sudah habis
  if (info.remainingMints !== undefined && BigInt(info.remainingMints) === 0n) {
    log.warn('Semua mint sudah habis!');
    return false;
  }

  // Cari nonce yang valid
  let validNonce = null;
  let startNonce = Math.floor(Math.random() * 1000000); // random start

  while (validNonce === null) {
    validNonce = await findNonce(info.difficulty, info.challenge, startNonce);
    if (validNonce === null) {
      startNonce += CFG.BATCH_SIZE;
      if (startNonce > CFG.MAX_NONCE) {
        log.warn('Max nonce tercapai tanpa menemukan hash valid. Coba lagi...');
        startNonce = Math.floor(Math.random() * 1000000);
      }
      process.stdout.write(`\r${C.gray}  Searching... nonce: ${startNonce}${C.reset}  `);
    }
  }
  console.log(); // newline setelah progress

  // Kirim transaksi
  try {
    await sendMint(validNonce, info);
    return true;
  } catch (e) {
    log.error(`Transaksi gagal: ${e.message}`);
    if (CFG.VERBOSE) console.error(e);
    return false;
  }
}

// ─── Validasi config ──────────────────────────────────────
function validateConfig() {
  const errs = [];
  if (!CFG.PRIVATE_KEY)    errs.push('PRIVATE_KEY belum diset di .env');
  if (!CFG.WALLET_ADDRESS) errs.push('WALLET_ADDRESS belum diset di .env');
  if (CFG.PRIVATE_KEY && !CFG.PRIVATE_KEY.startsWith('0x'))
    errs.push('PRIVATE_KEY harus diawali 0x');
  if (errs.length) {
    log.error('Konfigurasi tidak lengkap:');
    errs.forEach(e => console.log(`  ✗ ${e}`));
    process.exit(1);
  }
}

// ─── Main ─────────────────────────────────────────────────
async function main() {
  banner();
  validateConfig();

  await init();
  log.div();

  const args  = process.argv.slice(2);
  const loop  = args.includes('--loop') || CFG.LOOP;
  const once  = args.includes('--once');
  const delay = parseInt((args.find(a => a.startsWith('--delay=')) || '--delay=3000').split('=')[1]);

  log.info(`Mode    : ${loop ? 'AUTO LOOP' : 'SINGLE RUN'}`);
  log.info(`Contract: ${CFG.CONTRACT}`);
  log.div();

  if (!loop || once) {
    await mineCycle(1);
  } else {
    log.info(`Loop aktif. Delay antar round: ${delay}ms. Ctrl+C untuk berhenti.\n`);
    let round = 1;
    const next = async () => {
      const ok = await mineCycle(round++);
      if (ok !== false) setTimeout(next, delay);
      else { log.info('Mining selesai (semua mint habis).'); process.exit(0); }
    };
    await next();
  }
}

process.on('SIGINT', () => {
  console.log(`\n\n${C.yellow}Miner dihentikan.${C.reset}\n`);
  process.exit(0);
});

main().catch(err => {
  log.error(`Fatal: ${err.message}`);
  if (CFG.VERBOSE) console.error(err);
  process.exit(1);
});
